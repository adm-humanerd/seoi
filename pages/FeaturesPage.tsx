
import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { HeroWorkspace, DnaAnalysisCard, OsmuTransformer, PlannerMockup } from '../components/LandingMockups.tsx';

export const FeaturesPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>Features | SEO-i 기술 소개</title>
        <meta name="description" content="확률적 변칙(Stochastic Variance) 엔진, 맥락 앵커링 등 SEO-i의 독자적인 AI 글쓰기 기술과 실제 구동 화면을 확인하세요." />
      </Helmet>

      <PublicNavbar />
      
      <main>
        {/* Hero Section */}
        <section className="pt-32 pb-24 px-6 max-w-7xl mx-auto text-center border-b border-slate-100">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-50 text-slate-500 font-bold text-xs mb-8 border border-slate-200">
             Technical Deep Dive
          </div>
          <h1 className="fluid-h1 font-extrabold text-brand-black mb-8 leading-[1.1] text-balance keep-all break-keep">
            기술로 만든<br/>
            <span className="text-brand-sage">사람 냄새 나는 글</span>
          </h1>
          <p className="fluid-lead text-slate-600 max-w-3xl mx-auto mb-12 leading-relaxed text-balance keep-all break-keep">
            완벽해서 지루한 AI는 잊으세요.<br className="hidden md:block"/>
            당신의 말투와 습관을 그대로 담아 <strong>진짜 사람처럼 쓰는 AI</strong>, <span className="whitespace-nowrap font-bold">SEO-i</span>의 핵심 기술입니다.
          </p>
        </section>

        {/* Feature 1: Stochastic Variance Engine */}
        <section className="py-24 md:py-32 bg-white" aria-labelledby="feature-1-title">
          <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-12 md:gap-16 items-center">
            {/* Right Side: Visuals (Layered Logic + Result) */}
            <div className="order-2 md:order-1 relative flex justify-center">
               {/* Layer 1: Abstract Logic (Background) - Desktop Only */}
               <div className="absolute top-0 left-0 w-full h-full transform scale-90 -translate-x-8 -translate-y-8 opacity-40 blur-[1px] pointer-events-none hidden lg:block" aria-hidden="true">
                  <div className="bg-slate-50 p-8 rounded-[2.5rem] shadow-none border border-slate-200 overflow-hidden h-full">
                      {/* Visual: Technical Analysis Data */}
                      <div className="space-y-6">
                         <div className="flex items-center gap-4 border-b border-slate-200 pb-4">
                            <div className="w-10 h-10 rounded-xl bg-slate-200"></div>
                            <div className="h-4 bg-slate-200 w-32 rounded"></div>
                         </div>
                         <div className="space-y-3">
                            <div className="bg-white p-4 rounded-xl border border-slate-100 flex justify-between">
                               <div className="h-3 bg-slate-100 w-20 rounded"></div>
                               <div className="h-3 bg-slate-200 w-10 rounded"></div>
                            </div>
                            <div className="bg-white p-4 rounded-xl border border-slate-100 flex justify-between">
                               <div className="h-3 bg-slate-100 w-24 rounded"></div>
                               <div className="h-3 bg-slate-200 w-12 rounded"></div>
                            </div>
                         </div>
                      </div>
                  </div>
               </div>

               {/* Layer 2: Actual UI (Foreground) */}
               <figure className="relative z-10 transform transition-transform hover:scale-[1.02] duration-500 w-full max-w-md">
                  <div className="absolute -top-6 -right-6 z-20 bg-white border border-slate-100 shadow-xl px-4 py-2 rounded-lg animate-bounce hidden md:block">
                     <span className="text-xs font-bold text-brand-sage">Live Preview</span>
                  </div>
                  <DnaAnalysisCard />
                  <figcaption className="sr-only">SEO-i의 스타일 DNA 분석 실제 화면</figcaption>
               </figure>
            </div>
            
            {/* Left Side: Description */}
            <div className="order-1 md:order-2 text-center md:text-left">
              <div className="inline-block px-4 py-1.5 bg-brand-sage/10 text-brand-sage rounded-full text-xs font-bold mb-6 font-mono border border-brand-sage/20">Technology 01</div>
              <h2 id="feature-1-title" className="fluid-h2 font-extrabold text-brand-black mb-6 leading-tight text-balance keep-all break-keep">
                사람 냄새 더하기<br/>
                (Human Touch)
              </h2>
              <p className="fluid-p text-slate-600 leading-relaxed mb-8 keep-all break-keep">
                기계적인 느낌을 싹 뺐습니다. 때로는 짧게, 때로는 길게.<br/>
                <strong className="text-brand-black">진짜 사람이 말하는 것처럼</strong> 자연스럽게 씁니다.
              </p>
              
              <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 text-left">
                 <h3 className="text-sm font-bold text-brand-black mb-4">Core Mechanism</h3>
                 <ul className="space-y-4">
                   <li className="flex items-start gap-4">
                     <div className="w-6 h-6 bg-brand-sage rounded-full flex items-center justify-center text-white text-xs mt-0.5 shadow-md flex-shrink-0">1</div>
                     <div>
                       <strong className="block text-sm text-slate-800 mb-1">문장 호흡 조절</strong>
                       <span className="text-xs text-slate-500 keep-all leading-relaxed break-keep">단조로운 패턴을 깨고 짧고 긴 문장을 섞어서 씁니다.</span>
                     </div>
                   </li>
                   <li className="flex items-start gap-4">
                     <div className="w-6 h-6 bg-brand-sage rounded-full flex items-center justify-center text-white text-xs mt-0.5 shadow-md flex-shrink-0">2</div>
                     <div>
                       <strong className="block text-sm text-slate-800 mb-1">의외성 한 스푼</strong>
                       <span className="text-xs text-slate-500 keep-all leading-relaxed break-keep">뻔하지 않은 단어를 선택하여 글에 맛을 더합니다.</span>
                     </div>
                   </li>
                 </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Feature 2: Contextual Anchoring */}
        <section className="py-24 md:py-32 bg-slate-50 border-y border-slate-200" aria-labelledby="feature-2-title">
          <div className="max-w-7xl mx-auto px-6">
             {/* Part 1: Logic Explanation */}
             <div className="grid md:grid-cols-2 gap-12 md:gap-20 items-center mb-16 md:mb-20">
               <div className="text-center md:text-left">
                 <div className="inline-block px-4 py-1.5 bg-blue-100 text-blue-700 rounded-full text-xs font-bold mb-6 font-mono border border-blue-200">Technology 02</div>
                 <h2 id="feature-2-title" className="fluid-h2 font-extrabold text-brand-black mb-6 leading-tight text-balance keep-all break-keep">
                   My Episode<br/>
                   (내 경험으로 시작하기)
                 </h2>
                 <p className="fluid-p text-slate-600 leading-relaxed mb-8 keep-all break-keep">
                   "어제 겪은 일"만큼<br/>
                   <strong className="text-blue-400">재미있는 시작은 없죠.</strong>
                 </p>
                 <p className="fluid-p text-slate-600 leading-relaxed mb-8 keep-all break-keep">
                   "운동은 건강에 좋습니다" 같은 지루한 서론은 이제 그만.<br/>
                   <strong>"어제 헬스장에서 있었던 일인데..."</strong> 처럼
                   <strong className="text-brand-black">내가 겪은 이야기</strong>로 글을 시작하게 만듭니다.
                 </p>
                 
                 <div className="p-6 bg-white border-l-4 border-blue-500 rounded-r-2xl shadow-sm text-left mx-auto md:mx-0 max-w-lg">
                    <p className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                       <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                       Logic Flow
                    </p>
                    <code className="text-xs md:text-sm text-slate-600 block bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono leading-relaxed overflow-x-auto whitespace-pre">
                       IF input contains 'experience_data':<br/>
                       &nbsp;&nbsp;SET constraint_weight = 1.0 (Max)<br/>
                       &nbsp;&nbsp;INJECT into First_Paragraph<br/>
                       &nbsp;&nbsp;<span className="text-red-500">SUPPRESS generic_intro_generation</span>
                    </code>
                 </div>
               </div>
               
               <div className="relative h-full min-h-[300px] flex items-center justify-center" aria-hidden="true">
                  {/* Abstract Visual for Anchoring */}
                  <div className="relative w-64 h-64 md:w-72 md:h-72">
                     <div className="absolute inset-0 border border-blue-200 rounded-full opacity-50 animate-[spin_10s_linear_infinite]"></div>
                     <div className="absolute inset-8 border border-blue-200 rounded-full opacity-50 animate-[spin_15s_linear_infinite_reverse]"></div>
                     <div className="absolute inset-0 m-auto w-24 h-24 bg-white rounded-full border-4 border-blue-500 shadow-[0_0_40px_rgba(59,130,246,0.2)] flex flex-col items-center justify-center text-center z-10">
                        <span className="text-3xl mb-1">⚓️</span>
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Anchor</span>
                     </div>
                     <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-white px-3 py-1.5 rounded-lg shadow-lg border border-slate-200 flex items-center gap-2 animate-bounce w-max">
                        <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                        <span className="text-[10px] font-bold text-slate-600">Block Generic Intro</span>
                     </div>
                  </div>
               </div>
             </div>

             {/* Part 2: Actual Implementation (Editor View) */}
             <div className="relative px-2 md:px-0">
                <div className="absolute left-1/2 -translate-x-1/2 -top-4 md:-top-6 bg-blue-600 text-white px-4 md:px-6 py-1.5 md:py-2 rounded-full text-xs md:text-sm font-bold shadow-lg z-20 flex items-center gap-2 whitespace-nowrap">
                   <span>▼</span> Applied in Editor
                </div>
                <div className="bg-slate-200 p-1 rounded-[1.7rem] shadow-inner mt-4 md:mt-0">
                   <HeroWorkspace />
                </div>
             </div>
          </div>
        </section>

        {/* Feature 3: Multi-Format Transformation */}
        <section className="py-24 md:py-32 bg-brand-black text-white" aria-labelledby="feature-3-title">
          <div className="max-w-7xl mx-auto px-6">
            <div className="text-center mb-16 md:mb-20">
               <div className="inline-block px-4 py-1.5 bg-white/10 text-slate-300 rounded-full text-xs font-bold mb-6 font-mono border border-white/20">Technology 03</div>
               <h2 id="feature-3-title" className="fluid-h2 font-extrabold mb-6 text-balance keep-all break-keep">
                 One Writing, Multi Use<br/>(한 번 써서, 여러 곳에)
               </h2>
               <p className="text-slate-300 fluid-p max-w-2xl mx-auto leading-relaxed keep-all break-keep">
                 블로그에 쓴 글, 인스타에 또 쓰기 귀찮으셨죠?<br/>
                 버튼 한 번만 누르면, <strong className="text-white">인스타 감성, 링크드인 전문성</strong>에 맞춰<br/>
                 AI가 알아서 싹- 바꿔드려요.
               </p>
            </div>
            
            {/* Logic: Supported Platforms Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12 opacity-80 hover:opacity-100 transition-opacity">
               {[
                  { icon: "📝", title: "Blog", desc: "SEO Structure", color: "bg-orange-500" },
                  { icon: "📸", title: "Instagram", desc: "Visual Hook", color: "bg-pink-500" },
                  { icon: "💼", title: "LinkedIn", desc: "Insight", color: "bg-blue-600" },
                  { icon: "🎬", title: "YouTube", desc: "Script", color: "bg-red-600" }
               ].map((item, idx) => (
                  <div key={idx} className="bg-white/5 backdrop-blur-sm border border-white/10 p-6 rounded-2xl flex flex-col items-center text-center group hover:bg-white/10 transition-colors">
                     <div className={`w-10 h-10 rounded-xl ${item.color} flex items-center justify-center text-xl mb-3 shadow-lg group-hover:scale-110 transition-transform`}>{item.icon}</div>
                     <h3 className="font-bold text-sm mb-1">{item.title}</h3>
                     <p className="text-[10px] text-slate-400">{item.desc}</p>
                  </div>
               ))}
            </div>

            {/* Application: Transformation Visualizer */}
            <div className="relative pt-10">
               {/* Connection Lines */}
               <div className="absolute top-0 left-1/2 -translate-x-1/2 h-10 w-px bg-gradient-to-b from-white/20 to-transparent"></div>
               <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-white/10 px-4 py-1 rounded-full text-[10px] font-mono text-slate-400 border border-white/10 z-10 backdrop-blur-md whitespace-nowrap">
                  Processing Pipeline
               </div>
               
               <div className="mt-6">
                  <OsmuTransformer />
               </div>
            </div>
          </div>
        </section>

        {/* Feature 4: Strategic Tree Architecture */}
        <section className="py-24 md:py-32 bg-slate-50 border-t border-slate-100" aria-labelledby="feature-4-title">
           <div className="max-w-7xl mx-auto px-6">
              <div className="text-center mb-16">
                 <div className="inline-block px-4 py-1.5 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold mb-6 font-mono border border-emerald-200">Technology 04</div>
                 <h2 id="feature-4-title" className="fluid-h2 font-extrabold text-brand-black mb-6">
                    콘텐츠 하나로<br/>열매 맺기
                 </h2>
                 <p className="fluid-p text-slate-600 max-w-2xl mx-auto leading-relaxed keep-all">
                    단발성 글쓰기는 휘발됩니다. 
                    <strong>Mother Content(핵심)</strong>에서 <strong>Baby Content(파생)</strong>로 뻗어나가는 
                    트리 구조 아키텍처를 통해 콘텐츠의 수명과 도달률을 극대화합니다.
                 </p>
              </div>
              <div className="mt-10">
                 <PlannerMockup />
              </div>
           </div>
        </section>

        {/* Workflow Summary */}
        <section className="py-24 md:py-32 bg-white border-b border-slate-100">
           <div className="max-w-5xl mx-auto px-6">
              <h2 className="fluid-h2 font-extrabold text-brand-black mb-16 text-center text-balance keep-all break-keep">
                 From Draft to Masterpiece: <span className="text-brand-sage whitespace-nowrap">The Workflow</span>
              </h2>
              
              <div className="relative">
                 {/* Connecting Line (Desktop) */}
                 <div className="absolute top-1/2 left-0 w-full h-1 bg-gradient-to-r from-slate-100 via-brand-sage/30 to-slate-100 -z-10 hidden md:block rounded-full"></div>

                 <div className="grid md:grid-cols-3 gap-12 md:gap-8">
                    
                    {/* Step 1 */}
                    <article className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg text-center relative hover:-translate-y-2 transition-transform duration-300 group">
                       <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-inner group-hover:scale-110 transition-transform">
                          📥
                       </div>
                       <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 py-1 border border-slate-200 rounded-full text-xs font-bold text-slate-400">Step 01</div>
                       <h3 className="text-xl font-bold text-brand-black mb-3">Capture & Archive</h3>
                       <p className="text-sm text-slate-600 leading-relaxed keep-all break-keep">
                          평소에 쓰는 글, 보고서, 메모를 '지식 베이스'에 던져두세요. PDF, Word, URL 무엇이든 상관없습니다.
                       </p>
                    </article>

                    {/* Step 2 */}
                    <article className="bg-white p-8 rounded-3xl border border-brand-sage/30 shadow-xl text-center relative hover:-translate-y-2 transition-transform duration-300 group ring-4 ring-brand-sage/5">
                       <div className="w-16 h-16 bg-brand-sage text-white rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-lg group-hover:rotate-12 transition-transform">
                          🧠
                       </div>
                       <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-sage text-white px-3 py-1 rounded-full text-xs font-bold shadow-md">Step 02</div>
                       <h3 className="text-xl font-bold text-brand-black mb-3">Decode DNA</h3>
                       <p className="text-sm text-slate-600 leading-relaxed keep-all break-keep">
                          단 한번의 클릭으로 당신의 문체, 습관, 지식을 분석하여 '디지털 트윈' 프로필을 생성합니다.
                       </p>
                    </article>

                    {/* Step 3 */}
                    <article className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg text-center relative hover:-translate-y-2 transition-transform duration-300 group">
                       <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-inner group-hover:scale-110 transition-transform">
                          ✍️
                       </div>
                       <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 py-1 border border-slate-200 rounded-full text-xs font-bold text-slate-400">Step 03</div>
                       <h3 className="text-xl font-bold text-brand-black mb-3">Generate & Edit</h3>
                       <p className="text-sm text-slate-600 leading-relaxed keep-all break-keep">
                          주제만 입력하면 초안이 완성됩니다. 에디터에서 다듬고, 인스타/링크드인으로 즉시 변환하세요.
                       </p>
                    </article>

                 </div>
              </div>
           </div>
        </section>

        {/* CTA Section */}
        <section className="py-24 md:py-32 text-center px-6 bg-white border-t border-slate-200">
          <h2 className="fluid-h2 font-extrabold text-brand-black mb-8 leading-tight text-balance keep-all break-keep">
            가장 '나다운' 글쓰기,<br/>
            이제 AI에게 맡겨보세요.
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
