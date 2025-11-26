import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { AiProvider } from '../types.ts';
import { encryptData } from '../utils/secureStorage.ts';
import { testApiConnection } from '../services/geminiService.ts';

interface ProfileSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

type SettingsTab = 'PROFILE' | 'SUBSCRIPTION' | 'SETTINGS';

const PROVIDERS: { id: AiProvider; name: string; placeholder: string; defaultModel: string }[] = [
  { id: 'GEMINI', name: 'Google Gemini (Default)', placeholder: 'Paste your API Key here', defaultModel: 'gemini-3-pro-preview' },
  { id: 'OPENAI', name: 'OpenAI (GPT-4o)', placeholder: 'sk-...', defaultModel: 'gpt-4o' },
  { id: 'CLAUDE', name: 'Anthropic (Claude 3.5)', placeholder: 'sk-ant-...', defaultModel: 'claude-3-5-sonnet-latest' },
  { id: 'GROK', name: 'xAI (Grok 2)', placeholder: 'Paste your API Key here', defaultModel: 'grok-2-latest' },
  { id: 'PERPLEXITY', name: 'Perplexity (Sonar)', placeholder: 'pplx-...', defaultModel: 'llama-3.1-sonar-large-128k-online' },
  { id: 'OLLAMA', name: 'Ollama (Local)', placeholder: 'http://localhost:11434', defaultModel: 'llama3' },
];

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({ isOpen, onClose }) => {
  const { user, signOut } = useAuth();
  const { subscription, upgradeToPlan } = useSubscription();
  const [activeTab, setActiveTab] = useState<SettingsTab>('PROFILE');
  
  // Custom API Key & Provider State
  const [selectedProvider, setSelectedProvider] = useState<AiProvider>('GEMINI');
  const [activeProvider, setActiveProvider] = useState<AiProvider>('GEMINI');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [isKeySaved, setIsKeySaved] = useState(false);
  
  // Test Connection State
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<'SUCCESS' | 'FAILURE' | null>(null);

  useEffect(() => {
    if (isOpen) {
      // Load Active Provider
      const savedActive = localStorage.getItem('selected_ai_provider') as AiProvider;
      if (savedActive) setActiveProvider(savedActive);
      else setActiveProvider('GEMINI');

      // Load Key for current selected provider view
      loadKeyForProvider(selectedProvider);
    }
  }, [isOpen, selectedProvider]);

  const loadKeyForProvider = (provider: AiProvider) => {
    setTestResult(null); // Reset test result on provider switch
    // Note: We check if the encrypted key exists. We don't decrypt it for display security.
    const savedKey = localStorage.getItem(`custom_api_key_${provider}`);
    if (savedKey) {
      setIsKeySaved(true);
      setApiKeyInput(''); // Don't show key for security
    } else {
      setIsKeySaved(false);
      setApiKeyInput('');
    }
  };

  const handleSaveApiKey = () => {
    if (!apiKeyInput.trim()) return;
    
    // Encrypt the key before saving
    const encrypted = encryptData(apiKeyInput.trim());
    localStorage.setItem(`custom_api_key_${selectedProvider}`, encrypted);
    
    setApiKeyInput('');
    setIsKeySaved(true);
    setTestResult(null);
  };

  const handleRemoveApiKey = () => {
    if (confirm(`저장된 ${selectedProvider} API Key를 삭제하시겠습니까?`)) {
      localStorage.removeItem(`custom_api_key_${selectedProvider}`);
      setIsKeySaved(false);
      setTestResult(null);
      // If removing active provider's key, revert to Gemini default logic implicitly handled by service
      if (activeProvider === selectedProvider && selectedProvider !== 'GEMINI') {
         localStorage.setItem('selected_ai_provider', 'GEMINI');
         setActiveProvider('GEMINI');
      }
    }
  };

  const handleTestConnection = async () => {
    if (!apiKeyInput.trim()) return;
    
    setIsTesting(true);
    setTestResult(null);
    try {
      const success = await testApiConnection(selectedProvider, apiKeyInput.trim());
      if (success) {
        setTestResult('SUCCESS');
      } else {
        setTestResult('FAILURE');
      }
    } catch (e) {
      setTestResult('FAILURE');
    } finally {
      setIsTesting(false);
    }
  };

  const handleSetActiveProvider = () => {
    localStorage.setItem('selected_ai_provider', selectedProvider);
    setActiveProvider(selectedProvider);
    alert(`${PROVIDERS.find(p => p.id === selectedProvider)?.name}가 기본 생성 모델로 설정되었습니다.`);
  };

  const handleClearData = () => {
    if (confirm("정말로 모든 앱 데이터를 초기화하시겠습니까? 이 작업은 로그아웃을 포함하며, 되돌릴 수 없습니다.")) {
      localStorage.clear();
      window.location.reload();
    }
  };

  if (!isOpen) return null;

  const getPlanBadgeColor = (tier: string) => {
    switch (tier) {
      case 'ADMIN': return 'bg-purple-600 text-white border-purple-400';
      case 'TEAM': return 'bg-blue-600 text-white border-blue-400';
      case 'PRO': return 'bg-brand-red text-white border-red-400';
      default: return 'bg-slate-500 text-white border-slate-400';
    }
  };

  // Helper to format dates
  const formatDate = (isoString?: string) => {
    if (!isoString) return '-';
    return new Date(isoString).toLocaleDateString('ko-KR', { 
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });
  };

  const memberSince = user?.created_at ? new Date(user.created_at).toLocaleDateString() : 'N/A';
  const lastLogin = user?.last_sign_in_at ? formatDate(user.last_sign_in_at) : 'N/A';
  const currentProviderInfo = PROVIDERS.find(p => p.id === selectedProvider);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-brand-black/40 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      <div className="relative bg-white rounded-xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden animate-[slideIn_0.2s_ease-out] flex flex-col max-h-[90vh]">
        
        {/* Header with Avatar */}
        <div className="bg-brand-black p-6 text-white flex items-start justify-between shrink-0">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-brand-sage text-brand-black flex items-center justify-center text-3xl font-bold border-4 border-white/10 shadow-lg">
               {user?.email?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-bold text-xl">{user?.email?.split('@')[0]}</h2>
              <p className="text-white/60 text-sm">{user?.email}</p>
              <div className="flex items-center gap-2 mt-2">
                 <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border shadow-sm ${getPlanBadgeColor(subscription.tier)}`}>
                    {subscription.tier} Plan
                 </span>
                 {subscription.tier === 'ADMIN' && <span className="text-[10px] text-purple-300">Super Admin</span>}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="text-white/50 hover:text-white p-1 rounded hover:bg-white/10 transition-colors">✕</button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 bg-slate-50 shrink-0">
          <button 
            onClick={() => setActiveTab('PROFILE')}
            className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'PROFILE' ? 'border-brand-black text-brand-black bg-white' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
          >
            내 프로필
          </button>
          <button 
            onClick={() => setActiveTab('SUBSCRIPTION')}
            className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'SUBSCRIPTION' ? 'border-brand-black text-brand-black bg-white' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
          >
            구독 관리
          </button>
          <button 
            onClick={() => setActiveTab('SETTINGS')}
            className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'SETTINGS' ? 'border-brand-black text-brand-black bg-white' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
          >
            설정
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto flex-1 bg-white">
          
          {/* TAB: PROFILE */}
          {activeTab === 'PROFILE' && (
            <div className="space-y-6 animate-[fadeIn_0.2s_ease-out]">
              <div className="space-y-4">
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                  <h3 className="text-xs font-bold text-slate-400 uppercase mb-3">Account Info</h3>
                  <div className="grid grid-cols-1 gap-3 text-sm">
                    <div className="flex justify-between border-b border-slate-200 pb-2">
                      <span className="text-slate-600">User ID (UID)</span>
                      <span className="font-mono text-slate-800 text-xs truncate max-w-[150px]">{user?.id}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-200 pb-2">
                      <span className="text-slate-600">Email Provider</span>
                      <span className="font-medium text-brand-black capitalize">{user?.app_metadata?.provider || 'Email'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-200 pb-2">
                      <span className="text-slate-600">가입일 (Member Since)</span>
                      <span className="font-medium text-brand-black">{memberSince}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">최근 접속 (Last Login)</span>
                      <span className="font-medium text-brand-black">{lastLogin}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: SUBSCRIPTION */}
          {activeTab === 'SUBSCRIPTION' && (
            <div className="space-y-6 animate-[fadeIn_0.2s_ease-out]">
              
              {/* Usage Stats */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                 <div className="flex items-center justify-between mb-4">
                   <h3 className="text-sm font-bold text-brand-black">이번 달 사용량</h3>
                   <span className="text-xs font-medium text-slate-500">
                     초기화: {new Date(subscription.lastReset || Date.now()).toLocaleDateString()}
                   </span>
                 </div>
                 
                 <div className="mb-2">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600 font-medium">콘텐츠 생성</span>
                      <span className="font-bold text-brand-black">{subscription.usageCount} / {subscription.tier === 'ADMIN' ? '∞' : subscription.usageLimit}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-100">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${subscription.usageCount >= subscription.usageLimit && subscription.tier !== 'ADMIN' ? 'bg-brand-red' : 'bg-brand-sage'}`} 
                        style={{ width: `${subscription.tier === 'ADMIN' ? 0 : Math.min(100, (subscription.usageCount / (subscription.usageLimit || 1)) * 100)}%` }}
                      ></div>
                    </div>
                 </div>
                 <p className="text-xs text-slate-400 mt-2">
                   * 사용량은 매월 갱신일에 초기화됩니다.
                 </p>
              </div>

              {/* Plan Info */}
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
                 <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="font-bold text-brand-black">현재 플랜: {subscription.tier}</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {subscription.tier === 'FREE' ? '기본 기능을 무료로 이용 중입니다.' : '프리미엄 기능을 이용 중입니다.'}
                      </p>
                    </div>
                    {subscription.tier !== 'FREE' && (
                      <span className="bg-brand-black text-white text-[10px] font-bold px-2 py-1 rounded">ACTIVE</span>
                    )}
                 </div>

                 {subscription.tier === 'FREE' && (
                    <button 
                      onClick={() => {
                        onClose();
                        upgradeToPlan('PRO');
                      }}
                      className="w-full py-2.5 bg-brand-black text-white text-sm font-bold rounded-lg hover:bg-slate-800 shadow-lg hover:shadow-xl transition-all"
                    >
                      ⚡ PRO로 업그레이드
                    </button>
                 )}
                 <Link 
                   to="/pricing" 
                   onClick={onClose}
                   className="block w-full py-2.5 border border-slate-300 bg-white text-slate-700 text-sm font-bold rounded-lg text-center hover:bg-slate-50 mt-2"
                 >
                   전체 요금제 비교
                 </Link>
              </div>
            </div>
          )}

          {/* TAB: SETTINGS */}
          {activeTab === 'SETTINGS' && (
            <div className="space-y-6 animate-[fadeIn_0.2s_ease-out]">
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-400 uppercase">AI Provider Settings</h3>
                  <div className="text-[10px] px-2 py-1 bg-brand-black text-white rounded font-bold">
                    ACTIVE: {activeProvider}
                  </div>
                </div>
                
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                   <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                     다양한 LLM을 연결하여 사용할 수 있습니다. 선택한 공급자의 API Key(또는 URL)를 입력하세요.
                     파일 분석은 항상 기본 Gemini 모델을 사용합니다.
                   </p>
                   
                   <div className="space-y-4">
                     {/* Provider Selector */}
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Select Provider</label>
                        <select 
                          value={selectedProvider} 
                          onChange={(e) => setSelectedProvider(e.target.value as AiProvider)}
                          className="w-full text-sm border border-slate-300 rounded px-2 py-2 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-brand-black"
                        >
                           {PROVIDERS.map(p => (
                             <option key={p.id} value={p.id}>{p.name}</option>
                           ))}
                        </select>
                     </div>
                     
                     {/* Key Input */}
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {selectedProvider === 'OLLAMA' ? 'Host URL (Default: http://localhost:11434)' : 'API Key'}
                        </label>
                        <div className="flex gap-2">
                           <input 
                             type={selectedProvider === 'OLLAMA' ? "text" : "password"}
                             placeholder={currentProviderInfo?.placeholder}
                             value={apiKeyInput}
                             onChange={(e) => setApiKeyInput(e.target.value)}
                             disabled={isKeySaved}
                             className={`flex-1 text-sm border rounded px-3 py-1.5 outline-none focus:ring-1 focus:ring-brand-black ${isKeySaved ? 'bg-slate-100 text-slate-400' : 'bg-white'}`}
                           />
                           
                           {isKeySaved ? (
                             <button 
                               onClick={handleRemoveApiKey}
                               className="px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 rounded text-xs font-bold hover:bg-red-100 whitespace-nowrap"
                             >
                               삭제
                             </button>
                           ) : (
                             <>
                              <button
                                onClick={handleTestConnection}
                                disabled={isTesting || !apiKeyInput}
                                className={`px-3 py-1.5 rounded text-xs font-bold border whitespace-nowrap flex items-center gap-1 transition-all ${
                                  testResult === 'SUCCESS' ? 'bg-green-50 text-green-600 border-green-200' : 
                                  testResult === 'FAILURE' ? 'bg-red-50 text-red-600 border-red-200' :
                                  'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                {isTesting ? (
                                  <svg className="animate-spin h-3 w-3 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                ) : (
                                  testResult === 'SUCCESS' ? '연결 성공' : (testResult === 'FAILURE' ? '연결 실패' : 'Test')
                                )}
                              </button>
                               <button 
                                 onClick={handleSaveApiKey}
                                 className="px-3 py-1.5 bg-brand-black text-white rounded text-xs font-bold hover:bg-slate-800 whitespace-nowrap"
                               >
                                 저장
                               </button>
                             </>
                           )}
                        </div>
                        {/* Test Message */}
                        {testResult === 'FAILURE' && !isKeySaved && (
                          <p className="text-[10px] text-red-500 mt-1">
                            연결에 실패했습니다. API Key가 올바른지 확인해주세요. (브라우저 직접 호출 제한이 있을 수 있습니다)
                          </p>
                        )}
                        {testResult === 'SUCCESS' && !isKeySaved && (
                          <p className="text-[10px] text-green-600 mt-1">
                            연결이 확인되었습니다. '저장' 버튼을 눌러 설정을 완료하세요.
                          </p>
                        )}
                     </div>
                     
                     {/* Action Buttons */}
                     <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                       <div className="text-xs text-slate-500">
                          {isKeySaved ? (
                             <span className="flex items-center gap-1 text-brand-sage font-medium">
                               <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                               Key Saved
                             </span>
                          ) : (
                             <span className="text-slate-400">Key not saved</span>
                          )}
                       </div>
                       
                       <button
                          onClick={handleSetActiveProvider}
                          disabled={!isKeySaved && selectedProvider !== 'GEMINI'} // Gemini uses env key if not saved
                          className={`text-xs px-3 py-1.5 rounded font-bold transition-all ${
                            activeProvider === selectedProvider 
                              ? 'bg-slate-200 text-slate-500 cursor-default'
                              : 'bg-brand-sage text-brand-black hover:bg-[#858d6d] shadow-sm'
                          }`}
                       >
                          {activeProvider === selectedProvider ? 'Currently Active' : 'Set as Active'}
                       </button>
                     </div>

                   </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase">App Settings</h3>
                
                {/* Theme Toggle Placeholder */}
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-100 opacity-60 cursor-not-allowed" title="준비 중">
                   <div className="flex items-center gap-3">
                      <div className="p-2 bg-white rounded border border-slate-200 text-slate-400">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2"/><path d="M12 21v2"/><path d="M4.22 4.22l1.42 1.42"/><path d="M18.36 18.36l1.42 1.42"/><path d="M1 12h2"/><path d="M21 12h2"/><path d="M4.22 19.78l1.42-1.42"/><path d="M18.36 5.64l1.42-1.42"/></svg>
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-600">다크 모드</div>
                        <div className="text-xs text-slate-400">준비 중입니다.</div>
                      </div>
                   </div>
                   <div className="w-8 h-4 bg-slate-200 rounded-full"></div>
                </div>
              </div>

              <hr className="border-slate-100" />

              {/* Danger Zone */}
              <div>
                <h3 className="text-xs font-bold text-red-500 uppercase mb-3 flex items-center gap-2">
                   <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                   Danger Zone
                </h3>
                <div className="bg-red-50 border border-red-100 rounded-lg p-4">
                  <p className="text-xs text-red-700 mb-3">
                    앱 사용에 문제가 있거나 데이터를 초기화하고 싶을 때 사용하세요. 저장된 로컬 데이터가 모두 삭제됩니다.
                  </p>
                  <button 
                    onClick={handleClearData}
                    className="px-3 py-1.5 bg-white border border-red-200 text-red-600 text-xs font-bold rounded hover:bg-red-100 transition-colors"
                  >
                    데이터 및 캐시 초기화
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex justify-between items-center shrink-0">
           <div className="flex flex-col">
              <span className="text-xs font-bold text-slate-500">SEO-i Studio</span>
              <span className="text-xs text-slate-400">Provider: {activeProvider}</span>
           </div>
           <button 
             onClick={signOut} 
             className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-slate-600 hover:text-brand-red hover:bg-white rounded-lg transition-colors border border-transparent hover:border-slate-200"
           >
             <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
             로그아웃
           </button>
        </div>
      </div>
    </div>
  );
};