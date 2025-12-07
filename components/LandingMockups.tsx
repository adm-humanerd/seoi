
import React from 'react';

// 1. Hero Workspace Mockup (3D Tilt & Typing Effect)
export const HeroWorkspace = () => {
  return (
    <div className="relative mx-auto w-full max-w-5xl perspective-1000 group">
      {/* 3D Tilt Container */}
      <div className="relative bg-brand-black/90 rounded-t-2xl border border-white/10 shadow-2xl overflow-hidden transform transition-transform duration-700 hover:rotate-x-2 p-1">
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
        <div className="flex h-[300px] md:h-[400px] bg-[#0F1113]">
          {/* Sidebar Mockup */}
          <div className="w-16 md:w-64 border-r border-white/5 p-4 flex flex-col gap-4 hidden md:flex">
            <div className="h-8 w-8 bg-brand-sage rounded-lg mb-4"></div>
            <div className="space-y-2">
              <div className="h-8 w-full bg-white/5 rounded-lg"></div>
              <div className="h-8 w-3/4 bg-white/5 rounded-lg"></div>
              <div className="h-8 w-5/6 bg-white/5 rounded-lg"></div>
            </div>
            <div className="mt-auto h-20 w-full bg-white/5 rounded-xl border border-dashed border-white/10 flex items-center justify-center text-white/20 text-xs">
              Knowledge Base
            </div>
          </div>

          {/* Main Editor */}
          <div className="flex-1 p-6 md:p-10 font-sans text-left relative overflow-hidden">
            <div className="max-w-2xl mx-auto space-y-6">
              {/* Title */}
              <div className="space-y-2">
                <div className="h-4 w-12 bg-brand-sage/20 text-brand-sage text-[10px] font-bold px-2 py-0.5 rounded flex items-center">TOPIC</div>
                <h1 className="text-2xl md:text-4xl font-extrabold text-white/90 leading-tight">
                  AI와 인간의 공존: <span className="text-brand-sage">우리는 무엇을 남겨야 하는가?</span>
                </h1>
              </div>
              
              {/* Body Text with Typing Animation */}
              <div className="space-y-4">
                <div className="text-base md:text-lg text-slate-400 leading-relaxed">
                  <p>기술이 고도화될수록 역설적으로 '결함'의 가치는 상승합니다.</p>
                  <p className="mt-4">
                    완벽한 문장은 누구나 만들 수 있습니다. 하지만 <span className="text-white border-b border-brand-sage/50">떨림이 있는 문장</span>은 오직 인간(혹은 인간을 닮은 불완전한 지능)만이 가능합니다.
                  </p>
                  <p className="mt-4 flex items-center gap-1 text-white">
                    우리의 목표는 정답을 맞히는 것이 아니라, 
                    <span className="inline-block w-0.5 h-5 bg-brand-sage animate-blink ml-1"></span>
                  </p>
                </div>
              </div>
            </div>

            {/* Floating Context Toolbar */}
            <div className="absolute bottom-8 right-8 bg-white/10 backdrop-blur-md border border-white/10 p-4 rounded-xl shadow-2xl animate-[float_4s_ease-in-out_infinite]">
               <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 rounded-full bg-brand-sage flex items-center justify-center text-black font-bold">L</div>
                  <div>
                     <div className="text-xs font-bold text-white">Loki Persona Active</div>
                     <div className="text-[10px] text-brand-sage">Variance Level: High</div>
                  </div>
               </div>
               <div className="h-1 w-32 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full w-3/4 bg-brand-sage"></div>
               </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Background Glow */}
      <div className="absolute -inset-4 bg-brand-sage/20 blur-3xl -z-10 rounded-full opacity-50 pointer-events-none"></div>
    </div>
  );
};

// 2. DNA Analysis Dashboard (Dark Tech Style)
export const DnaAnalysisCard = () => {
  return (
    <div className="relative max-w-sm mx-auto md:mx-0 bg-[#1A1D21] border border-white/10 rounded-3xl p-6 shadow-2xl overflow-hidden group">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-3">
           <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-sage to-emerald-800 flex items-center justify-center text-white font-bold">DNA</div>
           <div>
              <h4 className="text-white font-bold text-sm">Style Analysis</h4>
              <p className="text-[10px] text-slate-400 font-mono">ID: USER_8829_KR</p>
           </div>
        </div>
        <div className="animate-pulse">
           <div className="w-2 h-2 bg-green-500 rounded-full"></div>
        </div>
      </div>

      {/* Radar/Param Chart Visualization */}
      <div className="space-y-5 mb-6">
         {/* Param 1: Entropy */}
         <div>
            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase mb-1">
               <span>Entropy (무질서도)</span>
               <span className="text-brand-sage">High (0.82)</span>
            </div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
               <div className="h-full bg-brand-sage w-[82%] shadow-[0_0_10px_#97A07C]"></div>
            </div>
         </div>
         {/* Param 2: Burstiness */}
         <div>
            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase mb-1">
               <span>Burstiness (호흡 변화)</span>
               <span className="text-blue-400">Dynamic</span>
            </div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
               <div className="h-full bg-blue-500 w-[90%] shadow-[0_0_10px_#3b82f6]"></div>
            </div>
         </div>
         {/* Param 3: Tone */}
         <div>
            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase mb-1">
               <span>Tone (어조)</span>
               <span className="text-pink-400">Cynical & Witty</span>
            </div>
            <div className="flex gap-1 mt-1">
               <span className="text-[9px] px-2 py-0.5 bg-pink-500/20 text-pink-300 rounded border border-pink-500/30">냉소적</span>
               <span className="text-[9px] px-2 py-0.5 bg-purple-500/20 text-purple-300 rounded border border-purple-500/30">위트</span>
               <span className="text-[9px] px-2 py-0.5 bg-slate-500/20 text-slate-300 rounded border border-slate-500/30">단호함</span>
            </div>
         </div>
      </div>

      {/* AI Comment */}
      <div className="bg-white/5 rounded-xl p-4 border border-white/5 relative">
         <div className="absolute -top-2 -left-2 bg-brand-black text-[10px] font-bold text-slate-500 px-2 py-0.5 rounded border border-white/10">Insight</div>
         <p className="text-xs text-slate-300 leading-relaxed font-mono mt-1">
            "Detected a pattern of short, punchy sentences followed by detailed explanations. Optimizing output for 'Persuasive Storytelling' mode."
         </p>
      </div>
    </div>
  );
};

// 3. OSMU Transformation (Split View)
export const OsmuTransformer = () => {
  return (
    <div className="max-w-4xl mx-auto grid md:grid-cols-[1fr_auto_1fr] gap-4 items-center">
       
       {/* Input: Raw Text */}
       <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 relative group hover:border-brand-sage/50 transition-colors h-full flex flex-col">
          <div className="absolute top-4 left-4 text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">INPUT (Raw)</div>
          <div className="mt-6 text-sm text-slate-600 leading-relaxed font-serif">
             <p>"...솔직히 말해서 완벽한 계획이란 건 없다고 생각해요. 일단 저지르고 수습하는 과정에서 배우는 게 진짜 아닌가? 우리 팀도 처음엔 다들 미쳤다고 했지만 결국 해냈잖아요..."</p>
          </div>
       </div>

       {/* Arrow Animation */}
       <div className="flex justify-center text-brand-sage text-2xl animate-pulse md:rotate-0 rotate-90 my-2 md:my-0">
          ➜
       </div>

       {/* Output: Social Post */}
       <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-0 overflow-hidden h-full flex flex-col transform hover:-translate-y-1 transition-transform duration-300">
          {/* Header */}
          <div className="bg-slate-50 px-4 py-3 border-b border-slate-100 flex items-center gap-2">
             <div className="w-6 h-6 bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 rounded-lg text-white flex items-center justify-center text-xs">
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
             </div>
             <span className="text-xs font-bold text-slate-700">Instagram Optimized</span>
          </div>
          {/* Content */}
          <div className="p-5 flex-1 bg-white">
             <p className="text-sm font-bold text-brand-black mb-2">
                "완벽한 계획? 그런 건 없습니다. 🙅‍♂️"
             </p>
             <p className="text-xs text-slate-600 leading-relaxed mb-4">
                일단 저지르고, 수습하며 배우는 것.<br/>
                그게 진짜 성장 아닐까요? 🌱<br/><br/>
                우리 팀이 '미쳤다'는 소리 듣다가<br/>
                결국 해낸 비결, 딱 3가지 정리했습니다.
             </p>
             <div className="flex gap-1 flex-wrap">
                <span className="text-[10px] text-blue-500">#스타트업</span>
                <span className="text-[10px] text-blue-500">#성장마인드셋</span>
                <span className="text-[10px] text-blue-500">#동기부여</span>
             </div>
          </div>
       </div>

    </div>
  );
};
