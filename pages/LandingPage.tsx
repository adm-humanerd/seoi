
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { HeroWorkspace, DnaAnalysisCard, OsmuTransformer, PlannerMockup } from '../components/LandingMockups.tsx';

// 비교 시연을 위한 시나리오 데이터
const COMPARISON_SCENARIOS = [
  {
    role: "Founder & Leader",
    topic: "우리 팀의 치열한 문화(Hard Work)에 대한 생각",
    generic: {
      label: "일반 AI (Base Model)",
      text: "우리 회사는 성장을 최우선 가치로 둡니다. 때로는 업무 강도가 높을 수 있지만, 이는 개인과 회사의 동반 성장을 위한 과정입니다. 열정적인 인재들과 함께 최고의 성과를 만들어가고 있습니다.",
      tag: "단조로운 패턴"
    },
    seoi: {
      label: "SEO-i (내 문체)",
      style: "강한 어조 / 변화 무쌍함",
      text: "\"새벽 2시에 퇴근하는데 웃음이 나더라고요.\"\n\n솔직히 말할게요. 우리 회사, '워라밸' 찾으시는 분이랑은 안 맞습니다. (진지함)\n어제도 팀원들이랑 밤새우면서 피자 뜯었는데, 몸은 힘든데 눈은 반짝거리는 거 있죠. 미친 사람들 같죠? 네, 우린 성취에 미친 사람들만 모였거든요.",
      tags: ["#맥락_반영", "#문장_변주", "#인간미"]
    }
  },
  {
    role: "Marketer",
    topic: "신제품 런칭이 늦어진 이유 (사과문)",
    generic: {
      label: "일반 AI (Base Model)",
      text: "고객 여러분, 신제품 출시가 예상보다 지연되어 죄송합니다. 내부 품질 검수 과정에서 보완할 점이 발견되어 부득이하게 일정을 연기하게 되었습니다. 더 완벽한 제품으로 찾아뵙겠습니다.",
      tag: "예측 가능한 답변"
    },
    seoi: {
      label: "SEO-i (내 문체)",
      style: "감성적 논리 / 서사적 훅",
      text: "\"이대로 팔면 저 잠 못 잡니다.\"\n\n팀장님이 그냥 출시하자고 했는데, 제가 막았습니다. 죄송합니다...😭\n단추 마감이 0.1mm 어긋난 게 계속 눈에 밟히더라고요. 욕먹을 각오 하고 2주만 더 씁니다. 대신, 받아보시면 '아 이래서 늦었구나' 하실 거예요. 진짜로요.",
      tags: ["#독자_고려", "#감정적_무게", "#디테일"]
    }
  }
];

export const LandingPage: React.FC = () => {
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [typedTopic, setTypedTopic] = useState("");
  const [isTyping, setIsTyping] = useState(true);
  const [showResult, setShowResult] = useState(false);

  // Typing Effect Logic
  useEffect(() => {
    const currentScenario = COMPARISON_SCENARIOS[scenarioIndex];
    const fullTopic = `"${currentScenario.topic}"`;
    let typingTimeout: any;

    if (isTyping) {
      if (typedTopic.length < fullTopic.length) {
        // Typing...
        typingTimeout = setTimeout(() => {
          setTypedTopic(fullTopic.slice(0, typedTopic.length + 1));
        }, 50); // Typing speed
      } else {
        // Typing finished, show result after a brief pause
        typingTimeout = setTimeout(() => {
          setIsTyping(false);
          setShowResult(true);
        }, 600);
      }
    } else {
      // Result is shown. Wait, then reset for next scenario
      if (showResult) {
        typingTimeout = setTimeout(() => {
          setShowResult(false);
          setTypedTopic("");
          setScenarioIndex((prev) => (prev + 1) % COMPARISON_SCENARIOS.length);
          setIsTyping(true);
        }, 6000); // How long to show the result
      }
    }

    return () => clearTimeout(typingTimeout);
  }, [typedTopic, isTyping, showResult, scenarioIndex]);

  const currentScenario = COMPARISON_SCENARIOS[scenarioIndex];

  return (
    <div className="min-h-screen bg-white font-sans text-brand-black selection:bg-brand-sage/30">
      <Helmet>
        <title>SEO-i | 내 문체를 복제하는 AI 콘텐츠 스튜디오</title>
        <meta name="description" content="단순한 생성을 넘어, 당신의 고유한 문체와 경험을 학습하여 '진짜 나'처럼 글을 쓰는 AI 파트너 SEO-i를 만나보세요." />
        <meta property="og:title" content="SEO-i | 내 문체를 복제하는 AI 콘텐츠 스튜디오" />
        <meta property="og:description" content="AI의 한계인 '평균 회귀'를 넘어, 당신만의 불완전함과 매력을 완벽하게 복제합니다." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://seo-i.app/" />
        <meta property="og:image" content="https://i.postimg.cc/9QdbJckX/baegyeongjegeo-seoi-logo.png" />
      </Helmet>

      <PublicNavbar />
      
      <main>
        {/* 1. Hero Section: The Hook */}
        <section className="relative pt-32 pb-20 md:pt-40 md:pb-32 px-6 flex flex-col justify-center bg-brand-light/50">
          
          <div className="max-w-7xl mx-auto text-center relative z-10 w-full">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-slate-600 font-bold text-[10px] mb-8 border border-slate-200 animate-[fadeIn_0.5s_ease-out] tracking-wide uppercase">
              <span className="w-2 h-2 rounded-full bg-brand-sage animate-pulse"></span>
              Human Touch Engine™ v2.0
            </div>
            
            {/* Fluid H1 & Keep-All */}
            <h1 className="fluid-h1 font-extrabold text-brand-black tracking-tight mb-8 animate-[slideIn_0.5s_ease-out] text-balance keep-all break-keep">
              "누가 봐도 챗GPT네..."<br/>
              <span className="text-brand-sage inline-block relative px-1">
                티 나는 글,
                <svg className="absolute w-full h-3 -bottom-1 left-0 text-brand-sage/20" viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M0 5 Q 50 10 100 5" stroke="currentColor" strokeWidth="8" fill="none" /></svg>
              </span>
              이제 그만 쓰세요.
            </h1>
            
            {/* Fluid P & Keep-All */}
            <p className="fluid-lead text-slate-700 max-w-2xl mx-auto mb-12 text-balance keep-all break-keep animate-[slideIn_0.6s_ease-out] delay-100 px-4">
              SEO-i는 내 말투와 습관,<br className="hidden md:block"/>
              <strong>인간적인 매력까지 그대로 배워서 써드려요.</strong>
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-20 animate-[slideIn_0.7s_ease-out] delay-200 relative z-20 px-4">
              <Link 
                to="/login"
                className="w-full sm:w-auto px-10 py-5 bg-brand-black text-white text-lg font-bold rounded-full hover:bg-slate-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 flex items-center justify-center gap-2 group keep-all whitespace-nowrap"
              >
                내 문체로 글쓰기 시작
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="group-hover:translate-x-1 transition-transform"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              </Link>
            </div>

            {/* [NEW] Workspace Mockup Visual */}
            <div className="animate-[slideUp_0.8s_ease-out] delay-300 mt-8 px-2 md:px-0">
               <HeroWorkspace />
            </div>
          </div>
          
          {/* Trust Banner */}
          <div className="border-t border-slate-200 pt-10 text-center animate-[fadeIn_1s_ease-out] delay-500 mt-20">
             <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">함께 성장하는 파트너</p>
             <div className="flex flex-wrap justify-center gap-x-8 gap-y-4 md:gap-16 opacity-50 grayscale hover:grayscale-0 transition-all duration-500 px-6">
                <span className="text-base md:text-lg font-serif font-bold text-slate-600 whitespace-nowrap">브런치 작가</span>
                <span className="text-base md:text-lg font-serif font-bold text-slate-600 whitespace-nowrap">링크드인 인플루언서</span>
                <span className="text-base md:text-lg font-serif font-bold text-slate-600 whitespace-nowrap">스타트업 창업가</span>
                <span className="text-base md:text-lg font-serif font-bold text-slate-600 whitespace-nowrap">뉴스레터 에디터</span>
             </div>
          </div>
        </section>

        {/* 2. The Gap: Why AI feels boring (Cognitive Science) */}
        <section className="py-24 md:py-32 bg-white border-y border-slate-100 overflow-hidden">
           <div className="max-w-7xl mx-auto px-6">
              <div className="flex flex-col md:flex-row gap-12 md:gap-16 items-center">
                 <div className="flex-1 text-center md:text-left">
                    <div className="inline-block px-3 py-1 bg-red-50 text-red-500 rounded-full text-xs font-bold mb-6 border border-red-100">
                       AI의 한계
                    </div>
                    {/* Fluid H2 */}
                    <h2 className="fluid-h2 font-extrabold mb-8 text-brand-black text-balance keep-all break-keep">
                       AI가 쓴 글,<br/>
                       <span className="text-slate-400 decoration-slate-300 underline underline-offset-8">읽다가 조신 적 있나요?</span>
                    </h2>
                    {/* Fluid P */}
                    <div className="space-y-6">
                        <p className="fluid-p text-slate-600 keep-all break-keep">
                           사람은 <strong>'다음 내용이 궁금할 때'</strong> 글을 계속 읽습니다.
                           하지만 AI는 늘 <strong>깔끔하게 정돈된 말</strong>만 골라서 하죠.
                        </p>
                        <p className="fluid-p text-slate-600 keep-all break-keep">
                           그래서 우리는 일부러 <strong>'빈틈'</strong>을 만들었어요.
                        </p>
                    </div>
                 </div>
                 
                 {/* Visual: Dopamine Curve Graph */}
                 <div className="flex-1 relative w-full max-w-lg mx-auto">
                    <div className="aspect-[4/3] bg-[#1A1D21] rounded-3xl border border-white/10 shadow-2xl p-6 md:p-8 relative overflow-hidden flex flex-col justify-end group">
                       
                       {/* Grid Background */}
                       <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:20px_20px]"></div>
                       
                       {/* Labels */}
                       <div className="absolute top-6 left-6 z-20">
                          <span className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-widest">흥미도 (Dopamine)</span>
                       </div>

                       {/* Legend */}
                       <div className="absolute top-6 right-6 z-20 flex flex-col gap-2 items-end">
                          <div className="flex items-center gap-2">
                             <span className="text-[9px] md:text-[10px] text-slate-400 font-bold uppercase whitespace-nowrap">설명문 같은 글</span>
                             <span className="w-6 md:w-8 h-0.5 bg-slate-600"></span>
                          </div>
                          <div className="flex items-center gap-2">
                             <span className="text-[9px] md:text-[10px] text-brand-sage font-bold uppercase whitespace-nowrap">이야기 같은 글</span>
                             <span className="w-6 md:w-8 h-0.5 bg-brand-sage"></span>
                          </div>
                       </div>

                       {/* Graph Container */}
                       <div className="relative w-full h-40 md:h-48 z-10 flex items-end">
                          
                          {/* Generic AI Line */}
                          <svg className="absolute bottom-0 left-0 w-full h-full overflow-visible" preserveAspectRatio="none">
                             <path 
                                d="M0,40 C50,45 100,35 150,40 C200,45 250,38 300,42 C350,40 400,43 450,40"
                                fill="none"
                                stroke="#4B5563"
                                strokeWidth="2"
                                strokeDasharray="4,4"
                                className="opacity-50"
                             />
                          </svg>

                          {/* SEO-i Line */}
                          <svg className="absolute bottom-0 left-0 w-full h-full overflow-visible" preserveAspectRatio="none">
                             <defs>
                                <linearGradient id="gradientLine" x1="0%" y1="0%" x2="100%" y2="0%">
                                   <stop offset="0%" stopColor="#97A07C" stopOpacity="0.2" />
                                   <stop offset="50%" stopColor="#97A07C" stopOpacity="1" />
                                   <stop offset="100%" stopColor="#97A07C" stopOpacity="0.2" />
                                </linearGradient>
                             </defs>
                             <path 
                                d="M0,40 C30,40 50,100 80,120 C110,60 140,20 160,140 C190,50 220,100 250,130 C280,40 320,150 350,80 C380,40 420,40 450,40"
                                fill="none"
                                stroke="url(#gradientLine)"
                                strokeWidth="3"
                                strokeLinecap="round"
                                className="drop-shadow-sm"
                             />
                          </svg>

                          {/* Highlights */}
                          <div className="absolute left-[35%] bottom-[80%] w-2 h-2 md:w-3 md:h-3 bg-white rounded-full shadow-[0_0_15px_white]"></div>
                          <div className="absolute left-[70%] bottom-[60%] w-1.5 h-1.5 md:w-2 md:h-2 bg-brand-sage rounded-full shadow-[0_0_10px_#97A07C]"></div>
                       </div>
                       
                       <div className="mt-4 text-center">
                          <p className="text-[10px] md:text-xs text-brand-sage font-bold uppercase tracking-widest">변칙이 있어야 재밌습니다</p>
                       </div>
                    </div>
                 </div>
              </div>
           </div>
        </section>

        {/* 3. The Solution: Live Demo (Expanded) */}
        <section className="py-24 md:py-32 bg-slate-50">
           <div className="max-w-7xl mx-auto px-6 text-center mb-16 md:mb-20">
              <h2 className="fluid-h2 font-extrabold text-brand-black mb-6 text-balance keep-all break-keep">
                 "어? 이거 완전 <span className="text-brand-sage whitespace-nowrap">내 말투인데?</span>"
              </h2>
              <p className="fluid-p text-slate-500 max-w-2xl mx-auto keep-all break-keep leading-relaxed">
                 "솔직히 말해서", "결국 중요한 건..." 평소 자주 쓰는 표현과 문장 길이까지.<br className="hidden md:block"/>
                 가장 '나'답게 쓰는 AI를 써보세요.
              </p>
           </div>

           {/* Input Simulation */}
           <div className="max-w-3xl mx-auto mb-12 md:mb-16 px-4">
              <div className="inline-flex items-center gap-2 bg-white px-4 py-3 md:px-8 md:py-4 rounded-2xl border border-slate-200 shadow-sm w-full">
                 <span className="text-xs md:text-sm font-bold text-slate-400 uppercase shrink-0 font-mono">주제 &gt;</span>
                 <span className="text-lg md:text-2xl font-bold text-brand-black flex-1 text-left truncate font-mono">
                   {typedTopic}
                   <span className="animate-[pulse_1s_infinite] ml-0.5 text-brand-sage font-black inline-block align-middle pb-1">|</span>
                 </span>
              </div>
           </div>

           {/* Comparison Cards */}
           <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-8 md:gap-10 relative">
              {/* Left: Generic */}
              <div 
                className={`bg-white p-6 md:p-10 rounded-[2rem] border border-slate-200 transition-all duration-700 ${showResult ? 'opacity-100 translate-y-0' : 'opacity-50 translate-y-4'}`}
              >
                 <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8">
                    <div className="w-10 h-10 md:w-14 md:h-14 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center text-2xl md:text-3xl grayscale opacity-50">🤖</div>
                    <div className="text-left">
                       <div className="font-bold text-slate-700 text-base md:text-lg">{currentScenario.generic.label}</div>
                       <div className="text-[10px] md:text-xs text-slate-400 font-mono uppercase tracking-wider">{currentScenario.generic.tag}</div>
                    </div>
                 </div>
                 <div className="space-y-4">
                    <div className="bg-slate-50 p-6 md:p-8 rounded-2xl text-sm md:text-base leading-relaxed text-slate-600 min-h-[220px] shadow-inner keep-all break-keep">
                      {showResult ? (
                         currentScenario.generic.text
                      ) : (
                         <div className="flex items-center gap-2 text-slate-300 h-full justify-center">
                           <span className="w-2 h-2 bg-current rounded-full animate-bounce"></span>
                           <span className="w-2 h-2 bg-current rounded-full animate-bounce delay-100"></span>
                           <span className="w-2 h-2 bg-current rounded-full animate-bounce delay-200"></span>
                         </div>
                      )}
                    </div>
                 </div>
              </div>

              {/* Right: SEO-i */}
              <div 
                 className={`bg-brand-black p-6 md:p-10 rounded-[2rem] border-2 border-brand-black shadow-xl relative overflow-hidden transition-all duration-700 delay-100 transform ${showResult ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-95'}`}
              >
                 <div className="absolute top-0 right-0 bg-brand-sage text-brand-black text-[10px] md:text-xs font-bold px-4 md:px-5 py-1.5 md:py-2 rounded-bl-2xl uppercase tracking-wide z-10">
                    Human Touch™
                 </div>
                 
                 <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8 relative z-10">
                    <div className="w-10 h-10 md:w-14 md:h-14 bg-brand-sage text-brand-black rounded-full flex items-center justify-center font-bold border-4 border-white/10 text-sm md:text-lg">Me</div>
                    <div className="text-left">
                       <div className="font-bold text-white text-base md:text-lg"><span className="whitespace-nowrap">SEO-i</span> 페르소나</div>
                       <div className="text-[10px] md:text-xs text-brand-sage font-bold flex items-center gap-1 font-mono uppercase tracking-wider">
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                          {currentScenario.seoi.style}
                       </div>
                    </div>
                 </div>
                 <div className="space-y-4 relative z-10">
                    <div className="bg-white/10 p-6 md:p-8 rounded-2xl text-base md:text-lg leading-relaxed text-white font-medium border border-white/10 min-h-[220px] whitespace-pre-wrap relative backdrop-blur-sm keep-all break-keep">
                       {showResult ? (
                          <>
                             <div className="absolute -left-3 top-8 w-1.5 h-8 bg-brand-sage rounded-r"></div>
                             {currentScenario.seoi.text}
                          </>
                       ) : (
                          <div className="flex items-center gap-2 text-brand-sage h-full justify-center">
                             <span className="w-2 h-2 bg-current rounded-full animate-bounce"></span>
                             <span className="w-2 h-2 bg-current rounded-full animate-bounce delay-100"></span>
                             <span className="w-2 h-2 bg-current rounded-full animate-bounce delay-200"></span>
                          </div>
                       )}
                    </div>
                 </div>
                 {showResult && (
                   <div className="mt-6 md:mt-8 flex gap-2 animate-[fadeIn_0.5s_ease-out] flex-wrap relative z-10">
                      {currentScenario.seoi.tags.map((tag, i) => (
                        <span key={i} className="text-[9px] md:text-[10px] font-bold bg-white/20 border border-white/10 px-2 md:px-3 py-1 md:py-1.5 rounded-full text-white shadow-sm font-mono backdrop-blur-md">
                           {tag}
                        </span>
                      ))}
                   </div>
                 )}
              </div>
           </div>
        </section>

        {/* Feature 1: Style Analysis (Redesigned for Landing - Focus on Benefit) */}
        <section className="py-24 md:py-32 bg-white">
          <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-16 md:gap-20 items-center">
            <div className="order-2 md:order-1 flex justify-center">
               <DnaAnalysisCard />
            </div>
            
            <div className="order-1 md:order-2 text-center md:text-left">
              <div className="inline-block px-4 py-1.5 bg-brand-sage/10 text-brand-sage rounded-full text-xs font-bold mb-6 font-mono border border-brand-sage/20">나만의 글쓰기</div>
              <h2 className="fluid-h2 font-extrabold text-brand-black mb-6 leading-tight text-balance keep-all break-keep">
                내 문체 그대로,<br/>
                복붙해도 티 나지 않게
              </h2>
              <p className="fluid-p text-slate-600 leading-relaxed mb-8 keep-all break-keep">
                AI가 쓴 글을 다듬느라 더 오래 걸리셨나요?<br/>
                SEO-i는 내 말투, 자주 쓰는 단어, 문장 길이까지 완벽하게 복제합니다.
                <strong className="text-brand-black">수정 없이 바로 발행하세요.</strong>
              </p>
              <ul className="space-y-6 text-left inline-block md:block">
                <li className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-brand-sage rounded-full flex items-center justify-center text-white text-sm mt-1 shadow-md shrink-0">✓</div>
                  <div>
                    <strong className="block text-lg md:text-xl text-slate-800 mb-1">문체 복제 (Digital Twin)</strong>
                    <span className="text-sm md:text-base text-slate-600 keep-all">내 글을 몇 개만 입력하면, AI가 나의 어조와 습관을 학습합니다.</span>
                  </div>
                </li>
                <li className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-brand-sage rounded-full flex items-center justify-center text-white text-sm mt-1 shadow-md shrink-0">✓</div>
                  <div>
                    <strong className="block text-lg md:text-xl text-slate-800 mb-1">어색함 제로</strong>
                    <span className="text-sm md:text-base text-slate-600 keep-all">기계적인 번역투 대신, 자연스러운 한국어 표현을 사용합니다.</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Feature 2: Contextual Anchoring (Marketing Ver) */}
        <section className="py-24 md:py-32 bg-slate-50 border-y border-slate-100">
           <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-16 md:gap-20 items-center">
              <div className="text-center md:text-left">
                 <div className="inline-block px-4 py-1.5 bg-blue-100 text-blue-700 rounded-full text-xs font-bold mb-6 font-mono border border-blue-200">경험 연결</div>
                 <h2 className="fluid-h2 font-extrabold mb-8 leading-tight text-balance keep-all break-keep">
                    "어제 겪은 일"로 시작하는<br/>
                    <span className="text-blue-500">진짜 이야기</span>
                 </h2>
                 <p className="fluid-p text-slate-600 mb-8 keep-all break-keep">
                    "운동은 건강에 좋습니다" 같은 지루한 서론은 이제 그만.<br/>
                    <strong>"어제 헬스장에서 3분 만에 도망친 썰"</strong> 처럼
                    <strong>내가 겪은 구체적인 에피소드</strong>로 글을 시작하게 만듭니다.
                 </p>
                 <p className="text-sm text-slate-500 font-medium">
                    * 에디터에 '경험(Episode)'만 적어주세요. 나머지는 AI가 알아서 연결합니다.
                 </p>
              </div>
              
              <div className="relative">
                 {/* Visual Representation */}
                 <div className="bg-white p-6 rounded-2xl shadow-xl border border-slate-200 relative z-10 transform rotate-1 hover:rotate-0 transition-transform duration-500">
                    <div className="absolute -top-3 -right-3 bg-blue-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">Before & After</div>
                    <div className="space-y-4">
                       <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 opacity-60">
                          <p className="text-xs text-slate-400 font-bold mb-1">[일반적인 글쓰기]</p>
                          <p className="text-sm text-slate-500">지속적인 성장을 위해서는 꾸준한 노력이 필요합니다. 많은 사람들이 작심삼일로 끝나는 이유는...</p>
                       </div>
                       <div className="flex justify-center text-2xl">⬇</div>
                       <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                          <p className="text-xs text-blue-500 font-bold mb-1">[SEO-i 경험 연결]</p>
                          <p className="text-sm text-slate-700 font-medium">"저 어제 헬스장 끊어놓고 3분 만에 도망쳤습니다..." <br/>다들 갓생 산다고 난리인데, 솔직히 작심삼일도 힘들더라고요.</p>
                       </div>
                    </div>
                 </div>
                 {/* Decor */}
                 <div className="absolute top-10 -right-10 w-32 h-32 bg-blue-500 rounded-full opacity-10 blur-2xl"></div>
              </div>
           </div>
        </section>

        {/* Feature 3: Multi-Format Transformation */}
        <section className="py-24 md:py-32 bg-brand-black text-white">
          <div className="max-w-7xl mx-auto px-6">
            <div className="text-center mb-16 md:mb-20">
               <div className="inline-block px-4 py-1.5 bg-white/10 text-slate-300 rounded-full text-xs font-bold mb-6 font-mono border border-white/20">OSMU 스튜디오</div>
               <h2 className="fluid-h2 font-extrabold mb-6">
                 글 하나로<br/>인스타, 링크드인까지
               </h2>
               <p className="text-slate-300 fluid-p max-w-2xl mx-auto leading-relaxed keep-all break-keep">
                 블로그에 쓴 글, 인스타에 또 쓰기 귀찮으셨죠?<br/>
                 버튼 한 번만 누르면, <strong className="text-white">인스타 감성, 링크드인 전문성</strong>에 맞춰<br/>
                 AI가 알아서 싹- 바꿔드려요.
               </p>
            </div>
            
            <div className="mt-8 md:mt-16">
               <OsmuTransformer />
            </div>
          </div>
        </section>

        {/* Feature 4: Strategic Planning */}
        <section className="py-24 md:py-32 bg-slate-50 border-t border-slate-100">
           <div className="max-w-7xl mx-auto px-6">
              <div className="text-center mb-12">
                 <div className="inline-block px-4 py-1.5 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold mb-6 font-mono border border-emerald-200">콘텐츠 기획소</div>
                 <h2 className="fluid-h2 font-extrabold text-brand-black mb-6">
                    나무를 보지 말고<br/>숲을 기획하세요
                 </h2>
                 <p className="fluid-p text-slate-600 max-w-2xl mx-auto leading-relaxed keep-all">
                    단발성 글쓰기는 휘발됩니다.<br/>
                    핵심 주제(Mother)에서 파생되는 다양한 콘텐츠(Baby)를<br/>
                    <strong>트리 구조</strong>로 한눈에 기획하고 관리하세요.
                 </p>
              </div>
              <div className="mt-10">
                 <PlannerMockup />
              </div>
           </div>
        </section>

        {/* Workflow Integration */}
        <section className="py-24 md:py-32 bg-white border-b border-slate-100">
           <div className="max-w-5xl mx-auto px-6">
              <h2 className="fluid-h2 font-extrabold text-brand-black mb-16 text-center text-balance keep-all break-keep">
                 쓰는 방식이 완전히 달라집니다
              </h2>
              
              <div className="relative">
                 {/* Connecting Line (Desktop) */}
                 <div className="absolute top-1/2 left-0 w-full h-1 bg-gradient-to-r from-slate-100 via-brand-sage/30 to-slate-100 -z-10 hidden md:block rounded-full"></div>

                 <div className="grid md:grid-cols-3 gap-12 md:gap-8">
                    
                    {/* Step 1 */}
                    <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg text-center relative hover:-translate-y-2 transition-transform duration-300 group">
                       <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-inner group-hover:scale-110 transition-transform">
                          📥
                       </div>
                       <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 py-1 border border-slate-200 rounded-full text-xs font-bold text-slate-400">Step 01</div>
                       <h3 className="text-xl font-bold text-brand-black mb-3">자료 수집</h3>
                       <p className="text-sm text-slate-600 leading-relaxed keep-all break-keep">
                          평소에 쓰는 글, 보고서, 메모를 '지식 베이스'에 던져두세요. PDF, Word, URL 무엇이든 상관없습니다.
                       </p>
                    </div>

                    {/* Step 2 */}
                    <div className="bg-white p-8 rounded-3xl border border-brand-sage/30 shadow-xl text-center relative hover:-translate-y-2 transition-transform duration-300 group ring-4 ring-brand-sage/5">
                       <div className="w-16 h-16 bg-brand-sage text-white rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-lg group-hover:rotate-12 transition-transform">
                          🧠
                       </div>
                       <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-sage text-white px-3 py-1 rounded-full text-xs font-bold shadow-md">Step 02</div>
                       <h3 className="text-xl font-bold text-brand-black mb-3">스타일 분석</h3>
                       <p className="text-sm text-slate-600 leading-relaxed keep-all break-keep">
                          단 한번의 클릭으로 당신의 문체, 습관, 지식을 분석하여 '디지털 트윈' 프로필을 생성합니다.
                       </p>
                    </div>

                    {/* Step 3 */}
                    <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg text-center relative hover:-translate-y-2 transition-transform duration-300 group">
                       <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-inner group-hover:scale-110 transition-transform">
                          ✍️
                       </div>
                       <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 py-1 border border-slate-200 rounded-full text-xs font-bold text-slate-400">Step 03</div>
                       <h3 className="text-xl font-bold text-brand-black mb-3">자동 생성</h3>
                       <p className="text-sm text-slate-600 leading-relaxed keep-all break-keep">
                          주제만 입력하면 초안이 완성됩니다. 에디터에서 다듬고, 인스타/링크드인으로 즉시 변환하세요.
                       </p>
                    </div>

                 </div>
              </div>
           </div>
        </section>

        {/* Security & Privacy */}
        <section className="py-24 bg-slate-50">
           <div className="max-w-4xl mx-auto px-6 text-center">
              <h2 className="text-2xl md:text-3xl font-extrabold text-brand-black mb-10">데이터 보안 및 프라이버시</h2>
              <div className="grid md:grid-cols-3 gap-8">
                 <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="text-3xl mb-4">🔒</div>
                    <h3 className="font-bold text-lg mb-2">학습 데이터 사용 금지</h3>
                    <p className="text-sm text-slate-500 keep-all break-keep">입력하신 모든 데이터는 AI 모델 학습에 절대 사용되지 않습니다. (API Privacy Policy 준수)</p>
                 </div>
                 <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="text-3xl mb-4">🔑</div>
                    <h3 className="font-bold text-lg mb-2">로컬 키 저장</h3>
                    <p className="text-sm text-slate-500 keep-all break-keep">API Key는 브라우저 로컬 스토리지에 암호화되어 저장되며 서버로 전송되지 않습니다.</p>
                 </div>
                 <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="text-3xl mb-4">🗑️</div>
                    <h3 className="font-bold text-lg mb-2">자동 삭제 정책</h3>
                    <p className="text-sm text-slate-500 keep-all break-keep">구독 만료 후 일정 기간(7일 유예)이 지나면 모든 사용자 데이터는 영구 삭제됩니다.</p>
                 </div>
              </div>
           </div>
        </section>

        {/* CTA Section */}
        <section className="py-32 text-center px-6 bg-white border-t border-slate-200">
          <h2 className="fluid-h2 font-extrabold text-brand-black mb-8 leading-tight text-balance keep-all break-keep">
            지루한 글쓰기는 끝내고,<br/>
            <span className="text-brand-sage">사랑스러운 빈틈을 더해보세요.</span>
          </h2>
          <p className="text-slate-600 mb-12 fluid-p text-balance keep-all break-keep">
            14일간 무료로 Pro 기능을 체험하고, 당신의 데이터가 어떻게 글이 되는지 확인하세요.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
             <Link 
               to="/login"
               className="w-full sm:w-auto px-10 py-5 bg-brand-black text-white text-lg font-bold rounded-full hover:bg-slate-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 whitespace-nowrap"
             >
               무료로 시작하기
             </Link>
             <Link 
               to="/pricing"
               className="w-full sm:w-auto px-10 py-5 bg-white border border-slate-300 text-brand-black text-lg font-bold rounded-full hover:bg-slate-50 transition-all shadow-sm hover:shadow-md whitespace-nowrap"
             >
               요금제 보기
             </Link>
          </div>
        </section>
      </main>
    </div>
  );
};
