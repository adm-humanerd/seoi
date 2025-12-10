
import React from 'react';

// 1. Hero Workspace Mockup (Real ContentGenerator UI Replica)
export const HeroWorkspace = () => {
  return (
    <div className="relative mx-auto w-full max-w-5xl perspective-1000 group px-2 md:px-0">
      {/* Container matching ContentGenerator.tsx layout style */}
      <div className="relative bg-white rounded-[1.5rem] border border-slate-200 shadow-2xl overflow-hidden transform transition-transform duration-700 hover:rotate-x-1 flex flex-col h-[450px] md:h-[600px]">
        
        {/* Editor Header (Replicating ContentGenerator.tsx) */}
        <div className="flex-shrink-0 bg-white/80 backdrop-blur-md border-b border-slate-100 flex justify-between items-start px-5 py-4 md:px-6 md:py-5 z-20">
           <div className="flex-1 w-full max-w-2xl">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-2">
                 TOPIC
              </div>
              <div className="text-xl md:text-3xl font-extrabold text-brand-black tracking-tight leading-tight break-keep">
                 AI 시대, 우리는 <span className="text-brand-sage decoration-brand-sage/30 underline underline-offset-4 inline-block">무엇을 남겨야 하는가?</span>
              </div>
           </div>
           
           {/* Toolbar Actions (Visual only) */}
           <div className="hidden md:flex items-center gap-2">
              <button className="p-2 rounded-xl text-slate-400 hover:bg-slate-50 transition-all flex items-center gap-1 font-bold text-xs">
                 <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
                 New
              </button>
              <div className="h-4 w-px bg-slate-200 mx-1"></div>
              <button className="text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 bg-white border border-slate-200 text-slate-500">
                 <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                 Learn
              </button>
              <button className="bg-brand-black text-white text-xs font-bold px-4 py-2 rounded-lg shadow-lg hover:scale-105 transition-transform flex items-center gap-2">
                 Save
              </button>
              <button className="bg-brand-sage/10 text-brand-sage text-xs font-bold px-3 py-1.5 rounded-lg hover:bg-brand-sage hover:text-white transition-all flex items-center gap-1">
                 <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path><path d="m21 2-2 2 4 4"/></svg>
                 Convert
              </button>
           </div>
        </div>

        {/* Editor Body */}
        <div className="flex-1 p-6 md:px-12 md:py-10 overflow-hidden relative bg-white">
           <div className="max-w-3xl mx-auto space-y-6 md:space-y-8">
              {/* Tiptap Editor Simulation */}
              <div className="prose prose-base md:prose-lg max-w-none text-slate-600 leading-relaxed space-y-4 md:space-y-6">
                 <p className="animate-[fadeIn_0.5s_ease-out] keep-all">
                    기술이 고도화될수록 역설적으로 <strong className="text-brand-black font-bold bg-brand-sage/10 px-1 rounded">결함(Imperfection)</strong>의 가치는 상승합니다. 
                    완벽한 문장은 누구나 만들 수 있습니다. 하지만 '떨림'이 있는 문장은 오직 인간, 혹은 인간을 닮은 불완전한 지능만이 가능합니다.
                 </p>
                 
                 <h2 className="text-lg md:text-xl font-bold text-brand-black pt-2 md:pt-4">
                    1. 예측 불가능성의 미학
                 </h2>
                 
                 <p className="keep-all">
                    우리의 목표는 정답을 맞히는 것이 아니라, 질문을 던지는 것입니다. 
                    SEO-i는 확률적으로 가장 안전한 단어 대신, 당신만이 선택할 법한 <span className="border-b-2 border-brand-sage/50">의외의 단어</span>를 찾아냅니다.
                 </p>

                 {/* Typing Cursor Effect */}
                 <p className="flex items-center text-brand-black font-medium">
                    결국 남는 것은 이야기입니
                    <span className="inline-block w-0.5 h-5 bg-brand-sage animate-pulse ml-0.5"></span>
                 </p>
              </div>
           </div>
        </div>
      </div>
      
      {/* Background Glow */}
      <div className="absolute -inset-4 bg-brand-sage/20 blur-[80px] -z-10 rounded-full opacity-60 pointer-events-none"></div>
    </div>
  );
};

// 2. DNA Analysis Card (Real StyleAnalysis UI)
export const DnaAnalysisCard = () => {
  return (
    <div className="relative w-full max-w-md mx-auto md:mx-0 bg-[#1A1D21] border border-white/5 rounded-[2rem] shadow-2xl overflow-hidden group hover:border-brand-sage/30 transition-colors h-[500px] flex flex-col">
      {/* Decor */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-brand-sage rounded-full opacity-5 blur-[80px] pointer-events-none"></div>
      
      {/* Header */}
      <div className="p-6 border-b border-white/5 flex items-center gap-4 bg-white/[0.02]">
         <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-sage to-emerald-800 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-brand-sage/20">
            Me
         </div>
         <div>
            <h4 className="text-white font-bold text-lg">My Persona DNA</h4>
            <div className="flex items-center gap-2 mt-1">
               <span className="w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_8px_#4ade80]"></span>
               <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Analysis Active</span>
            </div>
         </div>
      </div>

      {/* Body */}
      <div className="p-6 flex-1 flex flex-col gap-6 overflow-hidden">
         {/* Executive Summary */}
         <div className="bg-white/5 rounded-xl p-4 border border-white/5 backdrop-blur-sm">
            <div className="text-[10px] font-bold text-brand-sage uppercase tracking-widest mb-2">Executive Summary</div>
            <p className="text-sm text-slate-300 font-serif italic leading-relaxed">
               "냉소적이지만 따뜻한 유머가 섞여 있습니다. 단문 위주의 빠른 호흡을 선호하며, '솔직히', '결국' 같은 접속사를 자주 사용하여 독자의 공감을 유도합니다."
            </p>
         </div>

         {/* Trait Bars (Real Component Design) */}
         <div className="space-y-4">
            <div>
               <div className="flex justify-between text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1.5">
                  <span>Logical</span>
                  <span className="text-white">Tone</span>
                  <span>Emotional</span>
               </div>
               <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden relative">
                  <div className="absolute top-0 bottom-0 left-[70%] w-2 h-full bg-brand-sage rounded-full shadow-[0_0_10px_currentColor] z-10"></div>
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-brand-sage/20 to-transparent translate-x-[20%]"></div>
               </div>
            </div>
            
            <div>
               <div className="flex justify-between text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1.5">
                  <span>Casual</span>
                  <span className="text-white">Formality</span>
                  <span>Formal</span>
               </div>
               <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden relative">
                  <div className="absolute top-0 bottom-0 left-[30%] w-2 h-full bg-indigo-500 rounded-full shadow-[0_0_10px_currentColor] z-10"></div>
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-indigo-500/20 to-transparent -translate-x-[20%]"></div>
               </div>
            </div>
         </div>

         {/* Keywords */}
         <div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Signature Keywords</div>
            <div className="flex flex-wrap gap-2">
               {['#인사이트', '#솔직히', '#성장', '#본질'].map((k, i) => (
                  <span key={i} className="px-3 py-1.5 bg-white/5 border border-white/5 rounded-full text-xs text-slate-300">
                     {k}
                  </span>
               ))}
            </div>
         </div>
      </div>
    </div>
  );
};

// 3. OSMU Transformer (Real OsmuPage UI)
export const OsmuTransformer = () => {
  return (
    <div className="w-full relative">
       <div className="grid md:grid-cols-[1fr_auto_1fr] gap-6 items-center">
          
          {/* Card 1: Input (Source) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm h-[320px] flex flex-col relative group hover:border-slate-300 transition-all">
             <div className="flex items-center gap-2 mb-4 pb-4 border-b border-slate-100">
                <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center text-xs font-bold">1</div>
                <span className="text-sm font-bold text-slate-700">Source (Blog Draft)</span>
             </div>
             <div className="flex-1 relative overflow-hidden">
                <div className="text-sm text-slate-500 leading-relaxed font-serif italic p-2">
                   "...솔직히 말해서 완벽한 계획이란 건 없다고 생각해요. 일단 저지르고 수습하는 과정에서 배우는 게 진짜 아닌가? 우리 팀도 처음엔 다들 미쳤다고 했지만..."
                </div>
                <div className="absolute bottom-0 left-0 w-full h-16 bg-gradient-to-t from-white to-transparent"></div>
             </div>
          </div>

          {/* Center: Controls */}
          <div className="flex flex-col items-center gap-2 z-10">
             <div className="w-12 h-12 bg-white rounded-full border border-slate-200 shadow-lg flex items-center justify-center text-xl animate-pulse">
                ✨
             </div>
             <div className="bg-brand-black text-white text-[10px] font-bold px-3 py-1 rounded-full shadow-md">
                Converting...
             </div>
          </div>

          {/* Card 2: Output (Result) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl h-[320px] flex flex-col relative overflow-hidden transform hover:-translate-y-2 transition-transform duration-500">
             {/* Platform Header */}
             <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                <div className="flex items-center gap-2">
                   <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500 text-white flex items-center justify-center text-[10px] shadow-sm">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
                   </div>
                   <span className="text-xs font-bold text-slate-800">Instagram</span>
                </div>
                <div className="w-2 h-2 rounded-full bg-brand-sage"></div>
             </div>
             
             {/* Result Content */}
             <div className="p-6 flex-1 flex flex-col">
                <p className="text-sm font-bold text-brand-black mb-3">
                   "완벽한 계획? 그런 건 없습니다. 🙅‍♂️"
                </p>
                <div className="space-y-2 text-xs text-slate-600 mb-4 flex-1">
                   <p className="flex gap-2"><span className="text-brand-sage">✔</span> 일단 저지르고 수습하기</p>
                   <p className="flex gap-2"><span className="text-brand-sage">✔</span> 깨지면서 배우는 게 진짜 성장</p>
                   <p className="flex gap-2"><span className="text-brand-sage">✔</span> 우리 팀이 증명했습니다</p>
                </div>
                <div className="flex gap-1 flex-wrap">
                   <span className="text-[10px] text-blue-500 bg-blue-50 px-2 py-0.5 rounded">#성장마인드셋</span>
                   <span className="text-[10px] text-blue-500 bg-blue-50 px-2 py-0.5 rounded">#스타트업</span>
                </div>
             </div>
             
             {/* Badge */}
             <div className="absolute top-12 right-4 bg-brand-sage text-white text-[9px] font-bold px-2 py-0.5 rounded shadow-sm animate-bounce-subtle">
                Auto-Converted
             </div>
          </div>

       </div>
    </div>
  );
};

// 4. Planner Mockup (Refined UI)
export const PlannerMockup = () => {
  return (
    <div className="relative w-full max-w-5xl mx-auto rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-2xl flex flex-col md:flex-row h-auto md:h-[500px]">
       
       {/* Sidebar (Desktop Only) */}
       <div className="w-64 bg-slate-50 border-r border-slate-200 hidden md:flex flex-col flex-shrink-0">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
             <div className="font-bold text-xs text-slate-500 uppercase tracking-widest">Campaigns</div>
             <div className="w-2 h-2 rounded-full bg-green-500"></div>
          </div>
          <div className="p-3 space-y-2">
             <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm flex items-center justify-between group cursor-pointer border-l-4 border-l-brand-sage">
                <span className="text-sm font-bold text-brand-black">🚀 Q4 Launch</span>
                <span className="text-[10px] text-slate-400">Active</span>
             </div>
             <div className="hover:bg-slate-100 rounded-lg p-3 flex items-center justify-between cursor-pointer transition-colors text-slate-500 hover:text-slate-700">
                <span className="text-sm font-medium">🌱 Evergreen</span>
                <span className="text-[10px] opacity-50">Draft</span>
             </div>
             <div className="hover:bg-slate-100 rounded-lg p-3 flex items-center justify-between cursor-pointer transition-colors text-slate-500 hover:text-slate-700">
                <span className="text-sm font-medium">✨ Brand Story</span>
                <span className="text-[10px] opacity-50">Done</span>
             </div>
          </div>
          <div className="mt-auto p-4 border-t border-slate-200">
             <div className="text-xs text-slate-400 font-mono">Workspace: My Studio</div>
          </div>
       </div>

       {/* Main Area */}
       <div className="flex-1 flex flex-col relative bg-slate-50/30">
          
          {/* Header */}
          <div className="h-14 border-b border-slate-200 bg-white flex items-center px-6 justify-between shrink-0">
             <div className="flex items-center gap-2 text-sm">
                <span className="text-slate-400 font-medium">Campaigns</span>
                <span className="text-slate-300">/</span>
                <span className="font-bold text-brand-black">Q4 Product Launch Strategy</span>
             </div>
             <div className="flex gap-2">
                <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 hover:bg-slate-200 cursor-pointer">
                   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                </div>
                <div className="h-8 w-8 rounded-full bg-brand-black text-white flex items-center justify-center shadow-md cursor-pointer hover:bg-slate-800">
                   <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                </div>
             </div>
          </div>

          {/* Canvas (Tree Visualization) */}
          <div className="flex-1 relative overflow-hidden flex items-center justify-center p-8 md:p-0">
             {/* Background Grid */}
             <div className="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.03)_1px,transparent_1px)] bg-[size:20px_20px] pointer-events-none"></div>

             {/* Responsive Tree Container */}
             <div className="relative z-10 flex flex-col md:flex-row items-center gap-8 md:gap-16">
                
                {/* Mother Node */}
                <div className="relative group">
                   <div className="absolute -inset-1 bg-brand-sage/20 rounded-2xl blur-lg opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                   <div className="relative bg-white border-2 border-brand-black shadow-xl rounded-2xl p-5 w-64 text-center transform hover:scale-105 transition-transform duration-300 cursor-pointer z-20">
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand-black text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow-sm">
                         Mother Content
                      </div>
                      <div className="text-3xl mb-3 mt-1">📝</div>
                      <div className="font-bold text-brand-black text-sm mb-1">Product Vision Draft</div>
                      <div className="text-[10px] font-medium text-green-600 bg-green-50 px-2 py-0.5 rounded-full inline-block border border-green-100">
                         ● Completed
                      </div>
                   </div>
                   
                   {/* Connector Lines (CSS) */}
                   {/* Desktop: Horizontal Line */}
                   <div className="hidden md:block absolute top-1/2 left-full w-16 h-0.5 bg-slate-300 z-0"></div>
                   {/* Mobile: Vertical Line */}
                   <div className="md:hidden absolute top-full left-1/2 w-0.5 h-8 bg-slate-300 z-0"></div>
                </div>

                {/* Children Wrapper */}
                <div className="relative flex flex-col gap-4 md:gap-6">
                   {/* Bracket Line (Desktop) */}
                   <div className="hidden md:block absolute top-6 bottom-6 -left-8 w-8 border-l-2 border-slate-300 rounded-l-none">
                      {/* Top horizontal */}
                      <div className="absolute top-0 left-0 w-8 h-0.5 bg-slate-300"></div>
                      {/* Middle horizontal */}
                      <div className="absolute top-1/2 left-0 w-8 h-0.5 bg-slate-300 -translate-y-1/2"></div>
                      {/* Bottom horizontal */}
                      <div className="absolute bottom-0 left-0 w-8 h-0.5 bg-slate-300"></div>
                   </div>

                   {/* Bracket Line (Mobile) */}
                   <div className="md:hidden absolute -top-4 left-6 right-6 h-4 border-t-2 border-slate-300">
                      {/* Left vertical */}
                      <div className="absolute top-0 left-0 w-0.5 h-4 bg-slate-300"></div>
                      {/* Middle vertical */}
                      <div className="absolute top-0 left-1/2 w-0.5 h-4 bg-slate-300 -translate-x-1/2"></div>
                      {/* Right vertical */}
                      <div className="absolute top-0 right-0 w-0.5 h-4 bg-slate-300"></div>
                   </div>

                   {/* Child 1 */}
                   <div className="bg-white border border-slate-200 shadow-sm hover:shadow-md rounded-xl p-3 w-56 flex items-center gap-3 transition-all hover:-translate-x-1 hover:border-brand-sage/30 cursor-pointer z-10">
                      <div className="w-8 h-8 rounded-lg bg-pink-50 text-pink-500 flex items-center justify-center text-sm">📸</div>
                      <div className="flex-1 text-left">
                         <div className="font-bold text-xs text-slate-800">Instagram Carousel</div>
                         <div className="text-[9px] text-slate-400">Scheduled: Today</div>
                      </div>
                   </div>

                   {/* Child 2 */}
                   <div className="bg-white border border-slate-200 shadow-sm hover:shadow-md rounded-xl p-3 w-56 flex items-center gap-3 transition-all hover:-translate-x-1 hover:border-brand-sage/30 cursor-pointer z-10">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm">💼</div>
                      <div className="flex-1 text-left">
                         <div className="font-bold text-xs text-slate-800">LinkedIn Article</div>
                         <div className="text-[9px] text-orange-500 font-medium">Drafting...</div>
                      </div>
                   </div>

                   {/* Child 3 */}
                   <div className="bg-white border border-slate-200 shadow-sm hover:shadow-md rounded-xl p-3 w-56 flex items-center gap-3 transition-all hover:-translate-x-1 hover:border-brand-sage/30 cursor-pointer z-10">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center text-sm">🐦</div>
                      <div className="flex-1 text-left">
                         <div className="font-bold text-xs text-slate-800">X Thread</div>
                         <div className="text-[9px] text-slate-400">Waiting</div>
                      </div>
                   </div>
                </div>

             </div>
          </div>
       </div>
    </div>
  );
};
