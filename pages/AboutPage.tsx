
import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const AboutPage: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-brand-black text-white font-sans selection:bg-brand-sage/30">
      <Helmet>
        <title>About Us | The God of Variance</title>
        <meta name="description" content="우리는 AI의 완벽한 질서 속에 로키(Loki)의 '매력적인 불완전함'을 주입합니다. 확률적 변칙과 엔트로피의 미학을 만나보세요." />
      </Helmet>

      <PublicNavbar />
      
      <main>
        {/* 1. Hero: The Manifesto */}
        <section className="relative pt-40 pb-40 px-6 overflow-hidden border-b border-white/5">
          {/* Background Gradient */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-brand-sage/10 rounded-full blur-[120px] pointer-events-none animate-[pulse_8s_infinite]"></div>
          
          <div className="max-w-5xl mx-auto text-center relative z-10">
            <span className="inline-block py-1.5 px-4 rounded-full border border-brand-sage/30 text-brand-sage text-xs font-bold tracking-[0.2em] uppercase mb-8 animate-[fadeIn_1s_ease-out]">
              The Philosophy of Entropy
            </span>
            <h1 className="fluid-h1 font-extrabold leading-none mb-10 text-balance keep-all animate-[slideIn_0.8s_ease-out]">
              완벽한 질서의 세계에<br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-sage via-white to-brand-sage">균열(Chaos)을 일으키다.</span>
            </h1>
            <p className="fluid-lead text-slate-400 max-w-2xl mx-auto leading-relaxed text-balance keep-all animate-[slideIn_1s_ease-out] delay-200">
              우리는 정답만을 말하는 모범생 AI를 만들지 않습니다.<br/>
              우리는 규칙을 깨고, 예상을 뒤엎는 <strong>'트릭스터(Trickster)'</strong>를 설계합니다.
            </p>
          </div>
        </section>

        {/* 2. Chapter 1: The Problem (Odin's Boredom) */}
        <section className="py-32 bg-[#1A1D21] relative overflow-hidden">
           <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-20 items-center">
              <div className="order-2 md:order-1">
                 <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-4">Chapter 1. The Realm of Order</h2>
                 <h3 className="fluid-h2 font-extrabold mb-8 leading-tight text-balance keep-all text-white">
                    "예측 가능한 것은<br/>
                    매력이 없습니다."
                 </h3>
                 <div className="space-y-6 text-lg text-slate-400 leading-relaxed keep-all">
                    <p>
                       신화 속 신들의 왕 <strong>오딘(Odin)</strong>은 모든 것을 알고, 모든 것을 통제합니다. 
                       오늘날의 AI(LLM)가 바로 오딘입니다. 수조 개의 데이터를 학습하여 통계적으로 가장 완벽하고, 가장 확률 높은 정답만을 내놓습니다.
                    </p>
                    <p>
                       하지만 그것은 <strong>'평균으로의 회귀'</strong>일 뿐입니다. 
                       문법은 완벽하지만 영혼이 없고, 논리적이지만 가슴을 뛰게 하지 못합니다. 
                       우리는 이 숨 막히는 '완벽함'이 지루했습니다.
                    </p>
                 </div>
              </div>
              <div className="order-1 md:order-2 relative">
                 <div className="aspect-square bg-slate-800 rounded-[2rem] border border-white/5 p-8 relative overflow-hidden flex items-center justify-center grayscale opacity-50">
                    <div className="text-center space-y-4">
                        <div className="w-24 h-1 bg-slate-600 mx-auto"></div>
                        <div className="w-24 h-1 bg-slate-600 mx-auto"></div>
                        <div className="w-24 h-1 bg-slate-600 mx-auto"></div>
                        <p className="font-mono text-xs text-slate-500 mt-4">Probability = 100%<br/>Variance = 0</p>
                    </div>
                 </div>
              </div>
           </div>
        </section>

        {/* 3. Chapter 2: The Solution (Enter Loki) */}
        <section className="py-32 bg-white text-brand-black relative">
           <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-20 items-center">
              <div className="relative">
                 {/* Visual: The Glitch */}
                 <div className="aspect-square bg-brand-black rounded-[2rem] overflow-hidden relative border border-slate-200 shadow-2xl group">
                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-20"></div>
                    {/* Glowing Core */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-brand-sage rounded-full filter blur-[80px] opacity-60 animate-pulse"></div>
                    
                    <div className="absolute inset-0 flex items-center justify-center">
                       <span className="text-9xl transform group-hover:rotate-12 transition-transform duration-700 select-none">🎭</span>
                    </div>
                 </div>
              </div>
              
              <div>
                 <h2 className="text-sm font-bold text-brand-sage uppercase tracking-widest mb-4">Chapter 2. The God of Variance</h2>
                 <h3 className="fluid-h2 font-extrabold mb-8 leading-tight text-balance keep-all">
                    시스템에<br/>
                    <span className="italic font-serif text-brand-sage">장난(Mischief)</span>을 치다.
                 </h3>
                 <div className="space-y-6 text-lg text-slate-600 leading-relaxed keep-all">
                    <p>
                       우리는 AI에게 <strong>로키(Loki)</strong>의 지능을 이식했습니다. 
                       로키는 단순한 악당이 아닙니다. 정체된 질서에 균열을 내고, 예상치 못한 변수를 던져 세계를 활력 있게 만드는 '변화의 신'입니다.
                    </p>
                    <p>
                       SEO-i는 <strong>'확률적 변칙(Stochastic Variance)'</strong> 기술을 사용합니다. 
                       가장 안전한 단어 대신, 당신만이 쓸 법한 '의외의 단어'를 선택하게 만듭니다.
                    </p>
                    <blockquote className="border-l-4 border-brand-sage pl-6 py-2 my-6 bg-slate-50 italic text-slate-700">
                       "약간의 혼돈(Chaos)이야말로 인간미의 본질입니다."
                    </blockquote>
                    <p>
                       때로는 문법을 파괴하고, 때로는 비유를 비틀어버리는 로키의 장난. 
                       그것이 바로 당신의 글이 매력적으로 읽히는 이유입니다.
                    </p>
                 </div>
              </div>
           </div>
        </section>

        {/* 4. Chapter 3: The Shape Shifter (OSMU) */}
        <section className="py-32 bg-[#F5F5F7] border-y border-slate-200">
           <div className="max-w-5xl mx-auto px-6 text-center">
              <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-4">Chapter 3. The Shape-Shifter</h2>
              <h3 className="fluid-h2 font-extrabold mb-12 text-brand-black leading-tight text-balance keep-all">
                 천 개의 가면을 쓴 신,<br/>
                 <span className="text-brand-sage">프로테우스적 유연함</span>
              </h3>
              
              <div className="grid md:grid-cols-3 gap-8 text-left mb-16">
                 <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:-translate-y-2 transition-transform duration-300">
                    <div className="text-4xl mb-4">🦅</div>
                    <h4 className="font-bold text-xl mb-3 text-brand-black">매 (Falcon)</h4>
                    <p className="text-sm text-slate-500 leading-relaxed">
                       로키가 매로 변신하여 하늘을 날듯, 
                       <strong>Twitter(X)</strong>에서는 짧고 빠르고 날카로운 문장으로 변신합니다.
                    </p>
                 </div>
                 <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:-translate-y-2 transition-transform duration-300">
                    <div className="text-4xl mb-4">🐴</div>
                    <h4 className="font-bold text-xl mb-3 text-brand-black">말 (Mare)</h4>
                    <p className="text-sm text-slate-500 leading-relaxed">
                       지치지 않고 달리는 말처럼, 
                       <strong>Blog</strong>에서는 긴 호흡으로 논리를 전개하며 독자를 설득합니다.
                    </p>
                 </div>
                 <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:-translate-y-2 transition-transform duration-300">
                    <div className="text-4xl mb-4">🐟</div>
                    <h4 className="font-bold text-xl mb-3 text-brand-black">연어 (Salmon)</h4>
                    <p className="text-sm text-slate-500 leading-relaxed">
                       흐름을 거스르는 연어처럼, 
                       <strong>LinkedIn</strong>에서는 통념을 깨는 인사이트로 전문성을 드러냅니다.
                    </p>
                 </div>
              </div>

              <p className="fluid-p text-slate-600 max-w-3xl mx-auto keep-all">
                 본질(Core Message)은 변하지 않습니다. 다만, 담기는 그릇에 맞춰 자유자재로 형태를 바꿀 뿐입니다. 
                 이것이 SEO-i가 제공하는 <strong>OSMU(One Source Multi Use)</strong>의 미학입니다.
              </p>
           </div>
        </section>

        {/* 5. Chapter 4: Silver Tongue (Conclusion) */}
        <section className="py-32 bg-brand-black text-white relative overflow-hidden">
           <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-white/5 rounded-full blur-[100px] pointer-events-none"></div>
           
           <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
              <div className="mb-10 text-6xl opacity-20 font-serif">❝</div>
              <h2 className="fluid-h2 font-extrabold mb-10 leading-tight text-balance keep-all">
                 결국, 세상을 움직이는 건<br/>
                 토르의 망치가 아니라<br/>
                 <span className="text-brand-sage">로키의 혀(Silver Tongue)</span>입니다.
              </h2>
              <p className="fluid-p text-slate-400 mb-16 leading-relaxed keep-all">
                 무력은 사람을 굴복시키지만, 언어는 사람을 매혹시킵니다.<br/>
                 우리는 당신이 가진 이야기의 힘을 믿습니다.<br/>
                 SEO-i는 당신의 이야기를 가장 매혹적인 언어로 번역하는, 
                 신화 속 최고의 언어술사가 되어드릴 것입니다.
              </p>

              <div className="flex flex-col sm:flex-row justify-center gap-6">
                 <Link to="/login" className="px-10 py-5 bg-brand-sage text-brand-black text-lg font-bold rounded-full hover:bg-white transition-all shadow-[0_0_20px_rgba(151,160,124,0.3)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)]">
                    나만의 '로키' 고용하기
                 </Link>
                 <Link to="/features" className="px-10 py-5 border border-white/20 text-white text-lg font-bold rounded-full hover:bg-white/10 transition-all">
                    기술적 원리 더 보기
                 </Link>
              </div>
           </div>
        </section>
      </main>
    </div>
  );
};
