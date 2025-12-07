
import React from 'react';

// 1. Hero Workspace Mockup (3D Tilt & Typing Effect)
export const HeroWorkspace = () => {
  return (
    <div className="relative mx-auto w-full max-w-5xl perspective-1000 group">
      {/* 3D Tilt Container */}
      <div className="relative bg-[#121212] rounded-t-2xl border border-white/10 shadow-2xl overflow-hidden transform transition-transform duration-700 hover:rotate-x-2">
        {/* Window Controls */}
        <div className="bg-[#1A1D21] px-4 py-3 flex items-center gap-2 border-b border-white/5">
          <div className="flex gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500/80"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500/80"></div>
            <div className="w-3 h-3 rounded-full bg-green-500/80"></div>
          </div>
          <div className="flex-1 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-black/30 rounded-full text-[10px] text-slate-400 font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse"></span>
              seo-i_studio_v2.0
            </div>
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex h-[320px] md:h-[450px] bg-[#0F1113]">
          {/* Sidebar Mockup */}
          <div className="w-16 md:w-64 border-r border-white/5 p-4 flex flex-col gap-4 hidden md:flex bg-[#16181A]">
            <div className="h-8 w-8 bg-brand-sage rounded-lg mb-4 flex items-center justify-center text-brand-black font-bold">S</div>
            <div className="space-y-3 opacity-50">
              <div className="h-2 w-12 bg-white/20 rounded"></div>
              <div className="h-8 w-full bg-white/5 rounded-lg border border-white/5"></div>
              <div className="h-8 w-full bg-white/5 rounded-lg border border-white/5"></div>
            </div>
            <div className="mt-auto space-y-3">
               <div className="h-20 w-full bg-brand-sage/5 rounded-xl border border-brand-sage/10 flex flex-col items-center justify-center text-white/20 text-xs gap-2">
                  <div className="w-8 h-8 rounded-full bg-brand-sage/20"></div>
                  <span>Thinking...</span>
               </div>
            </div>
          </div>

          {/* Main Editor */}
          <div className="flex-1 p-6 md:p-10 font-sans text-left relative overflow-hidden flex flex-col">
            <div className="max-w-3xl mx-auto w-full space-y-8">
              {/* Title */}
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                   <div className="h-5 bg-brand-sage/20 text-brand-sage text-[10px] font-bold px-2 py-0.5 rounded flex items-center border border-brand-sage/20">BLOG POST</div>
                   <div className="text-[10px] text-slate-500 font-mono">Last edited just now</div>
                </div>
                <h1 className="text-3xl md:text-5xl font-extrabold text-white/90 leading-tight">
                  AI와 인간의 공존: <span className="text-brand-sage">우리는 무엇을 남겨야 하는가?</span>
                </h1>
              </div>
              
              {/* Body Text with Typing Animation */}
              <div className="space-y-6">
                <div className="text-base md:text-lg text-slate-400 leading-relaxed font-light">
                  <p>기술이 고도화될수록 역설적으로 '결함'의 가치는 상승합니다.</p>
                  <p className="mt-4">
                    완벽한 문장은 누구나 만들 수 있습니다. 하지만 <span className="text-white border-b border-brand-sage/50 pb-0.5">떨림이 있는 문장</span>은 오직 인간(혹은 인간을 닮은 불완전한 지능)만이 가능합니다.
                  </p>
                  <div className="mt-6 pl-4 border-l-2 border-brand-sage text-slate-300 italic">
                     "우리의 목표는 정답을 맞히는 것이 아니라, 질문을 던지는 것이다."
                  </div>
                  <p className="mt-6 flex items-center gap-1 text-white">
                    결국 남는 것은 
                    <span className="inline-block w-0.5 h-5 bg-brand-sage animate-pulse ml-1"></span>
                  </p>
                </div>
              </div>
            </div>

            {/* Floating Context Toolbar */}
            <div className="absolute bottom-8 right-8 bg-[#1A1D21]/90 backdrop-blur-md border border-white/10 p-4 rounded-2xl shadow-2xl animate-[float_6s_ease-in-out_infinite] hidden md:block">
               <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-sage to-emerald-700 flex items-center justify-center text-white font-bold shadow-lg">L</div>
                  <div>
                     <div className="text-xs font-bold text-white">Loki Persona Active</div>
                     <div className="text-[10px] text-brand-sage font-mono">Variance Level: 82%</div>
                  </div>
               </div>
               <div className="h-1.5 w-40 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full w-[82%] bg-brand-sage shadow-[0_0_10px_#97A07C]"></div>
               </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Background Glow */}
      <div className="absolute -inset-4 bg-brand-sage/10 blur-[100px] -z-10 rounded-full opacity-50 pointer-events-none"></div>
    </div>
  );
};

// 2. DNA Analysis Dashboard (Dark Tech Style)
export const DnaAnalysisCard = () => {
  return (
    <div className="relative w-full max-w-md mx-auto md:mx-0 bg-[#151719] border border-white/10 rounded-[2rem] p-8 shadow-2xl overflow-hidden group hover:border-white/20 transition-colors">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div className="flex items-center gap-4">
           <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-2xl">🧬</div>
           <div>
              <h4 className="text-white font-bold text-base">Style DNA</h4>
              <p className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Fingerprint_ID: 8829</p>
           </div>
        </div>
        <div className="bg-green-500/10 text-green-400 text-[10px] font-bold px-2 py-1 rounded border border-green-500/20 animate-pulse">
           Analysis Complete
        </div>
      </div>

      {/* Metric Bars */}
      <div className="space-y-6 mb-8">
         {/* Param 1: Entropy */}
         <div className="group/bar">
            <div className="flex justify-between text-[11px] font-bold text-slate-400 uppercase mb-2">
               <span>Entropy (무질서도)</span>
               <span className="text-brand-sage group-hover/bar:text-white transition-colors">High (0.82)</span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
               <div className="h-full bg-gradient-to-r from-brand-sage/50 to-brand-sage w-[82%] shadow-[0_0_15px_rgba(151,160,124,0.3)] relative overflow-hidden">
                  <div className="absolute inset-0 bg-white/20 w-full h-full animate-[shimmer_2s_infinite] skew-x-12"></div>
               </div>
            </div>
         </div>
         {/* Param 2: Burstiness */}
         <div className="group/bar">
            <div className="flex justify-between text-[11px] font-bold text-slate-400 uppercase mb-2">
               <span>Burstiness (호흡 변화)</span>
               <span className="text-blue-400 group-hover/bar:text-white transition-colors">Dynamic</span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
               <div className="h-full bg-gradient-to-r from-blue-600 to-blue-400 w-[90%] shadow-[0_0_15px_rgba(59,130,246,0.3)] relative overflow-hidden">
                   <div className="absolute inset-0 bg-white/20 w-full h-full animate-[shimmer_2.5s_infinite] skew-x-12"></div>
               </div>
            </div>
         </div>
         {/* Param 3: Tone */}
         <div className="group/bar">
            <div className="flex justify-between text-[11px] font-bold text-slate-400 uppercase mb-2">
               <span>Human Quirks (불규칙성)</span>
               <span className="text-pink-400 group-hover/bar:text-white transition-colors">Detected</span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
               <div className="h-full bg-gradient-to-r from-pink-600 to-pink-400 w-[65%] shadow-[0_0_15px_rgba(236,72,153,0.3)] relative overflow-hidden">
                   <div className="absolute inset-0 bg-white/20 w-full h-full animate-[shimmer_3s_infinite] skew-x-12"></div>
               </div>
            </div>
         </div>
      </div>

      {/* Keywords Cloud */}
      <div className="flex flex-wrap gap-2 mb-6">
         <span className="text-[10px] px-3 py-1 bg-white/5 text-slate-300 rounded-full border border-white/5">#냉소적</span>
         <span className="text-[10px] px-3 py-1 bg-white/5 text-slate-300 rounded-full border border-white/5">#단문_위주</span>
         <span className="text-[10px] px-3 py-1 bg-white/5 text-slate-300 rounded-full border border-white/5">#구어체</span>
      </div>

      {/* AI Insight */}
      <div className="bg-[#0F1113] rounded-xl p-4 border border-white/5 relative">
         <div className="absolute -top-2 -left-2 bg-white text-black text-[9px] font-bold px-2 py-0.5 rounded shadow-sm">AI Insight</div>
         <p className="text-xs text-slate-400 leading-relaxed font-mono mt-1">
            "짧고 강렬한 문장 뒤에 긴 설명을 덧붙이는 패턴이 감지되었습니다. '설득형 스토리텔링' 모델을 적용합니다."
         </p>
      </div>
    </div>
  );
};

// 3. OSMU Transformation (Split View)
export const OsmuTransformer = () => {
  return (
    <div className="w-full grid md:grid-cols-[1fr_auto_1fr] gap-6 items-center">
       
       {/* Input: Raw Text */}
       <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 relative group hover:border-slate-300 transition-all h-full min-h-[300px] flex flex-col">
          <div className="flex items-center justify-between mb-6">
             <div className="text-[10px] font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">INPUT (Raw Draft)</div>
             <div className="w-2 h-2 rounded-full bg-slate-300"></div>
          </div>
          <div className="flex-1 text-sm md:text-base text-slate-600 leading-loose font-serif italic">
             <p>"...솔직히 말해서 완벽한 계획이란 건 없다고 생각해요. 일단 저지르고 수습하는 과정에서 배우는 게 진짜 아닌가? 우리 팀도 처음엔 다들 미쳤다고 했지만 결국 해냈잖아요..."</p>
          </div>
          <div className="mt-4 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
             <div className="h-full w-full bg-slate-300"></div>
          </div>
       </div>

       {/* Arrow Animation */}
       <div className="flex justify-center text-brand-sage text-2xl md:text-4xl animate-pulse md:rotate-0 rotate-90 my-2 md:my-0 drop-shadow-lg">
          ➜
       </div>

       {/* Output: Social Post */}
       <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden h-full min-h-[300px] flex flex-col transform hover:-translate-y-2 transition-transform duration-500 relative">
          {/* Platform Header */}
          <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
             <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 rounded-lg text-white flex items-center justify-center text-sm shadow-md">
                   <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
                </div>
                <div>
                   <div className="text-xs font-bold text-slate-800">Instagram</div>
                   <div className="text-[10px] text-slate-400">Visual Caption Mode</div>
                </div>
             </div>
             <div className="text-brand-sage">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="opacity-20"><circle cx="12" cy="12" r="10"/><path d="M16 12l-4-4-4 4"/></svg>
             </div>
          </div>
          
          {/* Content */}
          <div className="p-8 flex-1 bg-white flex flex-col">
             <p className="text-base font-bold text-brand-black mb-4">
                "완벽한 계획? 그런 건 없습니다. 🙅‍♂️"
             </p>
             <p className="text-sm text-slate-600 leading-relaxed mb-6 flex-1">
                일단 저지르고, 수습하며 배우는 것.<br/>
                그게 진짜 성장 아닐까요? 🌱<br/><br/>
                우리 팀이 '미쳤다'는 소리 듣다가<br/>
                결국 해낸 비결, 딱 3가지 정리했습니다.
             </p>
             <div className="flex gap-2 flex-wrap pt-4 border-t border-slate-50">
                <span className="text-[11px] text-blue-600 bg-blue-50 px-2 py-1 rounded">#스타트업</span>
                <span className="text-[11px] text-blue-600 bg-blue-50 px-2 py-1 rounded">#성장마인드셋</span>
                <span className="text-[11px] text-blue-600 bg-blue-50 px-2 py-1 rounded">#동기부여</span>
             </div>
          </div>
          
          {/* Badge */}
          <div className="absolute top-4 right-4 bg-brand-sage text-white text-[10px] font-bold px-2 py-1 rounded shadow-lg animate-bounce-subtle">
             Auto-Converted
          </div>
       </div>

    </div>
  );
};
