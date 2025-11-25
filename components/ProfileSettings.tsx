import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

interface ProfileSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

type SettingsTab = 'PROFILE' | 'SUBSCRIPTION' | 'SETTINGS';

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({ isOpen, onClose }) => {
  const { user, signOut } = useAuth();
  const { subscription, upgradeToPlan } = useSubscription();
  const [activeTab, setActiveTab] = useState<SettingsTab>('PROFILE');
  
  // Custom API Key State
  const [customApiKey, setCustomApiKey] = useState('');
  const [isKeySaved, setIsKeySaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const savedKey = localStorage.getItem('custom_api_key_GEMINI');
      if (savedKey) {
        setIsKeySaved(true);
        // Do not show the key for security, just show status
      }
    }
  }, [isOpen]);

  const handleSaveApiKey = () => {
    if (!customApiKey.trim()) return;
    localStorage.setItem('custom_api_key_GEMINI', customApiKey.trim());
    setCustomApiKey('');
    setIsKeySaved(true);
    alert('API Key가 저장되었습니다. 이제 이 키를 사용하여 콘텐츠를 생성합니다.');
  };

  const handleRemoveApiKey = () => {
    if (confirm('저장된 API Key를 삭제하시겠습니까? 기본 시스템 키로 돌아갑니다.')) {
      localStorage.removeItem('custom_api_key_GEMINI');
      setIsKeySaved(false);
    }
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
                <h3 className="text-xs font-bold text-slate-400 uppercase">Personal API Key</h3>
                
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
                   <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                     기본 제공량(Quota)을 초과했거나, 본인의 Gemini API Key를 사용하고 싶다면 이곳에 입력하세요. 
                     키는 브라우저 로컬 스토리지에 안전하게 저장됩니다.
                   </p>
                   
                   <div className="space-y-3">
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">Model Service</label>
                        <select className="w-full text-sm border border-slate-300 rounded px-2 py-1.5 bg-white text-slate-700 outline-none">
                           <option>Google Gemini (Recommended)</option>
                        </select>
                     </div>
                     
                     <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">API Key</label>
                        <div className="flex gap-2">
                           <input 
                             type="password" 
                             placeholder={isKeySaved ? "••••••••••••••••••••••••" : "Paste your API Key here"}
                             value={customApiKey}
                             onChange={(e) => setCustomApiKey(e.target.value)}
                             disabled={isKeySaved}
                             className={`flex-1 text-sm border rounded px-3 py-1.5 outline-none focus:ring-1 focus:ring-brand-black ${isKeySaved ? 'bg-slate-100 text-slate-400' : 'bg-white'}`}
                           />
                           {isKeySaved ? (
                             <button 
                               onClick={handleRemoveApiKey}
                               className="px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 rounded text-xs font-bold hover:bg-red-100"
                             >
                               삭제
                             </button>
                           ) : (
                             <button 
                               onClick={handleSaveApiKey}
                               className="px-3 py-1.5 bg-brand-black text-white rounded text-xs font-bold hover:bg-slate-800"
                             >
                               저장
                             </button>
                           )}
                        </div>
                     </div>

                     {isKeySaved && (
                       <div className="flex items-center gap-2 mt-2 text-xs text-brand-sage font-medium">
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                          저장됨 (사용 중)
                       </div>
                     )}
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
              <span className="text-[10px] text-slate-400">Version 1.5.0</span>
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