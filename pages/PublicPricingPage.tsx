
import React from 'react';
import { Link } from 'react-router-dom';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

export const PublicPricingPage: React.FC = () => {
  const { user } = useAuth();
  const { subscription, upgradeToPlan } = useSubscription(); 

  const currentTier = user ? subscription.tier : null;
  const isTrial = user && subscription.status === 'TRIAL';

  const renderButton = (tier: 'FREE' | 'PRO' | 'TEAM', label: string, onClick?: () => void, isPrimary: boolean = false) => {
    // Logged Out State
    if (!user) {
      if (tier === 'FREE') {
        // Free trial redirect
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
    // Active 상태이면서 해당 티어(혹은 상위 티어)인 경우에만 비활성화
    const isAlreadyPaidAndActive = subscription.status === 'ACTIVE' && (currentTier === tier || currentTier === 'ADMIN');
    
    // Trial 상태인 경우, 해당 티어(보통 PRO)여도 업그레이드 버튼 활성화 (정식 전환 유도)
    if (isAlreadyPaidAndActive) {
      return (
        <button 
          disabled
          className="block w-full py-3 rounded-lg bg-slate-100 text-slate-500 font-bold text-center cursor-not-allowed"
        >
          현재 이용 중
        </button>
      );
    }

    // 트라이얼 중인 사용자가 해당 티어를 보고 있을 때
    if (isTrial && tier === currentTier) {
       return (
        <button 
          onClick={onClick}
          className={`block w-full py-3 rounded-lg font-bold text-center transition-colors shadow-lg ${isPrimary ? 'bg-brand-black text-white hover:bg-slate-800' : 'border border-brand-black text-brand-black hover:bg-slate-50'}`}
        >
          정식 구독으로 전환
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
      
      <main>
        <section className="py-20 px-6 text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold text-brand-black mb-6">
            14일간 무료로 모든 기능을 경험하세요.
          </h1>
          <p className="text-slate-500 max-w-2xl mx-auto mb-16 text-lg">
            가입 즉시 Pro 기능이 14일간 제공됩니다. 체험 기간 종료 후 결제가 필요합니다.
          </p>

          <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8 text-left">
            {/* Pro Tier */}
            <div className="border-2 border-brand-black rounded-2xl p-8 relative shadow-2xl bg-white transform md:scale-105 z-10">
              <div className="absolute top-0 right-0 bg-brand-black text-white text-xs font-bold px-3 py-1 rounded-bl-lg rounded-tr-lg">MOST POPULAR</div>
              <h3 className="text-xl font-bold text-brand-black mb-2">Pro</h3>
              <div className="text-4xl font-extrabold text-brand-black mb-6">₩39,000 <span className="text-base font-normal text-slate-500">/ 월</span></div>
              <p className="text-sm text-slate-600 mb-8 h-10">개인 크리에이터와 프리랜서를 위한 최적의 플랜입니다.</p>
              
              {renderButton('PRO', '지금 시작하기', () => upgradeToPlan('PRO'), true)}

              <ul className="mt-8 space-y-3 text-sm text-slate-700">
                <li className="flex gap-2">✓ <b>14일 무료 체험</b> 포함</li>
                <li className="flex gap-2">✓ <b>월 50회</b> 콘텐츠 생성</li>
                <li className="flex gap-2">✓ 스타일 분석 무제한</li>
                <li className="flex gap-2">✓ <b>3개</b>의 디지털 트윈 프로필</li>
                <li className="flex gap-2 text-brand-sage font-semibold">✓ 초과 시 개인 API Key 연동 가능</li>
              </ul>
            </div>

            {/* Team Tier - Coming Soon Mode */}
            <div className="border border-slate-200 rounded-2xl p-8 hover:border-brand-sage transition-all bg-white relative opacity-80 hover:opacity-100">
              <div className="absolute top-0 right-0 bg-slate-100 text-slate-500 text-xs font-bold px-3 py-1 rounded-bl-lg rounded-tr-lg border-b border-l border-slate-200">COMING SOON</div>
              <h3 className="text-xl font-bold text-brand-black mb-2">Team</h3>
              <div className="text-4xl font-extrabold text-slate-300 mb-6 tracking-tight">출시 예정</div>
              <p className="text-sm text-slate-600 mb-8 h-10">여러 페르소나를 관리해야 하는 에이전시 및 팀.</p>
              
              <button 
                disabled
                className="block w-full py-3 rounded-lg bg-slate-100 text-slate-400 font-bold text-center cursor-not-allowed border border-slate-200"
              >
                준비 중 (Coming Soon)
              </button>

              <ul className="mt-8 space-y-3 text-sm text-slate-600 grayscale opacity-70 group-hover:grayscale-0 group-hover:opacity-100 transition-all">
                <li className="flex gap-2">✓ <b>14일 무료 체험</b> 포함</li>
                <li className="flex gap-2">✓ <b>무제한</b> 콘텐츠 생성</li>
                <li className="flex gap-2">✓ <b>무제한</b> 멀티 프로필</li>
                <li className="flex gap-2">✓ 우선 고객 지원</li>
                <li className="flex gap-2">✓ 팀원 초대 및 권한 관리</li>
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

             <div className="grid md:grid-cols-2 gap-8 items-stretch">
                {/* Comparison Left */}
                <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
                   <h3 className="font-bold text-brand-black mb-6 border-b border-slate-100 pb-4">전문 작가/마케터 고용 시</h3>
                   <ul className="space-y-5 text-sm text-slate-500">
                      <li className="flex justify-between items-center">
                         <span>월 비용</span>
                         <span className="font-bold text-slate-700 text-lg">최소 150만원 ~</span>
                      </li>
                      <li className="flex justify-between items-center">
                         <span>작업 시간</span>
                         <span className="font-bold text-slate-700">편당 2-3시간</span>
                      </li>
                      <li className="flex justify-between items-center">
                         <span>커뮤니케이션</span>
                         <span className="font-bold text-slate-700 text-right">매번 가이드/피드백<br/>필요</span>
                      </li>
                      <li className="flex justify-between items-center">
                         <span>톤앤매너</span>
                         <span className="font-bold text-slate-700">작가마다 다름</span>
                      </li>
                   </ul>
                </div>

                {/* Comparison Right (Highlighted) */}
                <div className="bg-brand-black text-white rounded-2xl p-8 shadow-xl relative overflow-hidden transform md:scale-[1.02]">
                   <div className="absolute top-0 right-0 w-48 h-48 bg-brand-sage rounded-full blur-[60px] opacity-20"></div>
                   <div className="absolute bottom-0 left-0 w-32 h-32 bg-brand-red rounded-full blur-[60px] opacity-10"></div>
                   
                   <h3 className="font-bold text-white mb-6 border-b border-white/20 pb-4 relative z-10 flex justify-between items-center">
                     SEO-i Pro 플랜
                     <span className="text-[10px] bg-brand-sage text-brand-black px-2 py-0.5 rounded font-bold">BEST CHOICE</span>
                   </h3>
                   <ul className="space-y-5 text-sm text-slate-300 relative z-10">
                      <li className="flex justify-between items-center">
                         <span>월 비용</span>
                         <span className="font-bold text-brand-sage text-2xl">39,000원</span>
                      </li>
                      <li className="flex justify-between items-center">
                         <span>작업 시간</span>
                         <span className="font-bold text-white">편당 5분</span>
                      </li>
                      <li className="flex justify-between items-center">
                         <span>커뮤니케이션</span>
                         <span className="font-bold text-white text-right">알아서 내 말투 복제<br/>(Style DNA)</span>
                      </li>
                      <li className="flex justify-between items-center">
                         <span>톤앤매너</span>
                         <span className="font-bold text-white">100% 일관성 유지</span>
                      </li>
                   </ul>
                </div>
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
                   <p className="font-bold text-base text-brand-black mb-2">Q. 팀 플랜은 무엇이 다른가요?</p>
                   <p className="text-sm text-slate-600 leading-relaxed">
                     팀 플랜은 사용량 제한이 없으며(무제한), 여러 개의 스타일 프로필(페르소나)을 생성하고 관리할 수 있습니다. 
                     에이전시나 다양한 채널을 운영하는 전문 크리에이터에게 적합합니다.
                   </p>
                </div>
             </div>
          </div>

        </section>
      </main>

      {/* Footer (Replicated from Landing Page for consistency) */}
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
