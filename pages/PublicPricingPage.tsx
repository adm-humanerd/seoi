

import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { PlanTier } from '../types.ts';

export const PublicPricingPage: React.FC = () => {
  const { user } = useAuth();
  const { subscription, upgradeToPlan } = useSubscription(); 

  const currentTier = user ? subscription.tier : null;

  const renderButton = (tier: PlanTier, label: string, onClick?: () => void, isPrimary: boolean = false) => {
    // Logged Out State
    if (!user) {
      if (tier === 'FREE') { // Should not happen here really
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
    const isActive = currentTier === tier;
    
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
        {label}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar />
      
      <main>
        <section className="py-20 px-6 text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold text-brand-black mb-6">
            모든 기능은 동일합니다.<br/>
            <span className="text-brand-sage">필요한 Digital Twin 개수</span>만 선택하세요.
          </h1>
          <p className="text-slate-500 max-w-2xl mx-auto mb-16 text-lg">
            복잡한 기능 비교는 필요 없습니다. 모든 플랜에서 SEO-i의 강력한 기능을 그대로 제공합니다.
          </p>

          <div className="max-w-6xl mx-auto grid lg:grid-cols-3 gap-8 text-left items-start">
            
            {/* 1. PERSONAL */}
            <div className="border border-slate-200 rounded-2xl p-8 bg-white relative hover:border-brand-black/20 transition-colors">
              <h3 className="text-xl font-bold text-brand-black mb-2">Personal</h3>
              <div className="text-4xl font-extrabold text-brand-black mb-6">₩19,900 <span className="text-base font-normal text-slate-500">/ 월</span></div>
              <p className="text-sm text-slate-600 mb-8 h-10">개인 브랜딩을 위한 가벼운 시작.</p>
              
              {renderButton('PERSONAL', '시작하기', () => upgradeToPlan('PERSONAL'), false)}

              <ul className="mt-8 space-y-3 text-sm text-slate-700">
                <li className="flex gap-2">✓ <b>14일 무료 체험</b> 포함</li>
                <li className="flex gap-2">✓ <b>1개</b>의 Digital Twin 생성</li>
                <li className="flex gap-2">✓ 모든 기본 기능 제공</li>
              </ul>
            </div>

            {/* 2. PRO (Highlighted) */}
            <div className="border-2 border-brand-black rounded-2xl p-8 relative shadow-2xl bg-white transform lg:scale-105 z-10">
              <div className="absolute top-0 right-0 bg-brand-black text-white text-xs font-bold px-3 py-1 rounded-bl-lg rounded-tr-lg">MOST POPULAR</div>
              <h3 className="text-xl font-bold text-brand-black mb-2">Pro</h3>
              <div className="text-4xl font-extrabold text-brand-black mb-6">₩39,900 <span className="text-base font-normal text-slate-500">/ 월</span></div>
              <p className="text-sm text-slate-600 mb-8 h-10">프로를 위한 3가지 스타일.</p>
              
              {renderButton('PRO', '지금 시작하기', () => upgradeToPlan('PRO'), true)}

              <ul className="mt-8 space-y-3 text-sm text-slate-700">
                <li className="flex gap-2 font-bold text-brand-sage">💡 Personal 대비 2배 가격에 3배 가치!</li>
                <li className="flex gap-2">✓ <b>3개</b>의 Digital Twin 생성</li>
                <li className="flex gap-2">✓ Personal의 모든 기능</li>
                <li className="flex gap-2">✓ 클라이언트별 맞춤 문체</li>
                <li className="flex gap-2">✓ 우선 지원 (24시간 이내 응답)</li>
              </ul>
            </div>

            {/* 3. BUSINESS */}
            <div className="border border-slate-200 rounded-2xl p-8 bg-white relative hover:border-brand-black/20 transition-colors">
              <h3 className="text-xl font-bold text-brand-black mb-2">Business</h3>
              <div className="text-4xl font-extrabold text-brand-black mb-6">₩99,000 <span className="text-base font-normal text-slate-500">/ 월</span></div>
              <p className="text-sm text-slate-600 mb-8 h-10">팀과 함께, API로 자동화까지.</p>
              
              {renderButton('BUSINESS', '업그레이드', () => upgradeToPlan('BUSINESS'), false)}

              <ul className="mt-8 space-y-3 text-sm text-slate-700">
                <li className="flex gap-2">✓ <b>10개</b>의 Digital Twin 생성</li>
                <li className="flex gap-2">✓ Pro의 모든 기능</li>
                <li className="flex gap-2">✓ <b>API 접근 권한</b> (개발자 친화)</li>
                <li className="flex gap-2">✓ 팀 협업 기능</li>
                <li className="flex gap-2">✓ 워크플로우 자동화</li>
              </ul>
            </div>

          </div>

          {/* Persuasion / ROI Section */}
          <div className="max-w-4xl mx-auto mt-24 text-left">
             <div className="text-center mb-12">
               <h2 className="text-2xl md:text-3xl font-extrabold text-brand-black mb-4">
                 비서 한 명을 고용하는 비용의 1/50
               </h2>
               <p className="text-slate-500">
                 하지만 효율은 50배 이상입니다. <br className="md:hidden"/>
                 단순한 비용 지출이 아닌, 가장 확실한 투자입니다.
               </p>
             </div>

             {/* Value Props Icons */}
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-12">
                <div className="bg-slate-50 p-5 rounded-xl text-center border border-slate-100">
                   <div className="text-3xl mb-3">☕️</div>
                   <h4 className="font-bold text-brand-black mb-1">커피 7잔 값</h4>
                   <p className="text-xs text-slate-500">한 달 내내 나만의 에디터를 고용하세요.</p>
                </div>
                <div className="bg-slate-50 p-5 rounded-xl text-center border border-slate-100">
                   <div className="text-3xl mb-3">🚀</div>
                   <h4 className="font-bold text-brand-black mb-1">압도적 생산성</h4>
                   <p className="text-xs text-slate-500">블로그, 인스타, 링크드인을 동시에 운영하세요.</p>
                </div>
                <div className="bg-slate-50 p-5 rounded-xl text-center border border-slate-100">
                   <div className="text-3xl mb-3">✨</div>
                   <h4 className="font-bold text-brand-black mb-1">퀄리티 보장</h4>
                   <p className="text-xs text-slate-500">피곤해도, 아파도 글 퀄리티는 떨어지지 않습니다.</p>
                </div>
             </div>
          </div>
          
          <div className="mt-20 bg-white border-t border-slate-100 pt-16">
             <h3 className="font-bold text-brand-black mb-8 text-2xl text-center">자주 묻는 질문</h3>
             <div className="max-w-2xl mx-auto text-left space-y-6">
                <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
                   <p className="font-bold text-base text-brand-black mb-2">Q. 무료 체험 기간이 끝나면 어떻게 되나요?</p>
                   <p className="text-sm text-slate-600 leading-relaxed">
                     콘텐츠 생성 기능이 제한됩니다. 계속 사용하시려면 유료 플랜으로 업그레이드해야 합니다. 
                     단, 체험 종료 후 <strong>7일(유예 기간)</strong>이 지나면 보안을 위해 저장된 프로필과 학습 데이터가 
                     <strong>영구 삭제</strong>되니 유의해 주세요.
                   </p>
                </div>
                <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
                   <p className="font-bold text-base text-brand-black mb-2">Q. 언제든지 취소할 수 있나요?</p>
                   <p className="text-sm text-slate-600 leading-relaxed">
                     네, 언제든지 구독을 취소할 수 있으며 추가 비용은 발생하지 않습니다. 
                     취소하더라도 남은 결제 주기 동안은 서비스를 계속 이용하실 수 있습니다.
                   </p>
                </div>
                 <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
                   <p className="font-bold text-base text-brand-black mb-2">Q. Business 플랜은 무엇이 다른가요?</p>
                   <p className="text-sm text-slate-600 leading-relaxed">
                     Business 플랜은 10개의 Digital Twin을 생성할 수 있으며, API 접근 권한이 제공되어 워크플로우 자동화가 가능합니다. 
                     에이전시나 다양한 채널을 운영하는 전문 크리에이터 팀에게 적합합니다.
                   </p>
                </div>
             </div>
          </div>

        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-50 border-t border-slate-200 pt-16 pb-12 px-6">
         <div className="max-w-7xl mx-auto">
            <div className="grid md:grid-cols-4 gap-12 mb-12">
               <div className="col-span-1 md:col-span-2">
                  <div className="flex items-center gap-2 mb-4">
                     <span className="text-2xl font-extrabold text-brand-black tracking-tight">SEO-i</span>
                  </div>
                  <p className="text-slate-500 text-sm leading-relaxed max-w-sm mb-6">
                     당신의 문체(Style DNA)를 학습하여 가장 '나'다운 글을 쓰는 AI 파트너.<br/>
                     글쓰기의 본질에만 집중하세요.
                  </p>
               </div>
               
               <div>
                  <h4 className="font-bold text-brand-black mb-4">Product</h4>
                  <ul className="space-y-2 text-sm text-slate-600">
                     <li><Link to="/features" className="hover:text-brand-sage transition-colors">기능 소개</Link></li>
                     <li><Link to="/pricing" className="hover:text-brand-sage transition-colors">요금제</Link></li>
                     <li><Link to="/blog" className="hover:text-brand-sage transition-colors">블로그</Link></li>
                     <li><Link to="/login" className="hover:text-brand-sage transition-colors">로그인 / 가입</Link></li>
                  </ul>
               </div>

               <div>
                  <h4 className="font-bold text-brand-black mb-4">Legal & Policy</h4>
                  <ul className="space-y-2 text-sm text-slate-600">
                     <li><Link to="/terms" className="hover:text-brand-sage transition-colors">이용약관</Link></li>
                     <li><Link to="/privacy" className="hover:text-brand-sage transition-colors">개인정보처리방침</Link></li>
                  </ul>
               </div>
            </div>
            
            <div className="border-t border-slate-200 pt-8 text-xs text-slate-400">
               <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                  <div className="space-y-1">
                     <p><strong className="font-bold text-slate-500">휴머너드</strong> | 대표: 박세웅 | 사업자등록번호: 786-19-01842</p>
                     <p>주소: 서울특별시 강남구 삼성로85길 28 우전빌딩 지하 1층</p>
                     <p>통신판매업신고: 2022-서울강남-05346 | 이메일: seo@humanerd.kr</p>
                  </div>
                  <p>&copy; {new Date().getFullYear()} Humanerd. All rights reserved.</p>
               </div>
            </div>
         </div>
      </footer>
    </div>
  );
};