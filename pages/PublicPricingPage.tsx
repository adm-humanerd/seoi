import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

export const PublicPricingPage: React.FC = () => {
  const { user } = useAuth();
  const { subscription, upgradeToPlan } = useSubscription(); 

  const currentTier = user ? subscription.tier : null;

  const renderButton = (tier: 'FREE' | 'PRO' | 'TEAM', label: string, onClick?: () => void, isPrimary: boolean = false) => {
    // Logged Out State
    if (!user) {
      if (tier === 'FREE') {
        return (
          <Link to="/login" className="block w-full py-3 rounded-lg border border-brand-black text-brand-black font-bold text-center hover:bg-slate-50 transition-colors">
            {label}
          </Link>
        );
      }
      return (
        <Link to="/login" className={`block w-full py-3 rounded-lg font-bold text-center transition-colors shadow-lg ${isPrimary ? 'bg-brand-black text-white hover:bg-slate-800' : 'border border-brand-black text-brand-black hover:bg-slate-50'}`}>
          {label}
        </Link>
      );
    }

    // Logged In State
    const isActive = currentTier === tier || (currentTier === 'ADMIN');
    
    // For Free Tier when Logged In
    if (tier === 'FREE') {
       return (
        <button 
          disabled 
          className="block w-full py-3 rounded-lg border border-slate-200 bg-slate-100 text-slate-400 font-bold text-center cursor-not-allowed"
        >
          {isActive ? '현재 이용 중' : '기본 플랜'}
        </button>
       );
    }

    // For Paid Tiers when Logged In
    if (isActive) {
      return (
        <button 
          disabled
          className="block w-full py-3 rounded-lg bg-slate-100 text-slate-500 font-bold text-center cursor-not-allowed"
        >
          현재 이용 중
        </button>
      );
    }

    return (
      <button 
        onClick={onClick}
        className={`block w-full py-3 rounded-lg font-bold text-center transition-colors shadow-lg ${isPrimary ? 'bg-brand-black text-white hover:bg-slate-800' : 'border border-brand-black text-brand-black hover:bg-slate-50'}`}
      >
        업그레이드
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar />
      
      <section className="py-20 px-6 text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold text-brand-black mb-6">
          합리적인 가격으로<br/>생산성을 극대화하세요.
        </h1>
        <p className="text-slate-500 max-w-2xl mx-auto mb-16 text-lg">
          무료 플랜으로 시작하고 필요할 때 업그레이드하세요.
        </p>

        <div className="max-w-6xl mx-auto grid md:grid-cols-3 gap-8 text-left">
          {/* Free Tier */}
          <div className="border border-slate-200 rounded-2xl p-8 hover:border-brand-sage transition-all relative bg-slate-50/50">
            <h3 className="text-xl font-bold text-slate-800 mb-2">Free Plan</h3>
            <div className="text-4xl font-extrabold text-brand-black mb-6">₩0 <span className="text-base font-normal text-slate-500">/ 월</span></div>
            <p className="text-sm text-slate-600 mb-8 h-10">SEO-i의 핵심 기능을 평생 무료로 체험하세요.</p>
            
            {renderButton('FREE', '무료로 시작하기')}

            <ul className="mt-8 space-y-3 text-sm text-slate-700">
              <li className="flex gap-2">✓ <b>월 5회</b> 콘텐츠 생성</li>
              <li className="flex gap-2">✓ 스타일 분석 무제한</li>
              <li className="flex gap-2">✓ 1개의 디지털 트윈 프로필</li>
            </ul>
          </div>

          {/* Pro Tier */}
          <div className="border-2 border-brand-black rounded-2xl p-8 relative shadow-2xl transform md:-translate-y-4 bg-white">
            <div className="absolute top-0 right-0 bg-brand-black text-white text-xs font-bold px-3 py-1 rounded-bl-lg rounded-tr-lg">MOST POPULAR</div>
            <h3 className="text-xl font-bold text-brand-black mb-2">Pro</h3>
            <div className="text-4xl font-extrabold text-brand-black mb-6">₩39,000 <span className="text-base font-normal text-slate-500">/ 월</span></div>
            <p className="text-sm text-slate-600 mb-8 h-10">개인 크리에이터와 프리랜서를 위한 최적의 플랜입니다.</p>
            
            {renderButton('PRO', '지금 시작하기', () => upgradeToPlan('PRO'), true)}

            <ul className="mt-8 space-y-3 text-sm text-slate-700">
              <li className="flex gap-2">✓ <b>월 50회</b> 콘텐츠 생성</li>
              <li className="flex gap-2">✓ 스타일 분석 무제한</li>
              <li className="flex gap-2">✓ 1개의 디지털 트윈 프로필</li>
              <li className="flex gap-2 text-brand-sage font-semibold">✓ 초과 시 개인 API Key 연동 가능</li>
            </ul>
          </div>

          {/* Team Tier */}
          <div className="border border-slate-200 rounded-2xl p-8 hover:border-brand-sage transition-all bg-white">
            <h3 className="text-xl font-bold text-brand-black mb-2">Team</h3>
            <div className="text-4xl font-extrabold text-brand-black mb-6">₩99,000 <span className="text-base font-normal text-slate-500">/ 월</span></div>
            <p className="text-sm text-slate-600 mb-8 h-10">여러 페르소나를 관리해야 하는 에이전시 및 팀.</p>
            
            {renderButton('TEAM', '팀 계정 생성', () => upgradeToPlan('TEAM'))}

            <ul className="mt-8 space-y-3 text-sm text-slate-700">
              <li className="flex gap-2">✓ <b>무제한</b> 콘텐츠 생성</li>
              <li className="flex gap-2">✓ <b>최대 10개</b>의 멀티 프로필</li>
              <li className="flex gap-2">✓ 우선 고객 지원</li>
              <li className="flex gap-2">✓ 팀원 초대 및 권한 관리 (준비중)</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};