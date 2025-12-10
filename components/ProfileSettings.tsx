
import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { AiProvider } from '../types.ts';
import { encryptData } from '../utils/secureStorage.ts';
import { testApiConnection } from '../services/geminiService.ts';
import { Link } from 'react-router-dom';
import { supabase } from '../services/supabaseClient.ts';

interface ProfileSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

type SettingsTab = 'PROFILE' | 'SUBSCRIPTION' | 'SETTINGS';

const PROVIDERS: { id: AiProvider; name: string; placeholder: string; defaultModel: string }[] = [
  { id: 'GEMINI', name: 'Google Gemini (기본)', placeholder: 'Paste your API Key here', defaultModel: 'gemini-3-pro-preview' },
  { id: 'OPENAI', name: 'OpenAI (GPT-4o)', placeholder: 'sk-...', defaultModel: 'gpt-4o' },
  { id: 'CLAUDE', name: 'Anthropic (Claude 3.5)', placeholder: 'sk-ant-...', defaultModel: 'claude-3-5-sonnet-latest' },
  { id: 'GROK', name: 'xAI (Grok 2)', placeholder: 'Paste your API Key here', defaultModel: 'grok-2-latest' },
  { id: 'PERPLEXITY', name: 'Perplexity (Sonar)', placeholder: 'pplx-...', defaultModel: 'llama-3.1-sonar-large-128k-online' },
  { id: 'OLLAMA', name: 'Ollama (Local)', placeholder: 'http://localhost:11434', defaultModel: 'llama3' },
];

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({ isOpen, onClose }) => {
  const { user, signOut } = useAuth();
  const { subscription, upgradeToPlan } = useSubscription();
  const { notify } = useNotification();
  const { confirm } = useConfirm();
  const [activeTab, setActiveTab] = useState<SettingsTab>('PROFILE');
  
  // Custom API Key & Provider State
  const [selectedProvider, setSelectedProvider] = useState<AiProvider>('GEMINI');
  const [activeProvider, setActiveProvider] = useState<AiProvider>('GEMINI');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [isKeySaved, setIsKeySaved] = useState(false);
  
  // Test Connection State
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<'SUCCESS' | 'FAILURE' | null>(null);

  // Password Change State
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  useEffect(() => {
    if (isOpen) {
      // Load Active Provider
      const savedActive = localStorage.getItem('selected_ai_provider') as AiProvider;
      if (savedActive) setActiveProvider(savedActive);
      else setActiveProvider('GEMINI');

      // Load Key for current selected provider view
      loadKeyForProvider(selectedProvider);
      
      // Reset Password State
      setIsChangingPassword(false);
      setNewPassword('');
      setConfirmPassword('');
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
    notify('success', `${selectedProvider} API Key가 안전하게 저장되었습니다.`);
  };

  const handleRemoveApiKey = async () => {
    const shouldRemove = await confirm({
      title: 'API Key 삭제',
      message: `저장된 ${selectedProvider} API Key를 삭제하시겠습니까?`,
      confirmLabel: '삭제',
      variant: 'danger'
    });

    if (shouldRemove) {
      localStorage.removeItem(`custom_api_key_${selectedProvider}`);
      setIsKeySaved(false);
      setTestResult(null);
      // If removing active provider's key, revert to Gemini default logic implicitly handled by service
      if (activeProvider === selectedProvider && selectedProvider !== 'GEMINI') {
         localStorage.setItem('selected_ai_provider', 'GEMINI');
         setActiveProvider('GEMINI');
         notify('info', "기본 모델(Gemini)로 자동 전환되었습니다.");
      } else {
         notify('success', "API Key가 삭제되었습니다.");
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
        notify('success', "연결 성공!");
      } else {
        setTestResult('FAILURE');
        notify('error', "연결 실패. API Key를 확인해주세요.");
      }
    } catch (e) {
      setTestResult('FAILURE');
      notify('error', "연결 테스트 중 오류가 발생했습니다.");
    } finally {
      setIsTesting(false);
    }
  };

  const handleSetActiveProvider = () => {
    localStorage.setItem('selected_ai_provider', selectedProvider);
    setActiveProvider(selectedProvider);
    notify('success', `${PROVIDERS.find(p => p.id === selectedProvider)?.name}가 기본 생성 모델로 설정되었습니다.`);
  };

  const handleClearData = async () => {
    const shouldClear = await confirm({
      title: '데이터 초기화',
      message: '정말로 모든 앱 데이터를 초기화하시겠습니까?\n이 작업은 되돌릴 수 없으며 자동으로 로그아웃됩니다.',
      confirmLabel: '초기화',
      variant: 'danger'
    });

    if (shouldClear) {
      localStorage.clear();
      window.location.reload();
    }
  };

  const handleUpdatePassword = async () => {
    if (!newPassword || !confirmPassword) {
      notify('warning', '새 비밀번호를 입력해주세요.');
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('error', '비밀번호가 일치하지 않습니다.');
      return;
    }
    if (newPassword.length < 6) {
      notify('warning', '비밀번호는 6자 이상이어야 합니다.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      
      notify('success', '비밀번호가 성공적으로 변경되었습니다.');
      setIsChangingPassword(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      console.error(error);
      notify('error', `변경 실패: ${error.message}`);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  if (!isOpen) return null;

  const getPlanBadgeColor = (tier: string) => {
    switch (tier) {
      case 'ADMIN': return 'bg-purple-600 text-white border-purple-400';
      case 'BUSINESS': return 'bg-blue-600 text-white border-blue-400';
      case 'PRO': return 'bg-brand-red text-white border-red-400';
      case 'PERSONAL': return 'bg-teal-600 text-white border-teal-400';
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
      <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden animate-[slideIn_0.2s_ease-out] flex flex-col max-h-[90vh]">
        
        <div className="flex h-full">
           {/* Sidebar Navigation */}
           <div className="w-1/3 bg-slate-50 border-r border-slate-200 flex flex-col p-4">
              <div className="mb-6 flex flex-col items-center text-center">
                 <div className="h-16 w-16 rounded-full bg-brand-black text-white flex items-center justify-center text-2xl font-bold mb-3 shadow-md">
                    {user?.email?.charAt(0).toUpperCase()}
                 </div>
                 <div className="text-sm font-bold text-slate-700 truncate w-full">{user?.email?.split('@')[0]}</div>
                 <div className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase mt-1 ${getPlanBadgeColor(subscription.tier)}`}>
                    {subscription.tier} Member
                 </div>
              </div>

              <div className="flex-1 space-y-1">
                 <button 
                   onClick={() => setActiveTab('PROFILE')}
                   className={`w-full text-left px-3 py-2 rounded-lg text-sm font-bold transition-colors ${activeTab === 'PROFILE' ? 'bg-white text-brand-black shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                 >
                   내 프로필
                 </button>
                 <button 
                   onClick={() => setActiveTab('SUBSCRIPTION')}
                   className={`w-full text-left px-3 py-2 rounded-lg text-sm font-bold transition-colors ${activeTab === 'SUBSCRIPTION' ? 'bg-white text-brand-black shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                 >
                   구독 관리
                 </button>
                 <button 
                   onClick={() => setActiveTab('SETTINGS')}
                   className={`w-full text-left px-3 py-2 rounded-lg text-sm font-bold transition-colors ${activeTab === 'SETTINGS' ? 'bg-white text-brand-black shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                 >
                   AI 설정
                 </button>
              </div>

              <div className="pt-4 border-t border-slate-200 mt-4">
                 <button 
                   onClick={signOut} 
                   className="w-full flex items-center gap-2 px-3 py-2 text-sm font-bold text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                 >
                   <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                   로그아웃
                 </button>
              </div>
           </div>

           {/* Content Area */}
           <div className="w-2/3 flex flex-col bg-white">
              {/* Header */}
              <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                 <h2 className="text-lg font-bold text-brand-black">
                    {activeTab === 'PROFILE' && '계정 정보'}
                    {activeTab === 'SUBSCRIPTION' && '구독 및 사용량'}
                    {activeTab === 'SETTINGS' && 'AI 모델 설정'}
                 </h2>
                 <button onClick={onClose} className="text-slate-400 hover:text-brand-black p-1">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                 </button>
              </div>

              {/* Scrollable Content */}
              <div className="flex-1 overflow-y-auto p-6">
                 
                 {/* PROFILE CONTENT */}
                 {activeTab === 'PROFILE' && (
                    <div className="space-y-6 animate-[fadeIn_0.2s_ease-out]">
                       <div className="space-y-4">
                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                             <h3 className="text-xs font-bold text-slate-400 uppercase mb-3">기본 정보 (Basic Info)</h3>
                             <div className="space-y-3">
                                <div className="flex flex-col">
                                   <span className="text-xs text-slate-500">이메일</span>
                                   <span className="text-sm font-medium text-brand-black">{user?.email}</span>
                                </div>
                                <div className="flex flex-col">
                                   <span className="text-xs text-slate-500">가입일</span>
                                   <span className="text-sm font-medium text-brand-black">{memberSince}</span>
                                </div>
                                <div className="flex flex-col">
                                   <span className="text-xs text-slate-500">마지막 로그인</span>
                                   <span className="text-sm font-medium text-brand-black">{lastLogin}</span>
                                </div>
                             </div>
                          </div>
                          
                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                             <h3 className="text-xs font-bold text-slate-400 uppercase mb-3">보안 (Security)</h3>
                             <div className="flex flex-col gap-3">
                                <div className="flex justify-between items-center">
                                   <span className="text-sm text-slate-600">비밀번호</span>
                                   {!isChangingPassword && (
                                      <button 
                                        onClick={() => setIsChangingPassword(true)} 
                                        className="text-xs text-brand-sage font-bold hover:underline"
                                      >
                                        비밀번호 변경
                                      </button>
                                   )}
                                </div>
                                
                                {isChangingPassword && (
                                   <div className="bg-white p-3 rounded-lg border border-slate-200 mt-1 space-y-3 animate-[fadeIn_0.2s_ease-out]">
                                      <input 
                                        type="password" 
                                        placeholder="새 비밀번호 (6자 이상)" 
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        className="w-full text-sm px-3 py-2 border rounded outline-none focus:border-brand-sage"
                                      />
                                      <input 
                                        type="password" 
                                        placeholder="비밀번호 확인" 
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className="w-full text-sm px-3 py-2 border rounded outline-none focus:border-brand-sage"
                                      />
                                      <div className="flex justify-end gap-2">
                                         <button 
                                            onClick={() => {
                                              setIsChangingPassword(false);
                                              setNewPassword('');
                                              setConfirmPassword('');
                                            }}
                                            className="px-3 py-1.5 text-xs text-slate-500 font-bold hover:bg-slate-100 rounded"
                                            disabled={isUpdatingPassword}
                                         >
                                            취소
                                         </button>
                                         <button 
                                            onClick={handleUpdatePassword}
                                            disabled={isUpdatingPassword}
                                            className="px-3 py-1.5 bg-brand-black text-white text-xs font-bold rounded hover:bg-slate-800 disabled:opacity-50 flex items-center gap-1"
                                         >
                                            {isUpdatingPassword ? '변경 중...' : '저장하기'}
                                         </button>
                                      </div>
                                   </div>
                                )}
                             </div>
                          </div>
                       </div>
                    </div>
                 )}

                 {/* SUBSCRIPTION CONTENT */}
                 {activeTab === 'SUBSCRIPTION' && (
                    <div className="space-y-6 animate-[fadeIn_0.2s_ease-out]">
                       <div className="bg-brand-black text-white rounded-xl p-5 shadow-lg relative overflow-hidden">
                          <div className="absolute top-0 right-0 w-32 h-32 bg-brand-sage rounded-full blur-[40px] opacity-20"></div>
                          <div className="relative z-10">
                             <div className="flex justify-between items-start mb-4">
                                <div>
                                   <h3 className="text-sm font-bold opacity-80">현재 플랜 (Current Plan)</h3>
                                   <div className="text-2xl font-bold">{subscription.tier}</div>
                                </div>
                                {subscription.tier !== 'FREE' && (
                                   <span className="bg-brand-sage text-brand-black text-[10px] font-bold px-2 py-1 rounded">ACTIVE</span>
                                )}
                             </div>
                             {subscription.tier === 'FREE' && (
                                <button 
                                  onClick={() => { onClose(); upgradeToPlan('PRO'); }}
                                  className="w-full py-2 bg-white text-brand-black text-xs font-bold rounded hover:bg-slate-200 transition-colors"
                                >
                                  Pro 플랜으로 업그레이드
                                </button>
                             )}
                          </div>
                       </div>

                       <div className="bg-white border border-slate-200 rounded-xl p-5">
                          <div className="flex items-center justify-between mb-2">
                             <h3 className="text-sm font-bold text-brand-black">이번 달 사용량 (Usage This Month)</h3>
                             <span className="text-xs font-medium text-slate-500">
                                {subscription.usageCount} / {subscription.tier === 'ADMIN' || subscription.tier === 'BUSINESS' || subscription.tier === 'PRO' || subscription.tier === 'PERSONAL' ? '∞' : subscription.usageLimit}
                             </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mb-2">
                             <div 
                               className={`h-full rounded-full transition-all duration-500 ${subscription.usageCount >= subscription.usageLimit && !['ADMIN', 'BUSINESS', 'PRO', 'PERSONAL', 'TEAM'].includes(subscription.tier) ? 'bg-brand-red' : 'bg-brand-sage'}`} 
                               style={{ width: `${['ADMIN', 'BUSINESS', 'PRO', 'PERSONAL', 'TEAM'].includes(subscription.tier) ? 0 : Math.min(100, (subscription.usageCount / (subscription.usageLimit || 1)) * 100)}%` }}
                             ></div>
                          </div>
                          <p className="text-[10px] text-slate-400">
                             초기화: {new Date(subscription.lastReset || Date.now()).toLocaleDateString()}
                          </p>
                       </div>
                       
                       <Link to="/pricing" onClick={onClose} className="block text-center text-xs text-slate-500 hover:text-brand-black underline">
                          전체 요금제 비교하기
                       </Link>
                    </div>
                 )}

                 {/* SETTINGS CONTENT */}
                 {activeTab === 'SETTINGS' && (
                    <div className="space-y-6 animate-[fadeIn_0.2s_ease-out]">
                       <div className="space-y-3">
                          <label className="block text-xs font-bold text-slate-500 uppercase">사용 중인 AI 모델</label>
                          <select 
                             value={selectedProvider} 
                             onChange={(e) => setSelectedProvider(e.target.value as AiProvider)}
                             className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-700 outline-none focus:ring-1 focus:ring-brand-black"
                          >
                             {PROVIDERS.map(p => (
                               <option key={p.id} value={p.id}>{p.name}</option>
                             ))}
                          </select>
                       </div>

                       <div className="space-y-3">
                          <label className="block text-xs font-bold text-slate-500 uppercase">
                             {selectedProvider === 'OLLAMA' ? '호스트 URL' : 'API 키'}
                          </label>
                          <div className="flex gap-2">
                             <input 
                                type={selectedProvider === 'OLLAMA' ? "text" : "password"}
                                placeholder={currentProviderInfo?.placeholder}
                                value={apiKeyInput}
                                onChange={(e) => setApiKeyInput(e.target.value)}
                                disabled={isKeySaved}
                                className={`flex-1 text-sm border rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-brand-black ${isKeySaved ? 'bg-slate-100 text-slate-400' : 'bg-white'}`}
                             />
                             {isKeySaved ? (
                                <button 
                                  onClick={handleRemoveApiKey}
                                  className="px-3 py-2 bg-slate-100 text-slate-500 border border-slate-200 rounded-lg text-xs font-bold hover:bg-red-50 hover:text-red-600 whitespace-nowrap"
                                >
                                  삭제
                                </button>
                             ) : (
                                <button 
                                  onClick={handleSaveApiKey}
                                  className="px-3 py-2 bg-brand-black text-white rounded-lg text-xs font-bold hover:bg-slate-800 whitespace-nowrap"
                                >
                                  저장
                                </button>
                             )}
                          </div>
                          
                          {/* Connection Status / Actions */}
                          <div className="flex items-center justify-between pt-2">
                             <div className="text-xs">
                                {isKeySaved ? (
                                   <span className="text-green-600 font-bold flex items-center gap-1">
                                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                                      저장됨
                                   </span>
                                ) : (
                                   <span className="text-slate-400">설정되지 않음</span>
                                )}
                             </div>
                             
                             <div className="flex gap-2">
                                <button
                                   onClick={handleTestConnection}
                                   disabled={isTesting || (!apiKeyInput && !isKeySaved)}
                                   className={`text-xs px-3 py-1.5 rounded font-bold border ${testResult === 'SUCCESS' ? 'text-green-600 border-green-200 bg-green-50' : 'text-slate-500 border-slate-200 hover:bg-slate-50'}`}
                                >
                                   {isTesting ? '테스트 중...' : (testResult === 'SUCCESS' ? '연결됨' : '테스트')}
                                </button>
                                <button
                                   onClick={handleSetActiveProvider}
                                   disabled={activeProvider === selectedProvider}
                                   className={`text-xs px-3 py-1.5 rounded font-bold ${activeProvider === selectedProvider ? 'bg-slate-100 text-slate-400 cursor-default' : 'bg-brand-sage text-brand-black hover:bg-white border border-transparent hover:border-brand-sage'}`}
                                >
                                   {activeProvider === selectedProvider ? '사용 중' : '활성화'}
                                </button>
                             </div>
                          </div>
                       </div>
                       
                       <hr className="border-slate-100" />
                       
                       <div className="pt-2">
                          <h3 className="text-xs font-bold text-red-500 uppercase mb-2">데이터 초기화 (Danger Zone)</h3>
                          <button 
                            onClick={handleClearData}
                            className="w-full py-2 border border-red-200 text-red-600 bg-red-50 rounded-lg text-xs font-bold hover:bg-red-100 transition-colors"
                          >
                            앱 데이터를 모두 지우고 초기화
                          </button>
                       </div>
                    </div>
                 )}
              </div>
           </div>
        </div>
      </div>
    </div>
  );
};
