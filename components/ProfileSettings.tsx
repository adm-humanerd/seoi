import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';

interface ProfileSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({ isOpen, onClose }) => {
  const { user, signOut } = useAuth();
  const { subscription, daysRemaining, upgradeToPlan } = useSubscription();

  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setApiKey(localStorage.getItem('gemini_api_key') || '');
    }
  }, [isOpen]);

  const handleSaveKey = () => {
    if (apiKey.trim()) {
      localStorage.setItem('gemini_api_key', apiKey.trim());
      alert("API Key가 저장되었습니다. 사용량 제한 없이 이용 가능합니다.");
    } else {
      localStorage.removeItem('gemini_api_key');
      alert("API Key가 삭제되었습니다. 기본 사용량이 적용됩니다.");
    }
  };

  const handleClearData = () => {
    if (confirm("정말로 모든 앱 데이터를 초기화하시겠습니까? 이 작업은 되돌릴 수 없습니다.")) {
      localStorage.clear();
      window.location.reload();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-brand-black/40 backdrop-blur-sm transition-opacity" onClick={onClose}></div>
      <div className="relative bg-white rounded-xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden animate-[slideIn_0.2s_ease-out]">
        
        {/* Header */}
        <div className="bg-brand-black p-6 text-white flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-brand-sage text-brand-black flex items-center justify-center text-xl font-bold border-2 border-white/20">
               {user?.email?.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-bold text-lg">{user?.email}</h2>
              <div className="flex items-center gap-2 mt-1">
                 <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${subscription.tier === 'FREE' ? 'bg-slate-600 text-white' : 'bg-brand-red text-white'}`}>
                    {subscription.tier} Plan
                 </span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="text-white/50 hover:text-white">✕</button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          
          {/* Subscription Usage */}
          <div>
            <div className="flex justify-between text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">
              <span>Monthly Usage</span>
              <span>{subscription.usageCount} / {subscription.usageLimit === 9999 ? '∞' : subscription.usageLimit}</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
              <div 
                className={`h-full rounded-full ${subscription.usageCount >= subscription.usageLimit ? 'bg-brand-red' : 'bg-brand-sage'}`} 
                style={{ width: `${Math.min(100, (subscription.usageCount / (subscription.usageLimit || 1)) * 100)}%` }}
              ></div>
            </div>
            {subscription.tier === 'FREE' && (
              <button onClick={() => upgradeToPlan('PRO')} className="mt-3 w-full py-2 bg-brand-black text-white text-xs font-bold rounded hover:bg-slate-800">
                PRO로 업그레이드
              </button>
            )}
          </div>

          <hr className="border-slate-100" />

          {/* API Key Settings */}
          <div>
            <h3 className="text-sm font-bold text-brand-black mb-2 flex items-center gap-2">
              Gemini API Key
              <span className="text-[10px] font-normal text-slate-400 border border-slate-200 px-1 rounded">Optional</span>
            </h3>
            <div className="flex gap-2 mb-2">
              <input 
                type={showKey ? "text" : "password"} 
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AI Studio API Key 입력"
                className="flex-1 px-3 py-2 border border-slate-300 rounded text-sm focus:ring-2 focus:ring-brand-sage outline-none bg-slate-50"
              />
              <button 
                onClick={() => setShowKey(!showKey)} 
                className="px-3 py-2 border border-slate-300 rounded text-slate-500 hover:text-brand-black hover:bg-slate-50 transition-colors"
                title={showKey ? "Hide Key" : "Show Key"}
              >
                {showKey ? (
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                )}
              </button>
            </div>
            <p className="text-[10px] text-slate-500 mb-2">
              개인 API Key를 등록하면 <b>사용량 제한 없이</b> SEO-i를 이용할 수 있습니다. 
              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="ml-1 text-brand-sage font-bold hover:underline">
                키 발급받기 →
              </a>
            </p>
            <button 
              onClick={handleSaveKey} 
              className="w-full py-2 border border-slate-300 bg-white text-brand-black text-xs font-bold rounded hover:bg-brand-light transition-colors"
            >
              API Key 저장하기
            </button>
          </div>

          <hr className="border-slate-100" />

          {/* Danger Zone */}
          <div>
            <h3 className="text-sm font-bold text-brand-black mb-2">Danger Zone</h3>
            <button 
              onClick={handleClearData}
              className="text-xs text-red-500 hover:text-red-700 font-medium underline"
            >
              모든 앱 데이터 및 캐시 초기화
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 p-4 border-t border-slate-100 flex justify-between items-center">
           <span className="text-xs text-slate-400">v1.3.1</span>
           <button onClick={signOut} className="text-sm font-bold text-brand-red hover:underline">로그아웃</button>
        </div>
      </div>
    </div>
  );
};