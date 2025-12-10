
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { PlanTier } from '../types.ts';

// 플랜 레벨 정의 (높을수록 상위 플랜)
const TIER_LEVELS: Record<string, number> = {
  'FREE': 0,
  'PERSONAL': 1,
  'PRO': 2,
  'TEAM': 2, // Legacy
  'BUSINESS': 3,
  'ENTERPRISE': 4,
  'ADMIN': 99
};

export const PublicPricingPage: React.FC = () => {
  const { user } = useAuth();
  const { subscription, upgradeToPlan } = useSubscription(); 
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');

  const currentTier = user ? subscription.tier : 'FREE';
  const currentLevel = TIER_LEVELS[currentTier] || 0;

  // 버튼 상태 결정 헬퍼 함수
  const getButtonState = (targetTier: PlanTier) => {
    const targetLevel = TIER_LEVELS[targetTier];

    if (currentTier === targetTier) {
      return { label: '현재 이용 중', mode: 'CURRENT', disabled: true };
    }
    
    if (currentLevel > targetLevel) {
      return { label: '다운그레이드', mode: 'DOWNGRADE', disabled: false };
    }

    // Free 유저면 '시작하기', 아니면 '업그레이드'
    const label = currentTier === 'FREE' ? '시작하기' : '업그레이드';
    return { label, mode: 'UPGRADE', disabled: false };
  };

  const personalBtn = getButtonState('PERSONAL');
  const proBtn = getButtonState('PRO');
  const businessBtn = getButtonState('BUSINESS');

  return (
    <div className="min-h-screen bg-white text-brand-black">
      <Helmet>
        <title>Pricing | SEO-i 요금제</title>
        <meta name="description" content="단순한 가격 정책. 모든 기능을 동일하게 제공하며, 필요한 Digital Twin 페르소나 개수에 맞춰 플랜을 선택하세요." />
      </Helmet>

      <PublicNavbar />
      
      <main>
        {/* Hero Section */}
        <section className="pt-20 pb-12 px-6 text-center max-w-4xl mx-auto">
          <h1 className="fluid-h2 font-extrabold text-brand-black mb-6 leading-tight text-balance keep-all">
            단순한 가격 정책,<br/>
            <span className="text-brand-sage">Digital Twin 개수</span>만 선택하세요.
          </h1>
          <p className="fluid-p text-slate-600 mb-8 leading-relaxed text-balance keep-all">
            모든 플랜에서 기능 차별 없이, <strong>모든 기능을 동일하게</strong> 제공합니다.<br/>
            나에게 필요한 페르소나(Digital Twin) 개수만 고민하세요.
          </p>

          {/* Billing Toggle */}
          <div className="flex items-center justify-center gap-4 mt-8">
             <span className={`text-sm font-bold transition-colors ${billingCycle === 'MONTHLY' ? 'text-brand-black' : 'text-slate-400'}`}>월간 결제</span>
             <button 
               onClick={() => setBillingCycle(prev => prev === 'MONTHLY' ? 'ANNUAL' : 'MONTHLY')}
               className="w-14 h-8 bg-brand-black rounded-full relative transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-sage"
             >
                <div className={`absolute top-1 left-1 w-6 h-6 bg-white rounded-full transition-transform duration-300 ${billingCycle === 'ANNUAL' ? 'translate-x-6' : ''}`}></div>
             </button>
             <span className={`text-sm font-bold transition-colors flex items-center gap-2 ${billingCycle === 'ANNUAL' ? 'text-brand-black' : 'text-slate-400'}`}>
                연간 결제
                <span className="bg-brand-red text-white text-[10px] px-2 py-0.5 rounded-full animate-pulse">20% 할인</span>
             </span>
          </div>
        </section>

        {/* Pricing Cards */}
        <section className="pb-24 px-6 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-start">
            
            {/* 1. PERSONAL PLAN */}
            <div className="bg-white rounded-3xl p-8 border border-slate-200 hover:border-slate-300 transition-all shadow-sm hover:shadow-md flex flex-col h-full relative">
               <div className="mb-6">
                  <h3 className="text-xl font-bold text-brand-black mb-2">Personal</h3>
                  <div className="flex items-baseline gap-1">
                     <span className="text-3xl font-extrabold">
                        {billingCycle === 'MONTHLY' ? '₩19,900' : '₩15,900'}
                     </span>
                     <span className="text-slate-500 font-medium">/월</span>
                  </div>
                  {billingCycle === 'ANNUAL' && (
                     <div className="text-xs text-brand-red font-bold mt-1">연간 190,800원 결제</div>
                  )}
                  <p className="text-sm text-slate-500 mt-2 min-h-[40px] keep-all">
                     나만의 문체를 완성하고 싶은<br/>개인 사용자를 위한 플랜
                  </p>
               </div>

               <div className="space-y-4 mb-8 flex-1">
                  <div className="p-4 bg-slate-50 rounded-xl text-center">
                     <span className="block text-xs text-slate-500 uppercase font-bold mb-1">Digital Twin</span>
                     <span className="text-2xl font-black text-brand-black">1개</span>
                  </div>
                  <ul className="space-y-3 text-sm text-slate-600">
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-brand-sage shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>모든 기본 기능 제공</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-brand-sage shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>무제한 콘텐츠 생성</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-brand-sage shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>지식 베이스(PDF/URL) 연동</span>
                     </li>
                  </ul>
               </div>

               <button 
                  onClick={() => upgradeToPlan('PERSONAL', billingCycle)}
                  disabled={personalBtn.disabled}
                  className={`w-full py-3.5 rounded-xl font-bold text-sm transition-all ${
                     personalBtn.mode === 'CURRENT' ? 'bg-slate-100 text-slate-400 cursor-default' : 
                     personalBtn.mode === 'DOWNGRADE' ? 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-50' :
                     'bg-white border border-brand-black text-brand-black hover:bg-slate-50'
                  }`}
               >
                  {personalBtn.label}
               </button>
            </div>

            {/* 2. PRO PLAN (Most Popular) */}
            <div className="bg-brand-black text-white rounded-3xl p-8 border-2 border-brand-black shadow-2xl flex flex-col h-full relative transform md:-translate-y-4">
               <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-sage text-brand-black px-4 py-1 rounded-full text-xs font-bold shadow-lg">
                  Most Popular
               </div>
               
               <div className="mb-6">
                  <h3 className="text-xl font-bold text-white mb-2">Pro</h3>
                  <div className="flex items-baseline gap-1">
                     <span className="text-3xl font-extrabold text-brand-sage">
                        {billingCycle === 'MONTHLY' ? '₩39,000' : '₩31,200'}
                     </span>
                     <span className="text-slate-400 font-medium">/월</span>
                  </div>
                  {billingCycle === 'ANNUAL' && (
                     <div className="text-xs text-brand-sage font-bold mt-1">연간 374,400원 결제</div>
                  )}
                  <p className="text-sm text-slate-300 mt-2 min-h-[40px] keep-all">
                     다양한 페르소나가 필요한<br/>프리랜서 및 전문가를 위한 플랜
                  </p>
               </div>

               <div className="space-y-4 mb-8 flex-1">
                  <div className="p-4 bg-white/10 rounded-xl text-center border border-white/10">
                     <span className="block text-xs text-slate-400 uppercase font-bold mb-1">Digital Twin</span>
                     <span className="text-2xl font-black text-white">3개</span>
                  </div>
                  <ul className="space-y-3 text-sm text-slate-300">
                     <li className="flex gap-2 items-start">
                        <span className="text-brand-sage font-bold">✓</span>
                        <span>Personal의 모든 기능</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <span className="text-brand-sage font-bold">✓</span>
                        <span className="font-bold text-white">콘텐츠 기획소 (Content Planner)</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <span className="text-brand-sage font-bold">✓</span>
                        <span>클라이언트별 맞춤 문체</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <span className="text-brand-sage font-bold">✓</span>
                        <span>플랫폼별 톤앤매너 관리</span>
                     </li>
                  </ul>
                  <div className="bg-brand-sage/20 p-3 rounded-lg text-xs text-brand-sage font-bold text-center mt-4">
                     💡 Personal 대비 2배 가격에 3배 가치!
                  </div>
               </div>

               <button 
                  onClick={() => upgradeToPlan('PRO', billingCycle)}
                  disabled={proBtn.disabled}
                  className={`w-full py-4 rounded-xl font-bold text-sm transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 ${
                     proBtn.mode === 'CURRENT' ? 'bg-white/10 text-slate-400 cursor-default shadow-none hover:translate-y-0' : 
                     proBtn.mode === 'DOWNGRADE' ? 'bg-transparent border border-white/30 text-white hover:bg-white/10' :
                     'bg-brand-sage text-brand-black hover:bg-white'
                  }`}
               >
                  {proBtn.label}
               </button>
            </div>

            {/* 3. BUSINESS PLAN */}
            <div className="bg-white rounded-3xl p-8 border border-slate-200 hover:border-slate-300 transition-all shadow-sm hover:shadow-md flex flex-col h-full relative">
               <div className="mb-6">
                  <h3 className="text-xl font-bold text-brand-black mb-2">Business</h3>
                  <div className="flex items-baseline gap-1">
                     <span className="text-3xl font-extrabold">
                        {billingCycle === 'MONTHLY' ? '₩99,000' : '₩79,200'}
                     </span>
                     <span className="text-slate-500 font-medium">/월</span>
                  </div>
                  {billingCycle === 'ANNUAL' && (
                     <div className="text-xs text-brand-red font-bold mt-1">연간 950,400원 결제</div>
                  )}
                  <p className="text-sm text-slate-500 mt-2 min-h-[40px] keep-all">
                     팀 협업과 자동화가 필요한<br/>에이전시 및 스타트업
                  </p>
               </div>

               <div className="space-y-4 mb-8 flex-1">
                  <div className="p-4 bg-slate-50 rounded-xl text-center">
                     <span className="block text-xs text-slate-500 uppercase font-bold mb-1">Digital Twin</span>
                     <span className="text-2xl font-black text-brand-black">10개</span>
                  </div>
                  <ul className="space-y-3 text-sm text-slate-600">
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-brand-sage shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>Pro의 모든 기능</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-brand-sage shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span className="font-bold text-brand-black">API 접근 권한 (개발자 친화)</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-brand-sage shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>팀 협업 & 고급 기획 기능</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-brand-sage shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>워크플로우 자동화</span>
                     </li>
                  </ul>
                  <div className="bg-slate-100 p-3 rounded-lg text-xs text-slate-600 text-center mt-4">
                     💼 팀원 10명 기준 = 1인당 월 9,900원
                  </div>
               </div>

               <button 
                  onClick={() => upgradeToPlan('BUSINESS', billingCycle)}
                  disabled={businessBtn.disabled}
                  className={`w-full py-3.5 rounded-xl font-bold text-sm transition-all ${
                     businessBtn.mode === 'CURRENT' ? 'bg-slate-100 text-slate-400 cursor-default' : 
                     businessBtn.mode === 'DOWNGRADE' ? 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-50' :
                     'bg-white border border-brand-black text-brand-black hover:bg-slate-50'
                  }`}
               >
                  {businessBtn.label}
               </button>
            </div>

            {/* 4. ENTERPRISE PLAN */}
            <div className="bg-slate-50 rounded-3xl p-8 border border-slate-200 flex flex-col h-full relative">
               <div className="mb-6">
                  <h3 className="text-xl font-bold text-slate-600 mb-2">Enterprise</h3>
                  <div className="flex items-baseline gap-1">
                     <span className="text-2xl font-extrabold text-slate-700">Custom</span>
                  </div>
                  {billingCycle === 'ANNUAL' && (
                     <div className="text-xs text-transparent mt-1 select-none">Spacer</div>
                  )}
                  <p className="text-sm text-slate-500 mt-2 min-h-[40px] keep-all">
                     대규모 도입 및 보안이 중요한<br/>기업 고객
                  </p>
               </div>

               <div className="space-y-4 mb-8 flex-1">
                  <div className="p-4 bg-white rounded-xl text-center border border-slate-200">
                     <span className="block text-xs text-slate-500 uppercase font-bold mb-1">Digital Twin</span>
                     <span className="text-2xl font-black text-slate-700">무제한</span>
                  </div>
                  <ul className="space-y-3 text-sm text-slate-600">
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>Business의 모든 기능</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>온프레미스(On-premise) 지원</span>
                     </li>
                     <li className="flex gap-2 items-start">
                        <svg className="w-5 h-5 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>SLA 및 전담 매니저</span>
                     </li>
                  </ul>
               </div>

               <Link 
                  to="/contact"
                  className="w-full block text-center py-3.5 rounded-xl font-bold text-sm bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 transition-all"
               >
                  문의하기
               </Link>
            </div>

          </div>
        </section>

        {/* Feature Comparison Table (New Section) */}
        <section className="py-20 bg-white border-t border-slate-100">
           <div className="max-w-6xl mx-auto px-6">
              <h2 className="text-2xl font-extrabold text-brand-black mb-12 text-center">기능 상세 비교</h2>
              
              <div className="overflow-x-auto">
                 <table className="w-full text-sm text-left border-collapse min-w-[800px]">
                    <thead>
                       <tr className="border-b border-slate-200">
                          <th className="py-4 px-6 font-bold text-slate-500 w-1/4">Feature</th>
                          <th className="py-4 px-6 font-bold text-brand-black w-1/5">Personal</th>
                          <th className="py-4 px-6 font-bold text-brand-sage w-1/5">Pro</th>
                          <th className="py-4 px-6 font-bold text-brand-black w-1/5">Business</th>
                          <th className="py-4 px-6 font-bold text-slate-500 w-1/5">Enterprise</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                       <tr className="bg-slate-50/50">
                          <td className="py-4 px-6 font-medium text-slate-700">Digital Twin Profiles</td>
                          <td className="py-4 px-6">1개</td>
                          <td className="py-4 px-6 font-bold text-brand-sage">3개</td>
                          <td className="py-4 px-6">10개</td>
                          <td className="py-4 px-6">무제한</td>
                       </tr>
                       <tr>
                          <td className="py-4 px-6 font-medium text-slate-700">Content Planner</td>
                          <td className="py-4 px-6 text-slate-300">Basic</td>
                          <td className="py-4 px-6 font-bold text-brand-sage">Standard</td>
                          <td className="py-4 px-6">Advanced</td>
                          <td className="py-4 px-6">Custom</td>
                       </tr>
                       <tr className="bg-slate-50/50">
                          <td className="py-4 px-6 font-medium text-slate-700">Knowledge Source Limit</td>
                          <td className="py-4 px-6">100MB</td>
                          <td className="py-4 px-6 font-bold text-brand-sage">500MB</td>
                          <td className="py-4 px-6">2GB</td>
                          <td className="py-4 px-6">Custom</td>
                       </tr>
                       <tr>
                          <td className="py-4 px-6 font-medium text-slate-700">Style Analysis Depth</td>
                          <td className="py-4 px-6">Standard</td>
                          <td className="py-4 px-6 font-bold text-brand-sage">Deep (Variance)</td>
                          <td className="py-4 px-6">Deep (Variance)</td>
                          <td className="py-4 px-6">Custom Tuning</td>
                       </tr>
                       <tr className="bg-slate-50/50">
                          <td className="py-4 px-6 font-medium text-slate-700">API Access</td>
                          <td className="py-4 px-6 text-slate-300">-</td>
                          <td className="py-4 px-6 text-slate-300">-</td>
                          <td className="py-4 px-6 text-green-600 font-bold">✓ Included</td>
                          <td className="py-4 px-6 text-green-600 font-bold">✓ Included</td>
                       </tr>
                       <tr>
                          <td className="py-4 px-6 font-medium text-slate-700">Support Level</td>
                          <td className="py-4 px-6">Email</td>
                          <td className="py-4 px-6 font-bold text-brand-sage">Priority Email</td>
                          <td className="py-4 px-6">Priority + Chat</td>
                          <td className="py-4 px-6">Dedicated Manager</td>
                       </tr>
                    </tbody>
                 </table>
              </div>
           </div>
        </section>

        {/* FAQ Section */}
        <section className="py-20 bg-slate-50 border-t border-slate-200">
           <div className="max-w-3xl mx-auto px-6">
              <h2 className="text-2xl font-extrabold text-brand-black mb-10 text-center">자주 묻는 질문</h2>
              <div className="space-y-4">
                 <div className="bg-white p-6 rounded-xl border border-slate-200">
                    <h3 className="font-bold text-brand-black mb-2">Q. 연간 결제 할인이 있나요?</h3>
                    <p className="text-sm text-slate-600">
                       네, 연간 결제 시 20% 할인 혜택을 제공합니다. 상단의 토글 스위치를 통해 연간 가격을 확인하실 수 있습니다.
                    </p>
                 </div>
                 <div className="bg-white p-6 rounded-xl border border-slate-200">
                    <h3 className="font-bold text-brand-black mb-2">Q. 콘텐츠 기획소(Planner)는 무엇인가요?</h3>
                    <p className="text-sm text-slate-600">
                       하나의 핵심 주제(Mother Topic)에서 여러 플랫폼(블로그, SNS 등)으로 확장되는 콘텐츠를 트리 구조로 시각화하여 관리하는 도구입니다. Pro 플랜 이상에서 전체 기능을 사용할 수 있습니다.
                    </p>
                 </div>
                 <div className="bg-white p-6 rounded-xl border border-slate-200">
                    <h3 className="font-bold text-brand-black mb-2">Q. Business 플랜의 API는 어떻게 사용하나요?</h3>
                    <p className="text-sm text-slate-600">
                       Business 플랜 구독 시 발급되는 API Key를 통해 자사 시스템이나 워크플로우 툴(Zapier 등)에 SEO-i의 생성 기능을 연동할 수 있습니다. 자세한 문서는 구독 후 제공됩니다.
                    </p>
                 </div>
                 <div className="bg-white p-6 rounded-xl border border-slate-200">
                    <h3 className="font-bold text-brand-black mb-2">Q. '디지털 트윈' 개수 제한이 무엇인가요?</h3>
                    <p className="text-sm text-slate-600">
                       '디지털 트윈'은 각각 다른 문체와 지식을 가진 AI 페르소나입니다. 예를 들어, '블로그용(친근함)'과 '링크드인용(전문적)'으로 나누어 운영하려면 2개의 프로필 슬롯이 필요하므로 Pro 플랜이 적합합니다.
                    </p>
                 </div>
              </div>
           </div>
        </section>
      </main>
    </div>
  );
};
