
import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const FeaturesPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>Features | SEO-i 기술 소개</title>
        <meta name="description" content="확률적 변칙(Stochastic Variance) 엔진, 맥락 앵커링 등 SEO-i의 독자적인 AI 글쓰기 기술을 확인하세요." />
      </Helmet>

      <PublicNavbar />
      
      <main>
        {/* Hero Section */}
        <section className="pt-32 pb-24 px-6 max-w-7xl mx-auto text-center border-b border-slate-100">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-50 text-slate-500 font-bold text-xs mb-8 border border-slate-200">
             Technical Deep Dive
          </div>
          <h1 className="fluid-h1 font-extrabold text-brand-black mb-8 leading-[1.1] text-balance keep-all">
            기술로 구현된<br/>
            <span className="text-brand-sage">디지털 불완전성(Imperfection)</span>
          </h1>
          <p className="fluid-lead text-slate-600 max-w-3xl mx-auto mb-12 leading-relaxed text-balance keep-all">
            사람의 글은 완벽하지 않습니다. 그 '결함'이 바로 인간다움의 증거입니다.<br className="hidden md:block"/>
            SEO-i는 고차원 벡터 공간에서 당신만의 <strong>언어적 지문(Linguistic Fingerprint)</strong>을 찾아냅니다.
          </p>
        </section>

        {/* Feature 1: Stochastic Variance Engine */}
        <section className="py-32 bg-white">
          <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-20 items-center">
            <div className="order-2 md:order-1">
               <div className="bg-slate-50 p-8 lg:p-12 rounded-[2.5rem] shadow-xl border border-slate-200 relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-64 h-64 bg-brand-sage/10 rounded-full blur-3xl"></div>
                  
                  {/* Visual: Technical Analysis */}
                  <div className="relative z-10 space-y-8">
                     <div className="flex items-center gap-4 border-b border-slate-200 pb-6">
                        <div className="w-12 h-12 rounded-xl bg-brand-black text-white flex items-center justify-center font-bold font-mono text-lg shadow-lg">V2</div>
                        <div>
                           <div className="text-xs font-bold text-slate-400 uppercase tracking-wide">Analysis Output</div>
                           <div className="text-lg font-bold text-slate-800">Variance Parameters</div>
                        </div>
                     </div>
                     
                     <div className="grid grid-cols-1 gap-4 font-mono text-sm">
                        {/* Parameter 1 */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                           <div>
                              <div className="text-[10px] text-slate-400 font-bold uppercase mb-1">Start Pattern Bias</div>
                              <div className="font-bold text-brand-black">Conjunction_Skip</div>
                           </div>
                           <div className="text-right">
                              <div className="text-xl font-bold text-brand-sage">85%</div>
                              <div className="text-[9px] text-slate-400">High Variance</div>
                           </div>
                        </div>
                        {/* Parameter 2 */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                           <div>
                              <div className="text-[10px] text-slate-400 font-bold uppercase mb-1">Syntactic Quirk</div>
                              <div className="font-bold text-brand-black">Parenthetical_Injection</div>
                           </div>
                           <div className="text-right">
                              <div className="text-xl font-bold text-blue-600">High</div>
                              <div className="text-[9px] text-slate-400">Frequency</div>
                           </div>
                        </div>
                        {/* Parameter 3 */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
                           <div>
                              <div className="text-[10px] text-slate-400 font-bold uppercase mb-1">Entropy Score</div>
                              <div className="font-bold text-brand-black">Sentence_Length_StdDev</div>
                           </div>
                           <div className="text-right">
                              <div className="text-xl font-bold text-red-500">0.92</div>
                              <div className="text-[9px] text-slate-400">Irregular</div>
                           </div>
                        </div>
                     </div>
                  </div>
               </div>
            </div>
            
            <div className="order-1 md:order-2">
              <div className="inline-block px-4 py-1.5 bg-brand-sage/10 text-brand-sage rounded-full text-xs font-bold mb-6 font-mono border border-brand-sage/20">Technology 01</div>
              <h2 className="fluid-h2 font-extrabold text-brand-black mb-6 leading-tight text-balance keep-all">
                Stochastic Variance Engine<br/>
                (확률적 변칙 엔진)
              </h2>
              <p className="fluid-p text-slate-600 leading-relaxed mb-8 keep-all">
                SEO-i는 텍스트 생성 과정에서 <strong className="text-brand-black">Temperature(창의성)</strong>와 <strong className="text-brand-black">Top-K(단어 선택 범위)</strong> 파라미터를 사용자의 '변칙성 프로필'에 맞춰 동적으로 조절합니다.
              </p>
              <ul className="space-y-6">
                <li className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-brand-sage rounded-full flex items-center justify-center text-white text-sm mt-1 shadow-md">✓</div>
                  <div>
                    <strong className="block text-xl text-slate-800 mb-1">Burstiness Tuning (문장 호흡 제어)</strong>
                    <span className="text-slate-600 keep-all">단문과 장문을 불규칙하게 교차 배치하여 기계적인 리듬을 파괴합니다.</span>
                  </div>
                </li>
                <li className="flex items-start gap-4">
                  <div className="w-8 h-8 bg-brand-sage rounded-full flex items-center justify-center text-white text-sm mt-1 shadow-md">✓</div>
                  <div>
                    <strong className="block text-xl text-slate-800 mb-1">Entropy Injection (엔트로피 주입)</strong>
                    <span className="text-slate-600 keep-all">가장 확률 높은 단어가 아닌, 당신이 자주 쓰는 '의외의 단어'를 선택하도록 유도합니다.</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Feature 2: Contextual Anchoring */}
        <section className="py-32 bg-slate-50 border-y border-slate-200">
          <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-20 items-center">
            <div>
              <div className="inline-block px-4 py-1.5 bg-blue-100 text-blue-700 rounded-full text-xs font-bold mb-6 font-mono border border-blue-200">Technology 02</div>
              <h2 className="fluid-h2 font-extrabold text-brand-black mb-6 leading-tight text-balance keep-all">
                Contextual Anchoring<br/>
                (맥락 앵커링)
              </h2>
              <p className="fluid-p text-slate-600 leading-relaxed mb-8 keep-all">
                일반적인 프롬프트 엔지니어링은 AI에게 '역할'만 부여합니다. <br/>
                SEO-i는 <strong className="text-brand-black">Hard Constraint(강제 제약 조건)</strong>를 통해 사용자의 구체적 경험(Episode)을 생성 과정의 최상위 우선순위(Anchor)로 고정합니다.
              </p>
              
              <div className="p-6 bg-white border-l-4 border-blue-500 rounded-r-2xl shadow-sm">
                 <p className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                    System Logic
                 </p>
                 <code className="text-xs md:text-sm text-slate-600 block bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono leading-relaxed">
                    IF input contains 'experience_data':<br/>
                    &nbsp;&nbsp;SET constraint_weight = 1.0 (Max)<br/>
                    &nbsp;&nbsp;INJECT into First_Paragraph<br/>
                    &nbsp;&nbsp;<span className="text-red-500">SUPPRESS generic_intro_generation</span>
                 </code>
              </div>
            </div>
            
            <div className="relative h-full min-h-[400px] flex items-center justify-center">
               {/* Abstract Visual for Anchoring */}
               <div className="relative w-80 h-80">
                  {/* Orbit Rings */}
                  <div className="absolute inset-0 border border-blue-200 rounded-full opacity-50 animate-[spin_10s_linear_infinite]"></div>
                  <div className="absolute inset-8 border border-blue-200 rounded-full opacity-50 animate-[spin_15s_linear_infinite_reverse]"></div>
                  
                  {/* Core Node */}
                  <div className="absolute inset-0 m-auto w-32 h-32 bg-white rounded-full border-4 border-blue-500 shadow-[0_0_40px_rgba(59,130,246,0.2)] flex flex-col items-center justify-center text-center z-10">
                     <span className="text-3xl mb-1">⚓️</span>
                     <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Anchor</span>
                  </div>

                  {/* Satellite Nodes */}
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-white px-4 py-2 rounded-lg shadow-lg border border-slate-200 flex items-center gap-2 animate-bounce">
                     <div className="w-2 h-2 rounded-full bg-red-500"></div>
                     <span className="text-xs font-bold text-slate-600">Generic Intro Blocked</span>
                  </div>
                  
                  <div className="absolute bottom-4 right-0 bg-white px-4 py-2 rounded-lg shadow-lg border border-slate-200 flex items-center gap-2">
                     <div className="w-2 h-2 rounded-full bg-green-500"></div>
                     <span className="text-xs font-bold text-slate-600">Experience Hook</span>
                  </div>
               </div>
            </div>
          </div>
        </section>

        {/* Feature 3: Multi-Format Transformation */}
        <section className="py-32 bg-brand-black text-white">
          <div className="max-w-7xl mx-auto px-6">
            <div className="text-center mb-20">
               <div className="inline-block px-4 py-1.5 bg-white/10 text-slate-300 rounded-full text-xs font-bold mb-6 font-mono border border-white/20">Technology 03</div>
               <h2 className="fluid-h2 font-extrabold mb-6">
                 Adaptive Format Transformation
               </h2>
               <p className="text-slate-300 fluid-p max-w-2xl mx-auto leading-relaxed keep-all">
                 OSMU(One Source Multi Use)를 위한 지능형 포맷 변환 알고리즘.<br/>
                 Core Message는 유지하되, 플랫폼별 최적의 구조로 <strong className="text-white">재배열(Rearrange)</strong>합니다.
               </p>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
               {[
                  { icon: "📝", title: "Blog Post", desc: "SEO-Optimized Structure with H-tags", color: "bg-orange-500" },
                  { icon: "📸", title: "Instagram", desc: "Visual-First Hook & Hashtag Clusters", color: "bg-pink-500" },
                  { icon: "💼", title: "LinkedIn", desc: "Professional Insight & Networking Tone", color: "bg-blue-600" },
                  { icon: "🎬", title: "YouTube", desc: "Spoken Script Format with Visual Cues", color: "bg-red-600" }
               ].map((item, idx) => (
                  <div key={idx} className="bg-white/5 backdrop-blur-sm border border-white/10 p-8 rounded-3xl hover:bg-white/10 transition-all cursor-default group hover:-translate-y-2">
                     <div className={`w-14 h-14 rounded-2xl ${item.color} flex items-center justify-center text-3xl mb-6 shadow-lg group-hover:scale-110 transition-transform`}>{item.icon}</div>
                     <h3 className="font-bold text-xl mb-3">{item.title}</h3>
                     <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
               ))}
            </div>
          </div>
        </section>

        {/* Replaced Section: The Workflow Integration (Instead of System Specs) */}
        <section className="py-32 bg-white border-b border-slate-100">
           <div className="max-w-5xl mx-auto px-6">
              <h2 className="fluid-h2 font-extrabold text-brand-black mb-16 text-center text-balance keep-all">
                 From Draft to Masterpiece: <span className="text-brand-sage">The Workflow</span>
              </h2>
              
              <div className="relative">
                 {/* Connecting Line (Desktop) */}
                 <div className="absolute top-1/2 left-0 w-full h-1 bg-gradient-to-r from-slate-100 via-brand-sage/30 to-slate-100 -z-10 hidden md:block rounded-full"></div>

                 <div className="grid md:grid-cols-3 gap-12">
                    
                    {/* Step 1: Capture */}
                    <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg text-center relative hover:-translate-y-2 transition-transform duration-300 group">
                       <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-inner group-hover:scale-110 transition-transform">
                          📥
                       </div>
                       <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 py-1 border border-slate-200 rounded-full text-xs font-bold text-slate-400">Step 01</div>
                       <h3 className="text-xl font-bold text-brand-black mb-3">Capture & Archive</h3>
                       <p className="text-sm text-slate-600 leading-relaxed keep-all">
                          평소에 쓰는 글, 보고서, 메모를 '지식 베이스'에 던져두세요. PDF, Word, URL 무엇이든 상관없습니다.
                       </p>
                    </div>

                    {/* Step 2: Analyze */}
                    <div className="bg-white p-8 rounded-3xl border border-brand-sage/30 shadow-xl text-center relative hover:-translate-y-2 transition-transform duration-300 group ring-4 ring-brand-sage/5">
                       <div className="w-16 h-16 bg-brand-sage text-white rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-lg group-hover:rotate-12 transition-transform">
                          🧠
                       </div>
                       <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-brand-sage text-white px-3 py-1 rounded-full text-xs font-bold shadow-md">Step 02</div>
                       <h3 className="text-xl font-bold text-brand-black mb-3">Decode DNA</h3>
                       <p className="text-sm text-slate-600 leading-relaxed keep-all">
                          단 한번의 클릭으로 당신의 문체, 습관, 지식을 분석하여 '디지털 트윈' 프로필을 생성합니다.
                       </p>
                    </div>

                    {/* Step 3: Create */}
                    <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-lg text-center relative hover:-translate-y-2 transition-transform duration-300 group">
                       <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-6 shadow-inner group-hover:scale-110 transition-transform">
                          ✍️
                       </div>
                       <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 py-1 border border-slate-200 rounded-full text-xs font-bold text-slate-400">Step 03</div>
                       <h3 className="text-xl font-bold text-brand-black mb-3">Generate & Edit</h3>
                       <p className="text-sm text-slate-600 leading-relaxed keep-all">
                          주제만 입력하면 초안이 완성됩니다. 에디터에서 다듬고, 인스타/링크드인으로 즉시 변환하세요.
                       </p>
                    </div>

                 </div>
              </div>
           </div>
        </section>

        {/* Security & Privacy (New Section) */}
        <section className="py-24 bg-slate-50">
           <div className="max-w-4xl mx-auto px-6 text-center">
              <h2 className="text-2xl md:text-3xl font-extrabold text-brand-black mb-10">Data Security & Privacy</h2>
              <div className="grid md:grid-cols-3 gap-8">
                 <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="text-3xl mb-4">🔒</div>
                    <h3 className="font-bold text-lg mb-2">Zero Data Training</h3>
                    <p className="text-sm text-slate-500 keep-all">입력하신 모든 데이터는 AI 학습에 절대 사용되지 않습니다. (API Privacy Policy 준수)</p>
                 </div>
                 <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="text-3xl mb-4">🔑</div>
                    <h3 className="font-bold text-lg mb-2">Local Key Storage</h3>
                    <p className="text-sm text-slate-500 keep-all">API Key는 브라우저 로컬 스토리지에 암호화되어 저장되며 서버로 전송되지 않습니다.</p>
                 </div>
                 <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                    <div className="text-3xl mb-4">🗑️</div>
                    <h3 className="font-bold text-lg mb-2">Auto Wipe Policy</h3>
                    <p className="text-sm text-slate-500 keep-all">구독 만료 후 일정 기간(7일 유예)이 지나면 모든 사용자 데이터는 영구 삭제됩니다.</p>
                 </div>
              </div>
           </div>
        </section>

        {/* CTA Section */}
        <section className="py-32 text-center px-6 bg-white border-t border-slate-200">
          <h2 className="fluid-h2 font-extrabold text-brand-black mb-8 leading-tight text-balance keep-all">
            기술적으로 가장 완벽한,<br/>
            가장 인간적인 글쓰기.
          </h2>
          <p className="text-slate-600 mb-12 fluid-p text-balance keep-all">
            14일간 무료로 Pro 기능을 체험하고, 당신의 데이터가 어떻게 글이 되는지 확인하세요.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
             <Link 
               to="/login"
               className="px-10 py-5 bg-brand-black text-white text-lg font-bold rounded-full hover:bg-slate-800 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1"
             >
               Start Free Trial
             </Link>
             <Link 
               to="/pricing"
               className="px-10 py-5 bg-white border border-slate-300 text-brand-black text-lg font-bold rounded-full hover:bg-slate-50 transition-all shadow-sm hover:shadow-md"
             >
               View Pricing
             </Link>
          </div>
        </section>
      </main>
    </div>
  );
};
