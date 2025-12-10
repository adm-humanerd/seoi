
import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { DnaAnalysisCard, OsmuTransformer } from '../components/LandingMockups.tsx';

export const AboutPage: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-brand-sage/30 overflow-x-hidden">
      <Helmet>
        <title>About Us | The God of Variance</title>
        <meta name="description" content="완벽함은 지루합니다. 우리는 AI의 질서 속에 로키(Loki)의 '매력적인 불완전함'을 주입합니다." />
      </Helmet>

      <PublicNavbar />
      
      <main>
        {/* SHARED BACKGROUND: The Realm of Order */}
        <div className="relative">
           {/* Global Grid Pattern for Order Sections */}
           <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none"></div>
           
           {/* Gradient Overlay to fade grid at bottom */}
           <div className="absolute bottom-0 left-0 w-full h-64 bg-gradient-to-t from-[#050505] to-transparent z-0"></div>

           {/* PROLOGUE: The Boring Perfection */}
           <section className="relative min-h-screen flex flex-col justify-center items-center px-6 pt-20 pb-10 z-10">
             <div className="max-w-4xl mx-auto text-center">
               <div className="mb-12 animate-[fadeIn_1s_ease-out]">
                  <span className="inline-block py-1.5 px-4 border border-white/10 bg-white/5 rounded-full text-[11px] font-bold tracking-[0.2em] uppercase text-slate-400 backdrop-blur-md">
                    Prologue
                  </span>
               </div>
               
               <h1 className="text-5xl md:text-7xl lg:text-8xl font-bold leading-tight mb-16 text-balance keep-all animate-[slideIn_0.8s_ease-out] font-serif tracking-tight">
                 완벽한 문장은<br/>
                 <span className="text-slate-700 line-through decoration-brand-sage/50 decoration-2 decoration-slice">아름답다.</span><br/>
                 <span className="text-white">지루하다.</span>
               </h1>
               
               <div className="max-w-2xl mx-auto space-y-8 text-lg md:text-xl text-slate-400 leading-relaxed font-light keep-all animate-[slideIn_1s_ease-out] delay-200">
                 <p>
                   세상은 질서를 숭배합니다.
                   오타 없는 문장, 완벽한 문법, 통계적으로 가장 안전한 단어들.
                 </p>
                 <p>
                   하지만 당신이 가장 사랑했던 소설의 첫 문장을 기억하나요?
                   그것은 완벽해서가 아니라, <strong className="text-slate-200 font-medium border-b border-brand-sage/30 pb-0.5">예측을 빗나갔기 때문에</strong> 아름다웠습니다.
                 </p>
                 <p className="pt-10 text-white font-bold text-xl md:text-2xl">
                   우리는 '정답'만을 말하는 모범생 AI를 거부합니다.
                 </p>
               </div>
             </div>
             
             {/* Scroll Indicator */}
             <div className="absolute bottom-10 left-1/2 -translate-x-1/2 animate-bounce opacity-20">
               <div className="w-[1px] h-16 bg-gradient-to-b from-transparent via-white to-transparent"></div>
             </div>
           </section>

           {/* CHAPTER 1: Odin (The Problem) */}
           <section className="py-40 relative z-10">
              <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-24 items-center">
                 {/* Text Side */}
                 <div className="order-2 md:order-1">
                    <div className="flex items-center gap-4 mb-8">
                       <span className="w-12 h-[1px] bg-brand-sage"></span>
                       <h2 className="text-xs font-bold text-brand-sage uppercase tracking-widest">Chapter 1. 오딘의 권태</h2>
                    </div>
                    
                    <h3 className="text-4xl md:text-5xl font-bold mb-10 text-white leading-tight keep-all font-serif">
                       모든 것을 알지만,<br/>
                       아무것도 느끼지 못하다.
                    </h3>
                    
                    <div className="space-y-8 text-slate-400 text-lg leading-relaxed keep-all">
                       <p>
                          신화 속 신들의 왕 <strong>오딘(Odin)</strong>은 지혜의 샘물을 마시고 세상의 모든 이치를 깨달았습니다.
                          그의 말은 언제나 옳았고, 그의 통치는 한치 오차도 없었습니다.
                       </p>
                       <p>
                          하지만 아스가르드는 지루했습니다. 
                          내일 무슨 일이 일어날지 100% 예측 가능한 세상에서, 신들은 하품을 했습니다.
                       </p>
                       
                       <div className="bg-white/5 border-l-2 border-white/20 p-6 rounded-r-xl backdrop-blur-sm">
                          <p className="text-slate-300 italic text-base">
                             "지금의 AI가 그렇습니다. 수조 개의 데이터를 학습해 '평균값'으로 수렴하는 문장들. 
                             그곳엔 정보는 있지만, <strong>심장 박동</strong>은 없습니다."
                          </p>
                       </div>
                    </div>
                 </div>

                 {/* Visual Side: The Perfect Cube (Order) */}
                 <div className="order-1 md:order-2 flex justify-center items-center">
                    <div className="relative w-full max-w-sm aspect-square">
                       {/* Rotating Rings representing 'Perfect Order' */}
                       <div className="absolute inset-0 border border-white/10 rounded-full animate-[spin_20s_linear_infinite]"></div>
                       <div className="absolute inset-8 border border-white/10 rounded-full animate-[spin_15s_linear_infinite_reverse]"></div>
                       <div className="absolute inset-16 border border-white/10 rounded-full animate-[spin_10s_linear_infinite]"></div>
                       
                       {/* Center Eye */}
                       <div className="absolute inset-0 flex flex-col items-center justify-center text-center z-10">
                          <div className="w-24 h-24 bg-[#050505] border border-white/20 rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(255,255,255,0.05)]">
                             <span className="text-4xl grayscale opacity-50">👁️</span>
                          </div>
                          <div className="mt-6 font-mono text-[10px] text-slate-600 tracking-widest uppercase">
                             Predictability: 100%<br/>
                             Entropy: 0.00
                          </div>
                       </div>
                    </div>
                 </div>
              </div>
           </section>
        </div>

        {/* CHAPTER 2: Loki (The Solution) */}
        <section className="py-40 bg-white text-brand-black relative overflow-hidden">
           {/* Transition Gradient */}
           <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-[#050505] to-transparent pointer-events-none"></div>

           {/* Decor: Cracks/Chaos */}
           <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-brand-sage/10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

           <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-20 items-center relative z-10">
              {/* Visual Side: The Trickster replaced by Analysis Dashboard */}
              <div className="relative group flex justify-center">
                 <DnaAnalysisCard />
              </div>

              {/* Text Side */}
              <div>
                 <div className="flex items-center gap-4 mb-8">
                    <span className="w-12 h-[1px] bg-brand-black"></span>
                    <h2 className="text-xs font-bold text-brand-black uppercase tracking-widest">Chapter 2. 로키의 입장</h2>
                 </div>

                 <h3 className="text-4xl md:text-6xl font-extrabold mb-10 leading-[1.1] keep-all tracking-tight">
                    예측 불가능한<br/>
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-sage to-green-700">불청객이 난입하다.</span>
                 </h3>
                 <div className="space-y-8 text-slate-600 text-lg leading-relaxed keep-all">
                    <p>
                       그때, 연회장의 문을 박차고 <strong>로키(Loki)</strong>가 들어옵니다.
                       그는 거짓말을 하고, 규칙을 비틀고, 예상치 못한 농담을 던집니다.
                       신들은 그를 경계하지만, 그가 입을 열 때마다 귀를 기울입니다.
                    </p>
                    <p className="font-bold text-brand-black text-xl border-l-4 border-brand-sage pl-6">
                       왜일까요? 그는 예측할 수 없기 때문입니다.
                    </p>
                    <p>
                       SEO-i는 당신의 글에 '로키의 지능'을 이식합니다.
                       가장 확률 높은 단어 대신, 당신만이 쓸 법한 <strong>'의외의 단어'</strong>를 선택합니다.
                       약간의 불규칙성, 그것이 바로 인간미의 본질이기 때문입니다.
                    </p>
                 </div>
              </div>
           </div>
        </section>

        {/* CHAPTER 3: Metamorphosis (OSMU) */}
        <section className="py-40 bg-slate-50 border-y border-slate-200">
           <div className="max-w-5xl mx-auto px-6 text-center">
              <span className="inline-block py-1 px-3 border border-slate-300 rounded-full text-[10px] font-bold tracking-widest uppercase mb-8 text-slate-400">
                 Chapter 3
              </span>
              <h3 className="text-3xl md:text-5xl font-extrabold mb-16 text-brand-black leading-tight keep-all">
                 물살을 가르는 연어처럼,<br/>
                 하늘을 나는 매처럼.
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left mb-20">
                 {/* Card 1 */}
                 <div className="bg-white p-10 rounded-[2rem] shadow-sm border border-slate-100 hover:border-brand-sage/50 transition-all hover:-translate-y-2 duration-300 group">
                    <div className="text-5xl mb-8 group-hover:scale-110 transition-transform origin-left">🐟</div>
                    <h4 className="font-bold text-2xl mb-4 text-brand-black">연어 (Salmon)</h4>
                    <p className="text-sm text-slate-500 leading-relaxed">
                       로키가 물고기로 변신하듯, 
                       <strong>LinkedIn</strong>에서는 흐름을 거스르는 날카로운 인사이트로 변신합니다.
                    </p>
                 </div>
                 {/* Card 2 */}
                 <div className="bg-brand-black p-10 rounded-[2rem] shadow-2xl relative z-10 md:scale-110 transform md:-translate-y-4 text-white">
                    <div className="text-5xl mb-8 animate-bounce-subtle origin-left">🐴</div>
                    <h4 className="font-bold text-2xl mb-4 text-white">말 (Mare)</h4>
                    <p className="text-sm text-slate-300 leading-relaxed">
                       지치지 않고 달리는 말처럼, 
                       <strong>Blog</strong>에서는 긴 호흡으로 논리를 전개하며 독자를 설득합니다.
                    </p>
                 </div>
                 {/* Card 3 */}
                 <div className="bg-white p-10 rounded-[2rem] shadow-sm border border-slate-100 hover:border-brand-sage/50 transition-all hover:-translate-y-2 duration-300 group">
                    <div className="text-5xl mb-8 group-hover:scale-110 transition-transform origin-left">🦅</div>
                    <h4 className="font-bold text-2xl mb-4 text-brand-black">매 (Falcon)</h4>
                    <p className="text-sm text-slate-500 leading-relaxed">
                       하늘을 나는 매처럼, 
                       <strong>Instagram</strong>에서는 짧고 강렬한 비주얼 훅으로 시선을 낚아챕니다.
                    </p>
                 </div>
              </div>

              {/* [NEW] OSMU Visualizer */}
              <div className="mb-20">
                 <OsmuTransformer />
              </div>

              <div className="max-w-2xl mx-auto">
                 <p className="text-lg text-slate-600 leading-relaxed keep-all font-medium">
                    로키를 잡으려 하지 마세요. 그는 손안에서 미꾸라지처럼 빠져나갑니다.<br/>
                    본질은 유지한 채, 담기는 그릇에 따라 자유자재로 모습을 바꾸는 유연함.<br/>
                    그것이 바로 <strong>OSMU(One Source Multi Use)</strong>의 힘입니다.
                 </p>
              </div>
           </div>
        </section>

        {/* CHAPTER 4: Silver Tongue */}
        <section className="py-40 bg-[#1A1D21] text-white relative overflow-hidden">
           {/* Texture */}
           <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5"></div>
           
           <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-24 items-center relative z-10">
              <div className="order-2 md:order-1">
                 <div className="flex items-center gap-4 mb-8">
                    <span className="w-12 h-[1px] bg-brand-sage"></span>
                    <h2 className="text-xs font-bold text-brand-sage uppercase tracking-widest">Chapter 4. 은색 혀</h2>
                 </div>
                 <h3 className="text-4xl md:text-6xl font-extrabold mb-10 leading-[1.1] keep-all">
                    칼보다 강한 것이<br/>
                    <span className="text-slate-500">말(Tongue)</span>입니다.
                 </h3>
                 <div className="space-y-8 text-slate-400 text-lg leading-relaxed keep-all">
                    <p>
                       토르는 망치로 거인을 때려눕히지만,
                       로키는 세 치 혀로 거인의 보물창고를 털어옵니다.
                    </p>
                    <p>
                       세상을 움직이는 것은 사실(Fact)가 아닙니다.
                       사람의 마음을 훔치는 것은 결국 <strong>매혹적인 이야기(Narrative)</strong>입니다.
                    </p>
                    <p>
                       우리는 당신의 데이터가 단순한 정보로 남기를 원치 않습니다.
                       누군가의 마음을 흔들고, 결국 행동하게 만드는 <strong>'설득의 언어'</strong>가 되기를 바랍니다.
                    </p>
                 </div>
              </div>
              <div className="order-1 md:order-2 flex justify-center">
                 <div className="w-80 h-80 border border-brand-sage/20 rounded-full flex items-center justify-center relative backdrop-blur-sm bg-white/5">
                    <div className="absolute inset-0 border border-brand-sage/10 rounded-full animate-[ping_3s_infinite]"></div>
                    <div className="absolute inset-10 border border-brand-sage/10 rounded-full"></div>
                    <span className="text-8xl filter drop-shadow-[0_0_20px_rgba(151,160,124,0.5)]">💬</span>
                 </div>
              </div>
           </div>
        </section>

        {/* CHAPTER 5: Heimdall (The Planner) */}
        <section className="py-40 bg-slate-900 text-white relative overflow-hidden">
           <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-24 items-center">
              <div className="order-1 md:order-1 flex justify-center">
                 <div className="relative w-72 h-72">
                    <div className="absolute inset-0 border-2 border-slate-700 rounded-full animate-[spin_30s_linear_infinite]"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                       <span className="text-6xl">🔭</span>
                    </div>
                    {/* Orbiting Planets */}
                    <div className="absolute top-0 left-1/2 w-4 h-4 bg-brand-sage rounded-full -translate-x-1/2 -translate-y-2 shadow-[0_0_10px_#97A07C]"></div>
                    <div className="absolute bottom-0 left-1/2 w-3 h-3 bg-blue-500 rounded-full -translate-x-1/2 translate-y-2 shadow-[0_0_10px_#3B82F6]"></div>
                 </div>
              </div>
              <div className="order-2 md:order-2">
                 <div className="flex items-center gap-4 mb-8">
                    <span className="w-12 h-[1px] bg-slate-500"></span>
                    <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Chapter 5. 헤임달의 눈</h2>
                 </div>
                 <h3 className="text-4xl md:text-6xl font-extrabold mb-10 leading-[1.1] keep-all">
                    모든 것을 내다보는<br/>
                    <span className="text-brand-sage">전략가(Planner)</span>
                 </h3>
                 <div className="space-y-8 text-slate-400 text-lg leading-relaxed keep-all">
                    <p>
                       혼돈(Loki)만으로는 부족합니다. 
                       거대한 전쟁에서 승리하려면 전장을 꿰뚫어 보는 <strong>헤임달(Heimdall)</strong>의 눈이 필요합니다.
                    </p>
                    <p>
                       SEO-i Content Planner는 당신의 콘텐츠가 어디로 흘러가야 할지 미리 내다봅니다.
                       하나의 씨앗(Mother Content)에서 시작해 인스타그램, 블로그, 유튜브로 뻗어 나가는 거대한 숲을 설계하세요.
                    </p>
                 </div>
              </div>
           </div>
        </section>

        {/* EPILOGUE: CTA */}
        <section className="py-40 bg-brand-black text-center px-6 relative border-t border-white/5">
           <div className="max-w-4xl mx-auto relative z-10">
              <h2 className="text-4xl md:text-7xl font-extrabold text-white mb-12 leading-tight keep-all tracking-tight">
                 당신의 지루한 질서 속에,<br/>
                 <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-sage via-white to-brand-sage">사랑스러운 혼돈을 초대하세요.</span>
              </h2>
              <p className="text-xl text-slate-400 mb-16 max-w-2xl mx-auto leading-relaxed keep-all font-light">
                 완벽한 문장은 누구나 쓸 수 있습니다.<br/>
                 하지만 매력적인 문장은 오직 '결함'을 이해하는 자만이 쓸 수 있습니다.
              </p>
              
              <div className="flex flex-col sm:flex-row justify-center gap-6">
                 <Link 
                    to="/login" 
                    className="px-12 py-6 bg-brand-sage text-brand-black text-xl font-bold rounded-full hover:bg-white transition-all shadow-[0_0_40px_rgba(151,160,124,0.4)] hover:scale-105 hover:shadow-[0_0_60px_rgba(151,160,124,0.6)]"
                 >
                    나만의 '로키' 고용하기
                 </Link>
              </div>
              <p className="mt-12 text-xs text-slate-600 font-mono tracking-widest uppercase">
                 SEO-i: The God of Variance
              </p>
           </div>
        </section>
      </main>
    </div>
  );
};
