
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

export const BillingNotification: React.FC = () => {
  const { subscription, daysRemaining, graceDaysRemaining } = useSubscription();
  const navigate = useNavigate();

  // Condition 1: Trial Active but <= 3 days left (Strong Warning)
  if (subscription.status === 'TRIAL' && daysRemaining !== null && daysRemaining <= 3) {
    return (
      <div className="bg-orange-500 text-white px-6 py-3 shadow-md flex flex-col md:flex-row items-center justify-between gap-3 animate-[slideIn_0.3s_ease-out] relative z-30">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-white/20 rounded-full">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </div>
          <div>
            <p className="font-bold text-sm md:text-base">
              무료 체험이 {daysRemaining === 0 ? '오늘' : `${daysRemaining}일 후`} 종료됩니다.
            </p>
            <p className="text-xs md:text-sm opacity-90">
              계속 사용하시려면 결제 정보를 등록해주세요.
            </p>
          </div>
        </div>
        <button 
          onClick={() => navigate('/pricing')}
          className="whitespace-nowrap px-4 py-2 bg-white text-orange-600 font-bold rounded-lg text-sm hover:bg-orange-50 transition-colors shadow-sm"
        >
          지금 업그레이드
        </button>
      </div>
    );
  }

  // Condition 2: Expired & In Grace Period (Critical Warning)
  // Removed animate-pulse to follow Rule 5 (No negative/anxious animation)
  if (subscription.status === 'EXPIRED' && !subscription.dataWiped && graceDaysRemaining !== null) {
    return (
      <div className="bg-red-600 text-white px-6 py-4 shadow-md flex flex-col md:flex-row items-center justify-between gap-3 animate-[slideIn_0.3s_ease-out] relative z-30">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-white/20 rounded-full">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <div>
            <p className="font-extrabold text-sm md:text-base uppercase tracking-wide">
              ⚠️ 서비스 이용이 제한되었습니다
            </p>
            <p className="text-xs md:text-sm font-medium mt-0.5">
              <span className="underline decoration-2 underline-offset-2">{graceDaysRemaining}일 후</span> 모든 데이터(프로필, 소스)가 영구 삭제됩니다. 
              복구하려면 즉시 결제하세요.
            </p>
          </div>
        </div>
        <button 
          onClick={() => navigate('/pricing')}
          className="whitespace-nowrap px-6 py-2.5 bg-white text-red-600 font-extrabold rounded-lg text-sm hover:bg-red-50 transition-colors shadow-lg"
        >
          데이터 복구 및 결제하기
        </button>
      </div>
    );
  }

  return null;
};