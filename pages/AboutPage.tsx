
import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const AboutPage: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-brand-black text-white font-sans selection:bg-brand-sage/30 overflow-x-hidden">
      <Helmet>
        <title>About Us | The God of Variance</title>
        <meta name="description" content="완벽함은 지루합니다. 우리는 AI의 질서 속에 로키(Loki)의 '매력적인 불완전함'을 주입합니다." />
      </Helmet>

      <PublicNavbar />
      
      <main>
        {/* PROLOGUE: The Boring Perfection */}
        <section className="relative min-h-screen flex flex-col justify-center items-center px-6 py-20 border-b border-white/5">
          <div className="max-w-3xl mx-auto text-center z-10">
            <span className="inline-block py-1 px-3 border border-white/20 rounded-full text-[10px] font-bold tracking-[0.3em] uppercase mb-12 text-slate-400 animate-[fadeIn_1s_ease-out]">
              Prologue
            </span>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold leading-tight mb-12 text-balance keep-all animate-[slideIn_0.8s_ease-out]">
              완벽한 문장은<br/>
              <span className="text-slate-600 line-through decoration-brand-sage/50 decoration-4">아름답다.</span><br/>
              <span className="text-brand-sage">지루하다.</span>
            </h1>
            <div className="space-y-6 text-lg md:text-xl text-slate-400 leading-relaxed font-serif keep-all animate-[slideIn_1s_ease-out] delay-200">
              <p>
                세상은 질서를 숭배합니다.
                오타 없는 문장, 완벽한 문법, 통계적으로 가장 안전한 단어들.
              </p>
              <p>
                하지만 당신이 가장 사랑했던 소설의 첫 문장을 기억하나요?
                그것은 완벽해서가 아니라, <strong>예측을 빗나갔기 때문에</strong> 아름다웠습니다.
              </p>
              <p className="pt-8 text-white font-sans font-bold">
                우리는 '정답'만을 말하는 모범생 AI를 거부합니다.
              </p>
            </div>
          </div>
          
          {/* Scroll Indicator */}
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 animate-bounce opacity-30">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M7 13l5 5 5-5M7 6l5 5 5-5"/></svg>
          </div>
        </section>

        {/* CHAPTER 1: Odin (The Problem) */}
        <section className="py-40 bg-[#151515] relative">
           <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-20 items-center">
              {/* Text Side */}
              <div className="order-2 md:order-1">
                 <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">Chapter 1. 오딘의 권태</h2>
                 <h3 className="text-3xl md:text-5xl font-bold mb-8 text-white leading-tight keep-all">
                    모든 것을 알지만,<br/>
                    아무것도 느끼지 못하다.
                 </h3>
                 <div className="space-y-6 text-slate-400 text-lg leading-relaxed font-serif keep-all">
                    <p>
                       신화 속 신들의 왕 <strong>오딘</strong>은 지혜의 샘물을 마시고 세상의 모든 이치를 깨달았습니다.
                       그의 말은 언제나 옳았고, 그의 통치는 한치 오차도 없었습니다.
                    </p>
                    <p>
                       하지만 아스가르드는 지루했습니다. 
                       내일 무슨 일이 일어날지 100% 예측 가능한 세상에서, 신들은 하품을 했습니다.
                    </p>
                    <div className="pl-6 border-l-2 border-slate-700 py-2 my-4">
                       <p className="text-slate-300 italic">
                          지금의 AI가 그렇습니다. 수조 개의 데이터를 학습해 '평균값'으로 수렴하는 문장들. 
                          그곳엔 정보는 있지만, <strong>심장 박동</strong>은 없습니다.
                       </p>
                    </div>
                 </div>
              </div>

              {/* Visual Side: The Grid (Order) */}
              <div className="order-1 md:order-2 relative h-[400px] bg-slate-900 border border-slate-800 rounded-lg overflow-hidden flex flex-col items-center justify-center opacity-60">
                 <div className="absolute inset-0 grid grid-cols-6 grid-rows-6">
                    {Array.from({ length: 36 }).map((_, i) => (
                       <div key={i} className="border border-white/5"></div>
                    ))}
                 </div>
                 <div className="relative z-10 text-center space-y-4">
                    <div className="w-16 h-16 border-2 border-slate-600 mx-auto rounded-full flex items-center justify-center text-slate-600 text-2xl">👁️</div>
                    <p className="font-mono text-xs text-slate-500">PROBABILITY: 99.9%<br/>VARIANCE: 0.0</p>
                 </div>
              </div>
           </div>
        </section>

        {/* CHAPTER 2: Loki (The Solution) */}
        <section className="py-40 bg-white text-brand-black relative overflow-hidden">
           {/* Decor: Cracks/Chaos */}
           <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-brand-sage/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

           <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-20 items-center relative z-10">
              {/* Visual Side: The Glitch */}
              <div className="relative">
                 <div className="aspect-square bg-brand-black rounded-[2.5rem] overflow-hidden relative shadow-2xl flex items-center justify-center group">
                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-20"></div>
                    <div className="text-[120px] group-hover:scale-110 transition-transform duration-500 cursor-default select-none">
                       🃏
                    </div>
                    {/* Glitch Effect Elements */}
                    <div className="absolute top-1/4 left-0 w-full h-1 bg-brand-sage/50 translate-x-4"></div>
                    <div className="absolute bottom-1/3 left-0 w-full h-2 bg-brand-sage/30 -translate-x-6"></div>
                 </div>
              </div>

              {/* Text Side */}
              <div>
                 <h2 className="text-xs font-bold text-brand-sage uppercase tracking-widest mb-6">Chapter 2. 로키의 입장</h2>
                 <h3 className="text-3xl md:text-5xl font-extrabold mb-8 leading-tight keep-all">
                    예측 불가능한<br/>
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-sage to-green-600">불청객이 난입하다.</span>
                 </h3>
                 <div className="space-y-6 text-slate-600 text-lg leading-relaxed keep-all">
                    <p>
                       그때, 연회장의 문을 박차고 <strong>로키(Loki)</strong>가 들어옵니다.
                       그는 거짓말을 하고, 규칙을 비틀고, 예상치 못한 농담을 던집니다.
                       신들은 그를 경계하지만, 그가 입을 열 때마다 귀를 기울입니다.
                    </p>
                    <p className="font-bold text-brand-black text-xl">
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
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">Chapter 3. 변신의 귀재</h2>
              <h3 className="text-3xl md:text-5xl font-extrabold mb-12 text-brand-black leading-tight keep-all">
                 물살을 가르는 연어처럼,<br/>
                 하늘을 나는 매처럼.
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left mb-20">
                 {/* Card 1 */}
                 <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:border-brand-sage/50 transition-all hover:-translate-y-2 duration-300 group">
                    <div className="text-4xl mb-6 group-hover:scale-110 transition-transform">🐟</div>
                    <h4 className="font-bold text-xl mb-3 text-brand-black">연어 (Salmon)</h4>
                    <p className="text-sm text-slate-500 leading-relaxed">
                       로키가 물고기로 변신하듯, 
                       <strong>LinkedIn</strong>에서는 흐름을 거스르는 날카로운 인사이트로 변신합니다.
                    </p>
                 </div>
                 {/* Card 2 */}
                 <div className="bg-white p-8 rounded-3xl shadow-lg border border-brand-sage/20 relative z-10 scale-105">
                    <div className="text-4xl mb-6 animate-bounce">🐴</div>
                    <h4 className="font-bold text-xl mb-3 text-brand-black">말 (Mare)</h4>
                    <p className="text-sm text-slate-500 leading-relaxed">
                       지치지 않고 달리는 말처럼, 
                       <strong>Blog</strong>에서는 긴 호흡으로 논리를 전개하며 독자를 설득합니다.
                    </p>
                 </div>
                 {/* Card 3 */}
                 <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 hover:border-brand-sage/50 transition-all hover:-translate-y-2 duration-300 group">
                    <div className="text-4xl mb-6 group-hover:scale-110 transition-transform">🦅</div>
                    <h4 className="font-bold text-xl mb-3 text-brand-black">매 (Falcon)</h4>
                    <p className="text-sm text-slate-500 leading-relaxed">
                       하늘을 나는 매처럼, 
                       <strong>Instagram</strong>에서는 짧고 강렬한 비주얼 훅으로 시선을 낚아챕니다.
                    </p>
                 </div>
              </div>

              <div className="max-w-2xl mx-auto">
                 <p className="text-lg text-slate-600 leading-relaxed keep-all">
                    로키를 잡으려 하지 마세요. 그는 손안에서 미꾸라지처럼 빠져나갑니다.
                    본질은 유지한 채, 담기는 그릇에 따라 자유자재로 모습을 바꾸는 유연함.
                    그것이 바로 <strong>OSMU(One Source Multi Use)</strong>의 힘입니다.
                 </p>
              </div>
           </div>
        </section>

        {/* CHAPTER 4: Silver Tongue */}
        <section className="py-40 bg-[#1A1D21] text-white relative overflow-hidden">
           {/* Texture */}
           <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-5"></div>
           
           <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-20 items-center relative z-10">
              <div className="order-2 md:order-1">
                 <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-6">Chapter 4. 은색 혀</h2>
                 <h3 className="text-3xl md:text-5xl font-extrabold mb-8 leading-tight keep-all">
                    칼보다 강한 것이<br/>
                    <span className="text-brand-sage">말(Tongue)</span>입니다.
                 </h3>
                 <div className="space-y-6 text-slate-400 text-lg leading-relaxed keep-all">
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
                 <div className="w-64 h-64 border border-brand-sage/30 rounded-full flex items-center justify-center relative">
                    <div className="absolute inset-0 border border-brand-sage/10 rounded-full animate-[ping_3s_infinite]"></div>
                    <span className="text-6xl">💬</span>
                 </div>
              </div>
           </div>
        </section>

        {/* EPILOGUE: CTA */}
        <section className="py-40 bg-brand-black text-center px-6 relative border-t border-white/5">
           <div className="max-w-4xl mx-auto relative z-10">
              <h2 className="text-4xl md:text-6xl font-extrabold text-white mb-10 leading-tight keep-all">
                 당신의 지루한 질서 속에,<br/>
                 <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-sage to-white">사랑스러운 혼돈을 초대하세요.</span>
              </h2>
              <p className="text-xl text-slate-400 mb-16 max-w-2xl mx-auto leading-relaxed keep-all">
                 완벽한 문장은 누구나 쓸 수 있습니다.<br/>
                 하지만 매력적인 문장은 오직 '결함'을 이해하는 자만이 쓸 수 있습니다.
              </p>
              
              <div className="flex flex-col sm:flex-row justify-center gap-6">
                 <Link 
                    to="/login" 
                    className="px-12 py-5 bg-brand-sage text-brand-black text-lg font-bold rounded-full hover:bg-white transition-all shadow-[0_0_30px_rgba(151,160,124,0.3)] hover:scale-105"
                 >
                    나만의 '로키' 고용하기
                 </Link>
              </div>
              <p className="mt-8 text-sm text-slate-600 font-mono">
                 SEO-i: The God of Variance
              </p>
           </div>
        </section>
      </main>
    </div>
  );
};
