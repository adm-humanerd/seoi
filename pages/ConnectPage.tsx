
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { 
  fetchWebhook, 
  saveWebhook, 
  fetchApiKeys, 
  createApiKeyInDB, 
  deleteApiKeyFromDB,
  fetchWebhookLogs,
  triggerContentWebhook,
  fetchProfiles 
} from '../services/databaseService.ts';
import { WebhookConfig, ApiKey, WebhookLog, DigitalTwinProfile, ContentType } from '../types.ts';
import { supabaseUrl } from '../services/supabaseClient.ts';

export const ConnectPage: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useNotification();
  
  const [activeTab, setActiveTab] = useState<'WEBHOOK' | 'API'>('WEBHOOK');
  const [loading, setLoading] = useState(true);

  // Webhook State
  const [webhook, setWebhook] = useState<WebhookConfig>({
    url: '',
    isActive: false,
    events: [],
    status: 'healthy'
  });
  const [webhookUrlInput, setWebhookUrlInput] = useState('');
  const [webhookLogs, setWebhookLogs] = useState<WebhookLog[]>([]);

  // API Key State
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [newKey, setNewKey] = useState<string | null>(null);

  // API Sandbox State
  const [profiles, setProfiles] = useState<DigitalTwinProfile[]>([]);
  const [selectedTestProfileId, setSelectedTestProfileId] = useState<string>('');
  const [testApiKey, setTestApiKey] = useState('');
  const [showTestApiKey, setShowTestApiKey] = useState(false); // Visibility Toggle
  
  // Sandbox: Dynamic Inputs
  const [selectedEndpoint, setSelectedEndpoint] = useState<'GENERATE' | 'PROFILES' | 'SOURCES' | 'HISTORY'>('GENERATE');
  
  // Generate Inputs
  const [testTopic, setTestTopic] = useState('오늘의 AI 트렌드');
  const [testContentType, setTestContentType] = useState<ContentType>(ContentType.BLOG);
  
  // Source Inputs
  const [sourceInputType, setSourceInputType] = useState<'URL' | 'TEXT'>('URL');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceContent, setSourceContent] = useState('');
  const [sourceCategory, setSourceCategory] = useState<'STYLE' | 'KNOWLEDGE'>('STYLE');

  const [apiResponse, setApiResponse] = useState<any>(null);
  const [apiLoading, setApiLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    
    const loadData = async () => {
      setLoading(true);
      try {
        const [whData, keysData, logsData, profilesData] = await Promise.all([
          fetchWebhook(user.id),
          fetchApiKeys(user.id),
          fetchWebhookLogs(user.id),
          fetchProfiles(user.id)
        ]);

        if (whData) {
          setWebhook(whData);
          setWebhookUrlInput(whData.url);
        }
        setApiKeys(keysData);
        setWebhookLogs(logsData);
        setProfiles(profilesData);
        
        if (profilesData.length > 0) {
           setSelectedTestProfileId(profilesData[0].id!);
        }
      } catch (error) {
        console.error("Failed to load connect data", error);
        notify('error', "데이터를 불러오는데 실패했습니다.");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [user, notify]);

  const handleSaveWebhook = async () => {
    if (!user) return;
    try {
      const updatedConfig: WebhookConfig = {
        ...webhook,
        url: webhookUrlInput,
        // If turning on, ensure URL is present
        isActive: webhook.isActive
      };
      
      await saveWebhook(user.id, updatedConfig);
      setWebhook(updatedConfig);
      notify('success', "Webhook 설정이 저장되었습니다.");
    } catch (error) {
      console.error(error);
      notify('error', "저장 실패");
    }
  };

  const handleTestWebhook = async () => {
    if (!webhookUrlInput) {
      notify('warning', "URL을 입력해주세요.");
      return;
    }
    
    notify('info', "테스트 이벤트를 전송합니다...");
    
    // 임시 테스트 데이터 생성
    const testPayload: any = {
      id: "test_" + Date.now(),
      originalTopic: "Webhook Test Event",
      contentType: "TEST",
      content: "This is a test message from SEO-i console.",
      createdAt: Date.now(),
      profileId: "test_profile"
    };

    if (user && webhook.url === webhookUrlInput) {
       await triggerContentWebhook(user.id, testPayload, 'post.created');
       // Refresh logs
       setTimeout(async () => {
          const logs = await fetchWebhookLogs(user.id);
          setWebhookLogs(logs);
       }, 1000);
    } else {
       notify('warning', "설정을 먼저 저장해주세요.");
    }
  };

  const handleGenerateKey = async () => {
    if (!user) return;
    const label = prompt("API Key 이름 (예: Zapier 연동용)");
    if (!label) return;

    try {
      // Generate a fake key for display
      const generatedKey = `sk-seoi-${Math.random().toString(36).substring(2, 10)}${Math.random().toString(36).substring(2, 10)}`;
      
      await createApiKeyInDB(user.id, label, generatedKey);
      setNewKey(generatedKey);
      
      // Auto-fill test input for convenience
      setTestApiKey(generatedKey);
      setShowTestApiKey(true); // Show it initially so user knows it's there
      
      // Refresh list
      const keys = await fetchApiKeys(user.id);
      setApiKeys(keys);
      
      notify('success', "API Key가 생성되었습니다.");
    } catch (e) {
      console.error(e);
      notify('error', "키 생성 실패");
    }
  };

  const handleDeleteKey = async (id: string) => {
    if (!user) return;
    if (!confirm("정말로 이 API Key를 삭제하시겠습니까? 연결된 앱이 작동하지 않을 수 있습니다.")) return;

    try {
      await deleteApiKeyFromDB(user.id, id);
      setApiKeys(prev => prev.filter(k => k.id !== id));
      notify('success', "삭제되었습니다.");
    } catch (e) {
      console.error(e);
      notify('error', "삭제 실패");
    }
  };

  const handleRunApiTest = async () => {
    if (!testApiKey) {
      notify('warning', "API Key를 입력해주세요.");
      return;
    }
    if (!user) return;

    setApiLoading(true);
    setApiResponse(null);

    try {
      let endpoint = '';
      let method = 'POST';
      let payload: any = {};

      if (selectedEndpoint === 'GENERATE') {
         if (!selectedTestProfileId) { throw new Error("Profile ID is required"); }
         endpoint = `${supabaseUrl}/functions/v1/generate-content`;
         payload = {
            topic: testTopic,
            type: testContentType,
            profile_id: selectedTestProfileId
         };
      } else if (selectedEndpoint === 'PROFILES') {
         endpoint = `${supabaseUrl}/functions/v1/get-profiles`;
         method = 'GET';
         payload = null;
      } else if (selectedEndpoint === 'SOURCES') {
         if (!selectedTestProfileId) { throw new Error("Profile ID is required"); }
         if (sourceInputType === 'URL' && !sourceUrl) { throw new Error("URL is required"); }
         if (sourceInputType === 'TEXT' && !sourceContent) { throw new Error("Content is required"); }
         
         endpoint = `${supabaseUrl}/functions/v1/add-source`;
         payload = {
            profile_id: selectedTestProfileId,
            category: sourceCategory,
            url: sourceInputType === 'URL' ? sourceUrl : undefined,
            content: sourceInputType === 'TEXT' ? sourceContent : undefined
         };
      } else if (selectedEndpoint === 'HISTORY') {
         endpoint = `${supabaseUrl}/functions/v1/get-history`;
         method = 'GET';
         payload = null;
      }

      const options: RequestInit = {
        method: method,
        headers: {
          'Authorization': `Bearer ${testApiKey}`,
          'Content-Type': 'application/json'
        }
      };

      if (payload) {
         options.body = JSON.stringify(payload);
      }

      const response = await fetch(endpoint, options);
      
      // Robust error handling for 404/500HTML pages instead of JSON
      const contentType = response.headers.get("content-type");
      let data;
      if (contentType && contentType.indexOf("application/json") !== -1) {
        data = await response.json();
      } else {
        data = { error: "Non-JSON response received", statusText: response.statusText };
      }
      
      setApiResponse({
        status: response.status,
        statusText: response.statusText,
        body: data
      });

      if (response.ok) {
        notify('success', "API 호출 성공!");
      } else {
        notify('error', `API 호출 실패: ${response.status}`);
      }

    } catch (error: any) {
      console.error("API Test Error", error);
      notify('warning', error.message || "요청 중 오류가 발생했습니다.");
      setApiResponse({
        error: "Client Side Error",
        details: error.message
      });
    } finally {
      setApiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-brand-sage"></div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="px-6 py-5 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <span className="text-2xl">🔌</span> Connect Console
          </h2>
          <p className="text-xs text-slate-500 mt-1">외부 애플리케이션 연동 및 API 관리</p>
        </div>
        <Link 
          to="/docs" 
          target="_blank" 
          className="text-xs font-bold text-brand-sage hover:text-brand-black flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-lg transition-colors shadow-sm hover:shadow-md"
        >
           <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
           개발자 문서 보기
        </Link>
      </div>

      <div className="flex border-b border-slate-200">
        <button 
          onClick={() => setActiveTab('WEBHOOK')}
          className={`px-6 py-3 text-sm font-bold transition-colors border-b-2 ${activeTab === 'WEBHOOK' ? 'border-brand-sage text-brand-black' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
        >
          Webhooks
        </button>
        <button 
          onClick={() => setActiveTab('API')}
          className={`px-6 py-3 text-sm font-bold transition-colors border-b-2 ${activeTab === 'API' ? 'border-brand-sage text-brand-black' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
        >
          API Keys
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
        <div className="max-w-4xl mx-auto">
          {activeTab === 'WEBHOOK' ? (
            <div className="grid md:grid-cols-2 gap-8 animate-[fadeIn_0.3s_ease-out]">
               <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex justify-between items-start mb-6">
                     <div>
                        <h3 className="text-lg font-bold text-brand-black">Webhook Endpoint</h3>
                        <p className="text-sm text-slate-500">콘텐츠 생성 이벤트 발생 시 알림을 받습니다.</p>
                     </div>
                     <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold px-2 py-1 rounded uppercase ${webhook.isActive ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                           {webhook.isActive ? 'Active' : 'Disabled'}
                        </span>
                        <button 
                           onClick={() => setWebhook(prev => ({ ...prev, isActive: !prev.isActive }))}
                           className={`w-10 h-5 rounded-full relative transition-colors ${webhook.isActive ? 'bg-green-50' : 'bg-slate-300'}`}
                        >
                           <div className={`absolute top-1 left-1 w-3 h-3 bg-white rounded-full transition-transform ${webhook.isActive ? 'translate-x-5' : ''}`}></div>
                        </button>
                     </div>
                  </div>

                  <div className="space-y-4">
                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Payload URL</label>
                        <div className="flex gap-2">
                           <input 
                              type="text" 
                              value={webhookUrlInput}
                              onChange={(e) => setWebhookUrlInput(e.target.value)}
                              placeholder="https://hooks.zapier.com/hooks/catch/..."
                              className="flex-1 px-4 py-2 border border-slate-200 rounded-lg text-sm font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-brand-black"
                           />
                           <button 
                              onClick={handleTestWebhook}
                              disabled={!webhookUrlInput}
                              className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-50 disabled:opacity-50"
                           >
                              Test
                           </button>
                        </div>
                     </div>

                     <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Trigger Events</label>
                        <div className="space-y-2">
                           <label className="flex items-center gap-2 cursor-pointer">
                              <input 
                                 type="checkbox" 
                                 checked={webhook.events.includes('post.created')}
                                 onChange={() => {
                                    const newEvents = webhook.events.includes('post.created')
                                       ? webhook.events.filter(e => e !== 'post.created')
                                       : [...webhook.events, 'post.created'];
                                    setWebhook(prev => ({ ...prev, events: newEvents as any }));
                                 }}
                                 className="w-4 h-4 text-brand-sage rounded border-gray-300 focus:ring-brand-sage"
                              />
                              <span className="text-sm font-medium text-slate-700">post.created <span className="text-slate-400 text-xs">(새 콘텐츠 생성 시)</span></span>
                           </label>
                           <label className="flex items-center gap-2 cursor-pointer">
                              <input 
                                 type="checkbox" 
                                 checked={webhook.events.includes('post.updated')}
                                 onChange={() => {
                                    const newEvents = webhook.events.includes('post.updated')
                                       ? webhook.events.filter(e => e !== 'post.updated')
                                       : [...webhook.events, 'post.updated'];
                                    setWebhook(prev => ({ ...prev, events: newEvents as any }));
                                 }}
                                 className="w-4 h-4 text-brand-sage rounded border-gray-300 focus:ring-brand-sage"
                              />
                              <span className="text-sm font-medium text-slate-700">post.updated <span className="text-slate-400 text-xs">(콘텐츠 수정/저장 시)</span></span>
                           </label>
                        </div>
                     </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-slate-100 flex justify-end">
                     <button 
                        onClick={handleSaveWebhook}
                        className="px-6 py-2.5 bg-brand-black text-white text-sm font-bold rounded-xl hover:bg-slate-800 transition-colors shadow-lg"
                     >
                        설정 저장
                     </button>
                  </div>
               </div>

               {/* Log Preview */}
               <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex justify-between items-center mb-4">
                     <h3 className="text-sm font-bold text-brand-black">Recent Deliveries</h3>
                     <button 
                        onClick={async () => {
                           if(user) {
                              const logs = await fetchWebhookLogs(user.id);
                              setWebhookLogs(logs);
                           }
                        }}
                        className="text-xs text-slate-400 hover:text-brand-sage flex items-center gap-1"
                     >
                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 4v6h-6"/><path d="M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
                        Refresh
                     </button>
                  </div>
                  
                  {webhookLogs.length === 0 ? (
                     <div className="text-center py-8 text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                        최근 전송 기록이 없습니다.
                     </div>
                  ) : (
                     <div className="space-y-2">
                        {webhookLogs.map(log => (
                           <div key={log.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:bg-slate-50 transition-colors text-xs">
                              <div className="flex items-center gap-3">
                                 <div className={`w-2 h-2 rounded-full ${log.status >= 200 && log.status < 300 ? 'bg-green-500' : 'bg-red-500'}`}></div>
                                 <span className="font-mono font-bold text-slate-600">{log.status === 0 ? '200 (OK)' : log.status}</span>
                                 <span className="text-slate-500">{log.event}</span>
                              </div>
                              <span className="text-slate-400">{new Date(log.created_at).toLocaleTimeString()}</span>
                           </div>
                        ))}
                     </div>
                  )}
               </div>
            </div>
          ) : (
            <div className="space-y-6 animate-[fadeIn_0.3s_ease-out]">
               <div className="flex justify-between items-center mb-2">
                  <div>
                     <h3 className="text-lg font-bold text-brand-black">API Keys</h3>
                     <p className="text-sm text-slate-500">외부 애플리케이션에서 SEO-i를 호출할 때 사용하는 비밀키입니다.</p>
                  </div>
                  <button 
                     onClick={handleGenerateKey}
                     className="px-4 py-2 bg-brand-black text-white text-sm font-bold rounded-lg hover:bg-slate-800 transition-colors shadow-md flex items-center gap-2"
                  >
                     <span>+ Create New Key</span>
                  </button>
               </div>

               {/* New Key Modal/Alert */}
               {newKey && (
                  <div className="bg-green-50 border border-green-200 p-6 rounded-xl mb-6 animate-[slideIn_0.2s_ease-out]">
                     <div className="flex items-start gap-3">
                        <div className="text-green-600 text-xl">⚠️</div>
                        <div className="flex-1">
                           <h4 className="font-bold text-green-800 mb-1">Secret Key 생성됨</h4>
                           <p className="text-xs text-green-700 mb-3">이 키는 다시 볼 수 없습니다. 안전한 곳에 복사해두세요.</p>
                           <div className="flex gap-2">
                              <code className="flex-1 bg-white border border-green-200 px-3 py-2 rounded text-sm font-mono text-slate-600 break-all">
                                 {newKey}
                              </code>
                              <button 
                                 onClick={() => { navigator.clipboard.writeText(newKey); notify('success', '복사되었습니다.'); }}
                                 className="px-3 py-2 bg-white border border-green-200 rounded text-xs font-bold text-green-700 hover:bg-green-100"
                              >
                                 Copy
                              </button>
                           </div>
                           <button onClick={() => setNewKey(null)} className="mt-3 text-xs font-bold text-green-600 underline">닫기</button>
                        </div>
                     </div>
                  </div>
               )}

               {/* Key List */}
               <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <table className="w-full text-left text-sm">
                     <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                           <th className="px-6 py-3 font-bold text-slate-500 uppercase text-xs">Name</th>
                           <th className="px-6 py-3 font-bold text-slate-500 uppercase text-xs">Token Key</th>
                           <th className="px-6 py-3 font-bold text-slate-500 uppercase text-xs">Created</th>
                           <th className="px-6 py-3 font-bold text-slate-500 uppercase text-xs">Last Used</th>
                           <th className="px-6 py-3 text-right"></th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100">
                        {apiKeys.length === 0 ? (
                           <tr>
                              <td colSpan={5} className="px-6 py-8 text-center text-slate-400 text-xs">
                                 생성된 API Key가 없습니다.
                              </td>
                           </tr>
                        ) : (
                           apiKeys.map(key => (
                              <tr key={key.id} className="group hover:bg-slate-50 transition-colors">
                                 <td className="px-6 py-4 font-bold text-slate-700">{key.label}</td>
                                 <td className="px-6 py-4 font-mono text-slate-500 text-xs">
                                    {key.keyPrefix}...****
                                 </td>
                                 <td className="px-6 py-4 text-slate-500 text-xs">
                                    {new Date(key.createdAt).toLocaleDateString()}
                                 </td>
                                 <td className="px-6 py-4 text-slate-500 text-xs">
                                    {key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleDateString() : '-'}
                                 </td>
                                 <td className="px-6 py-4 text-right">
                                    <button 
                                       onClick={() => handleDeleteKey(key.id)}
                                       className="text-slate-300 hover:text-red-500 transition-colors p-1"
                                    >
                                       <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                    </button>
                                 </td>
                              </tr>
                           ))
                        )}
                     </tbody>
                  </table>
               </div>

               {/* API Sandbox (Playground) */}
               <div className="bg-slate-800 text-white rounded-2xl p-6 border border-slate-700 shadow-xl">
                  <div className="flex justify-between items-center mb-6">
                     <h3 className="text-lg font-bold flex items-center gap-2">
                        <span className="text-xl">🧪</span> API Sandbox
                     </h3>
                     {/* Endpoint Selector */}
                     <div className="flex bg-slate-700 rounded-lg p-1 gap-1">
                        <button 
                           onClick={() => setSelectedEndpoint('GENERATE')}
                           className={`px-3 py-1 text-xs font-bold rounded-md transition-colors ${selectedEndpoint === 'GENERATE' ? 'bg-brand-sage text-brand-black' : 'text-slate-400 hover:text-white'}`}
                        >
                           GENERATE
                        </button>
                        <button 
                           onClick={() => setSelectedEndpoint('PROFILES')}
                           className={`px-3 py-1 text-xs font-bold rounded-md transition-colors ${selectedEndpoint === 'PROFILES' ? 'bg-brand-sage text-brand-black' : 'text-slate-400 hover:text-white'}`}
                        >
                           PROFILES
                        </button>
                        <button 
                           onClick={() => setSelectedEndpoint('SOURCES')}
                           className={`px-3 py-1 text-xs font-bold rounded-md transition-colors ${selectedEndpoint === 'SOURCES' ? 'bg-brand-sage text-brand-black' : 'text-slate-400 hover:text-white'}`}
                        >
                           ADD SOURCE
                        </button>
                        <button 
                           onClick={() => setSelectedEndpoint('HISTORY')}
                           className={`px-3 py-1 text-xs font-bold rounded-md transition-colors ${selectedEndpoint === 'HISTORY' ? 'bg-brand-sage text-brand-black' : 'text-slate-400 hover:text-white'}`}
                        >
                           HISTORY
                        </button>
                     </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-6">
                     <div className="space-y-4">
                        <div>
                           <label className="block text-xs font-bold text-slate-400 uppercase mb-2">API Key (Bearer Token)</label>
                           <div className="relative">
                              <input 
                                 type={showTestApiKey ? "text" : "password"}
                                 value={testApiKey}
                                 onChange={(e) => setTestApiKey(e.target.value)}
                                 placeholder="sk-seoi-..."
                                 className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm font-mono text-green-400 focus:border-green-500 focus:outline-none pr-10"
                              />
                              <button 
                                 onClick={() => setShowTestApiKey(!showTestApiKey)}
                                 className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                              >
                                 {showTestApiKey ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                                 ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                                 )}
                              </button>
                           </div>
                        </div>

                        {/* DYNAMIC FORM BASED ON ENDPOINT */}
                        {selectedEndpoint === 'GENERATE' && (
                           <>
                              <div>
                                 <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Target Profile</label>
                                 <select 
                                    value={selectedTestProfileId}
                                    onChange={(e) => setSelectedTestProfileId(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white focus:border-brand-sage focus:outline-none"
                                 >
                                    {profiles.length > 0 ? (
                                      profiles.map(p => (
                                        <option key={p.id} value={p.id}>{p.name}</option>
                                      ))
                                    ) : (
                                      <option value="">프로필 없음</option>
                                    )}
                                 </select>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                 <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Content Type</label>
                                    <select 
                                       value={testContentType}
                                       onChange={(e) => setTestContentType(e.target.value as ContentType)}
                                       className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white focus:border-brand-sage focus:outline-none"
                                    >
                                       <option value={ContentType.BLOG}>Blog</option>
                                       <option value={ContentType.INSTAGRAM}>Instagram</option>
                                       <option value={ContentType.LINKEDIN}>LinkedIn</option>
                                    </select>
                                 </div>
                                 <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Topic</label>
                                    <input 
                                       type="text" 
                                       value={testTopic}
                                       onChange={(e) => setTestTopic(e.target.value)}
                                       className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white focus:border-brand-sage focus:outline-none"
                                    />
                                 </div>
                              </div>
                           </>
                        )}

                        {selectedEndpoint === 'PROFILES' && (
                           <div className="text-xs text-slate-400 p-2 bg-slate-900/50 rounded border border-slate-700/50">
                              ℹ️ No additional parameters required. Fetching all profiles for authenticated user.
                           </div>
                        )}

                        {selectedEndpoint === 'HISTORY' && (
                           <div className="text-xs text-slate-400 p-2 bg-slate-900/50 rounded border border-slate-700/50">
                              ℹ️ Fetching recent generated content history.
                           </div>
                        )}

                        {selectedEndpoint === 'SOURCES' && (
                           <>
                              <div>
                                 <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Target Profile</label>
                                 <select 
                                    value={selectedTestProfileId}
                                    onChange={(e) => setSelectedTestProfileId(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white focus:border-brand-sage focus:outline-none"
                                 >
                                    {profiles.map(p => (
                                       <option key={p.id} value={p.id}>{p.name}</option>
                                    ))}
                                 </select>
                              </div>
                              
                              <div>
                                 <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Input Type</label>
                                 <div className="flex gap-2 mb-2">
                                    <button onClick={() => setSourceInputType('URL')} className={`flex-1 py-1.5 text-xs font-bold rounded ${sourceInputType === 'URL' ? 'bg-slate-700 text-white' : 'bg-slate-900 text-slate-500'}`}>URL</button>
                                    <button onClick={() => setSourceInputType('TEXT')} className={`flex-1 py-1.5 text-xs font-bold rounded ${sourceInputType === 'TEXT' ? 'bg-slate-700 text-white' : 'bg-slate-900 text-slate-500'}`}>Raw Text</button>
                                 </div>
                                 
                                 {sourceInputType === 'URL' ? (
                                    <input 
                                       type="text" 
                                       value={sourceUrl}
                                       onChange={(e) => setSourceUrl(e.target.value)}
                                       placeholder="https://techblog.com/article..."
                                       className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white focus:border-brand-sage focus:outline-none"
                                    />
                                 ) : (
                                    <textarea 
                                       value={sourceContent}
                                       onChange={(e) => setSourceContent(e.target.value)}
                                       placeholder="Paste article content here..."
                                       className="w-full h-24 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white focus:border-brand-sage focus:outline-none resize-none"
                                    />
                                 )}
                              </div>

                              <div>
                                 <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Category</label>
                                 <div className="flex gap-2">
                                    <button 
                                       onClick={() => setSourceCategory('STYLE')}
                                       className={`flex-1 py-2 rounded border text-xs font-bold ${sourceCategory === 'STYLE' ? 'bg-brand-sage/20 border-brand-sage text-brand-sage' : 'border-slate-600 text-slate-400'}`}
                                    >
                                       STYLE (학습)
                                    </button>
                                    <button 
                                       onClick={() => setSourceCategory('KNOWLEDGE')}
                                       className={`flex-1 py-2 rounded border text-xs font-bold ${sourceCategory === 'KNOWLEDGE' ? 'bg-blue-900/50 border-blue-500 text-blue-400' : 'border-slate-600 text-slate-400'}`}
                                    >
                                       KNOWLEDGE (지식)
                                    </button>
                                 </div>
                              </div>
                           </>
                        )}

                        <button 
                           onClick={handleRunApiTest}
                           disabled={apiLoading}
                           className="w-full py-3 bg-brand-sage text-brand-black font-bold rounded-lg hover:bg-white transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
                        >
                           {apiLoading ? <span className="animate-spin w-4 h-4 border-2 border-brand-black border-t-transparent rounded-full"></span> : "Send Request"}
                        </button>
                     </div>

                     <div className="bg-slate-900 rounded-xl p-4 font-mono text-xs overflow-auto border border-slate-700 h-[320px] custom-scrollbar">
                        {apiResponse ? (
                           <pre className={apiResponse.error ? 'text-red-400' : 'text-green-400'}>
                              {JSON.stringify(apiResponse, null, 2)}
                           </pre>
                        ) : (
                           <div className="h-full flex items-center justify-center text-slate-600">
                              Response will appear here...
                           </div>
                        )}
                     </div>
                  </div>
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
