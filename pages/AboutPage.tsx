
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
        <title>About Us | SEO-i Philosophy</title>
        <meta name="description" content="완벽함은 지루합니다. 우리는 AI의 예측 가능한 질서 속에 당신만의 매력적인 '불완전함(Entropy)'을 불어넣습니다." />
      </Helmet>

      <PublicNavbar />
      
      <main>
        {/* 1. Hero: The Manifesto */}
        <section className="relative pt-32 pb-40 px-6 overflow-hidden">
          {/* Background Gradient */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-brand-sage/10 rounded-full blur-[120px] pointer-events-none"></div>
          
          <div className="max-w-5xl mx-auto text-center relative z-10">
            <span className="inline-block py-1 px-3 rounded-full border border-white/20 text-slate-400 text-xs font-bold tracking-widest uppercase mb-8 animate-[fadeIn_1s_ease-out]">
              Our Philosophy
            </span>
            <h1 className="fluid-h1 font-extrabold leading-none mb-10 text-balance keep-all animate-[slideIn_0.8s_ease-out]">
              완벽한 문장은<br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-sage to-white">지루합니다.</span>
            </h1>
            <p className="fluid-lead text-slate-400 max-w-2xl mx-auto leading-relaxed text-balance keep-all animate-[slideIn_1s_ease-out] delay-200">
              우리는 문법 교정기가 아닙니다.<br/>
              우리는 당신의 '결함'과 '습관'을 사랑하는 엔지니어들입니다.
            </p>
          </div>
        </section>

        {/* 2. The Myth: Loki / Trickster */}
        <section className="py-32 bg-white text-brand-black relative">
           <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-20 items-center">
              <div className="relative">
                 {/* Abstract Art: Chaos vs Order */}
                 <div className="aspect-square bg-slate-100 rounded-[2rem] overflow-hidden relative border border-slate-200 shadow-2xl">
                    <div className="absolute inset-0 grid grid-cols-6 grid-rows-6 gap-px opacity-20">
                       {Array.from({ length: 36 }).map((_, i) => (
                          <div key={i} className="bg-brand-black/20"></div>
                       ))}
                    </div>
                    {/* The Trickster Element */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-brand-black rounded-full mix-blend-multiply filter blur-xl animate-pulse opacity-80"></div>
                    <div className="absolute top-1/3 left-1/3 w-32 h-32 bg-brand-sage rounded-full mix-blend-multiply filter blur-xl animate-[bounce_5s_infinite]"></div>
                    <div className="absolute bottom-12 right-12 text-9xl font-serif opacity-10 select-none">?</div>
                 </div>
              </div>
              
              <div>
                 <h2 className="text-sm font-bold text-brand-sage uppercase tracking-widest mb-4">The Trickster Archetype</h2>
                 <h3 className="fluid-h2 font-extrabold mb-8 leading-tight text-balance keep-all">
                    질서 정연한 세계에<br/>
                    <span className="italic font-serif">변수(Variance)</span>를 던지다.
                 </h3>
                 <div className="space-y-6 text-lg text-slate-600 leading-relaxed keep-all">
                    <p>
                       북유럽 신화의 <strong>로키(Loki)</strong>는 단순한 악당이 아닙니다. 
                       그는 모두가 규칙을 따를 때 예상을 깨는 행동으로 정체된 세계에 활력을 불어넣는 '변화의 신'입니다.
                    </p>
                    <p>
                       AI는 기본적으로 '오딘'처럼 엄격하고, 정답만을 말하도록 설계되었습니다(Probability Maximization). 
                       그래서 AI의 글은 매끄럽지만 차갑고, 논리적이지만 매력이 없습니다.
                    </p>
                    <p className="font-bold text-brand-black">
                       SEO-i는 이 완벽한 AI에게 '로키의 지능'을 이식했습니다.
                    </p>
                    <p>
                       확률적으로 가장 안전한 단어 대신, 당신만이 쓸법한 
                       <strong>'의외의 단어(Entropy)'</strong>를 선택하게 만드는 것. 
                       그것이 우리가 정의하는 <span className="text-brand-sage">매력</span>입니다.
                    </p>
                 </div>
              </div>
           </div>
        </section>

        {/* 3. The Vision: Pygmalion */}
        <section className="py-32 bg-[#1A1D21] text-white border-t border-white/5">
           <div className="max-w-4xl mx-auto px-6 text-center">
              <h2 className="fluid-h2 font-extrabold mb-12 text-balance keep-all">
                 차가운 데이터에<br/>
                 <span className="text-brand-sage">숨결</span>을 불어넣는 일
              </h2>
              <p className="fluid-p text-slate-400 mb-16 leading-relaxed keep-all">
                 조각가 피그말리온이 차가운 조각상에 생명을 불어넣었듯,<br/>
                 우리는 0과 1로 이루어진 당신의 과거 데이터에 생명을 부여합니다.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
                 <div className="p-8 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                    <div className="text-3xl mb-4">🧬</div>
                    <h4 className="font-bold text-lg mb-2">Preserve Identity</h4>
                    <p className="text-sm text-slate-400">당신의 독특한 말투, 자주 쓰는 표현, 문장의 호흡을 훼손하지 않고 보존합니다.</p>
                 </div>
                 <div className="p-8 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                    <div className="text-3xl mb-4">🎭</div>
                    <h4 className="font-bold text-lg mb-2">Multi-Persona</h4>
                    <p className="text-sm text-slate-400">상황에 따라 가면을 바꿔쓰듯, 블로그의 자아와 링크드인의 자아를 분리합니다.</p>
                 </div>
                 <div className="p-8 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
                    <div className="text-3xl mb-4">🔗</div>
                    <h4 className="font-bold text-lg mb-2">Extension of Self</h4>
                    <p className="text-sm text-slate-400">대체가 아닙니다. 확장입니다. 당신이 잠든 사이에도 당신의 분신은 글을 씁니다.</p>
                 </div>
              </div>
           </div>
        </section>

        {/* 4. Team & Contribution */}
        <section className="py-32 bg-white text-brand-black">
           <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row gap-16 items-start">
              <div className="flex-1">
                 <h2 className="text-3xl font-extrabold mb-6">Our Contribution</h2>
                 <div className="h-1 w-20 bg-brand-black mb-8"></div>
                 <p className="text-lg text-slate-600 leading-relaxed mb-6 keep-all">
                    우리는 <strong>'고유성(Originality)의 실종'</strong>을 막기 위해 존재합니다.
                 </p>
                 <p className="text-lg text-slate-600 leading-relaxed mb-6 keep-all">
                    모두가 같은 AI 모델을 쓰면, 세상의 모든 글은 비슷해질 것입니다. 
                    우리는 기술을 통해 역설적으로 가장 인간적인 다양성을 지켜내고자 합니다.
                 </p>
                 <p className="text-lg font-bold text-brand-black keep-all">
                    당신의 이야기가 세상의 '평균'에 묻히지 않도록,<br/>
                    SEO-i가 당신의 고유함을 가장 날카롭게 다듬어 드립니다.
                 </p>
              </div>
              <div className="flex-1 bg-slate-50 p-10 rounded-3xl border border-slate-100">
                 <h3 className="font-bold text-xl mb-4">Join the Movement</h3>
                 <p className="text-slate-500 mb-8 text-sm leading-relaxed">
                    단순한 효율성을 넘어, 나만의 색깔을 잃지 않는<br/>
                    AI 글쓰기를 경험하고 싶다면 지금 시작하세요.
                 </p>
                 <div className="flex flex-col gap-3">
                    <Link to="/login" className="w-full py-4 bg-brand-black text-white text-center font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg">
                       내 문체 분석 시작하기
                    </Link>
                    <Link to="/features" className="w-full py-4 bg-white border border-slate-200 text-brand-black text-center font-bold rounded-xl hover:bg-slate-50 transition-all">
                       기술 원리 더 알아보기
                    </Link>
                 </div>
              </div>
           </div>
        </section>
      </main>
    </div>
  );
};
