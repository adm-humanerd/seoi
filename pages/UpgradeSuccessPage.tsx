import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

export const UpgradeSuccessPage: React.FC = () => {
  const { subscription } = useSubscription();
  const navigate = useNavigate();

  useEffect(() => {
    // 5초 후 대시보드로 자동 이동
    const timer = setTimeout(() => {
      navigate('/app');
    }, 5000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen bg-brand-light flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
      {/* Confetti / Decor */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
         <div className="absolute top-[20%] left-[20%] w-4 h-4 bg-brand-red rounded-full animate-bounce delay-100"></div>
         <div className="absolute top-[30%] right-[20%] w-6 h-6 bg-brand-sage rounded-full animate-bounce delay-300"></div>
         <div className="absolute bottom-[20%] left-[30%] w-3 h-3 bg-brand-black rounded-full animate-bounce delay-500"></div>
      </div>

      <div className="bg-white p-10 rounded-2xl shadow-2xl max-w-lg w-full border border-slate-100 relative z-10 animate-[slideIn_0.5s_ease-out]">
        <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        
        <h1 className="text-3xl font-extrabold text-brand-black mb-4">
          업그레이드 완료! 🎉
        </h1>
        <p className="text-slate-600 mb-8 leading-relaxed">
          <span className="font-bold text-brand-black">{subscription.tier} Plan</span>으로 성공적으로 업그레이드되었습니다.<br/>
          이제 SEO-i의 모든 기능을 제한 없이 활용해보세요.
        </p>

        <Link 
          to="/app"
          className="block w-full py-4 bg-brand-black text-white text-lg font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg hover:shadow-xl hover:-translate-y-1"
        >
          대시보드로 돌아가기
        </Link>
        <p className="mt-4 text-xs text-slate-400">
          5초 후 자동으로 대시보드로 이동합니다...
        </p>
      </div>
    </div>
  );
};