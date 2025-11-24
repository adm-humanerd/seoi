import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

interface ProfileSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfileSettings: React.FC<ProfileSettingsProps> = ({ isOpen, onClose }) => {
  const { user, signOut } = useAuth();
  const { subscription, upgradeToPlan } = useSubscription();

  const handleClearData = () => {
    if (confirm("정말로 모든 앱 데이터를 초기화하시겠습니까? 이 작업은 되돌릴 수 없습니다.")) {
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
      default: return 'bg-slate-600 text-white border-slate-500';
    }
  };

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
                 <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${getPlanBadgeColor(subscription.tier)}`}>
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
              <span>{subscription.usageCount} / {subscription.tier === 'ADMIN' ? '∞' : (subscription.usageLimit === 9999 ? '∞' : subscription.usageLimit)}</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
              <div 
                className={`h-full rounded-full ${subscription.usageCount >= subscription.usageLimit && subscription.tier !== 'ADMIN' ? 'bg-brand-red' : 'bg-brand-sage'}`} 
                style={{ width: `${subscription.tier === 'ADMIN' ? 0 : Math.min(100, (subscription.usageCount / (subscription.usageLimit || 1)) * 100)}%` }}
              ></div>
            </div>
            
            <div className="flex flex-col gap-2 mt-3">
               {subscription.tier === 'FREE' && (
                  <button 
                    onClick={() => {
                      onClose(); // Close modal first
                      upgradeToPlan('PRO');
                    }}
                    className="w-full py-2 bg-brand-black text-white text-xs font-bold rounded hover:bg-slate-800 shadow-sm"
                  >
                    PRO로 업그레이드
                  </button>
               )}
               <Link 
                 to="/pricing" 
                 onClick={onClose}
                 className="w-full py-2 border border-slate-200 text-slate-600 text-xs font-bold rounded text-center hover:bg-slate-50"
               >
                 전체 요금제 보기
               </Link>
            </div>

            {subscription.tier === 'ADMIN' && (
              <p className="mt-3 text-xs text-purple-600 font-bold text-center">
                ✨ 슈퍼 관리자 권한이 활성화되었습니다.
              </p>
            )}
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