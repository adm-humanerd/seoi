
import React, { useState } from 'react';
import { DigitalTwinProfile } from '../types.ts';

interface StyleAnalysisProps {
  profiles: DigitalTwinProfile[];
  activeProfileId: string | null;
  onSelectProfile: (id: string) => void;
  onAddProfile: () => void;
  onUpdateProfileName: (id: string, name: string) => void;
  onDeleteProfile: (id: string) => void;
  
  isAnalyzing: boolean;
  onAnalyze: () => void;
  hasSources: boolean;
  isOutdated?: boolean;
  viewMode?: 'widget' | 'full'; 
  canAddProfile?: boolean;
}

export const StyleAnalysis: React.FC<StyleAnalysisProps> = ({ 
  profiles, 
  activeProfileId, 
  onDeleteProfile,
  isAnalyzing, 
  onAnalyze, 
  hasSources, 
  isOutdated, 
  viewMode = 'full',
}) => {
  const isWidget = viewMode === 'widget';
  const activeProfile = profiles.find(p => p.id === activeProfileId) || null;

  return (
    <div id="tutorial-style-panel" className={`bg-brand-black rounded-xl shadow-lg text-white h-full flex flex-col relative overflow-hidden transition-all duration-300 ${isWidget ? 'p-0' : 'p-0'}`}>
      {/* Background Decor - Identity Card Aesthetic */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-brand-sage rounded-full opacity-10 blur-[80px] pointer-events-none mix-blend-screen"></div>
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-brand-red rounded-full opacity-5 blur-[80px] pointer-events-none mix-blend-screen"></div>

      {/* Header */}
      <div className="border-b border-white/10 p-5 bg-white/5 backdrop-blur-md relative z-20 shrink-0 flex items-center justify-between">
         <div className="flex items-center gap-3 overflow-hidden">
            <h2 className="text-lg font-bold text-white truncate">
               {activeProfile ? activeProfile.name : "프로필 선택"}
            </h2>
            {activeProfile && (
               <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 border border-white/5">
                  <span className={`w-1.5 h-1.5 rounded-full ${activeProfile.analyzedAt ? 'bg-brand-sage shadow-[0_0_8px_rgba(151,160,124,0.8)]' : 'bg-slate-500'}`}></span>
                  <span className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">
                     {activeProfile.analyzedAt ? 'DNA 분석됨' : '분석 필요'}
                  </span>
               </div>
            )}
         </div>

         {/* Analyze Button (Top Right) */}
         {activeProfile && (
            <button
               id="tutorial-style-btn"
               onClick={onAnalyze}
               disabled={isAnalyzing || (!hasSources && !activeProfile.analyzedAt)}
               className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-2 transition-all ${
                  isAnalyzing 
                     ? 'bg-white/10 text-white/50 cursor-wait' 
                     : isOutdated || !activeProfile.analyzedAt
                        ? 'bg-brand-sage text-brand-black hover:bg-white hover:scale-105 shadow-[0_0_15px_rgba(151,160,124,0.4)]' 
                        : 'bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white'
               }`}
               title={!hasSources ? "먼저 소스를 추가하세요" : "분석 실행"}
            >
               {isAnalyzing ? (
                  <><span className="animate-spin w-3 h-3 border-2 border-current border-t-transparent rounded-full"></span> 분석 중...</>
               ) : (
                  <>
                     <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                     {isOutdated || !activeProfile.analyzedAt ? '분석 시작' : '재분석'}
                  </>
               )}
            </button>
         )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative z-10 overflow-hidden">
         {!activeProfile ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-white/30">
                <div className="w-16 h-16 rounded-full border-2 border-dashed border-white/10 flex items-center justify-center mb-3">
                   <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                </div>
                <p className="mt-2 text-sm font-medium">선택된 페르소나 없음</p>
                <p className="text-xs opacity-50">사이드바에서 페르소나를 선택하세요.</p>
            </div>
         ) : !activeProfile.analyzedAt ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
                <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-white/20">
                   <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 12h5"/><path d="M17 12h5"/><path d="M9 12h6"/></svg>
                </div>
                <h3 className="text-sm font-bold text-white mb-2">스타일 DNA 없음</h3>
                <p className="text-xs text-slate-400 max-w-[200px] leading-relaxed mb-6">
                   소스를 추가하고 <span className="text-brand-sage font-bold">분석 시작</span> 버튼을 눌러주세요.
                </p>
            </div>
         ) : (
            <div className="flex flex-col h-full overflow-y-auto px-6 py-6 custom-scrollbar">
               {/* 1. Bento Grid for Core Attributes */}
               <div className="grid grid-cols-2 gap-3 mb-3">
                  {/* Tone Card */}
                  <div className="bg-white/5 rounded-xl p-4 border border-white/5 hover:border-brand-sage/30 transition-colors group">
                     <h3 className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-3 group-hover:text-brand-sage transition-colors">어조 (Tone)</h3>
                     <div className="flex flex-wrap gap-2">
                        {activeProfile.tone.map((t, idx) => (
                           <span key={idx} className="px-2 py-1 bg-white/5 text-white border border-white/10 rounded text-xs font-medium">
                              {t}
                           </span>
                        ))}
                     </div>
                  </div>
                  
                  {/* Keywords Card */}
                  <div className="bg-white/5 rounded-xl p-4 border border-white/5 hover:border-brand-sage/30 transition-colors group">
                     <h3 className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-3 group-hover:text-brand-sage transition-colors">주요 키워드</h3>
                     <div className="flex flex-wrap gap-1.5">
                        {activeProfile.keywords.slice(0, 6).map((k, idx) => (
                           <span key={idx} className="text-xs text-slate-400">
                              #{k}
                           </span>
                        ))}
                     </div>
                  </div>
               </div>

               {/* 2. Structure Card */}
               <div className="bg-white/5 rounded-xl p-4 border border-white/5 hover:border-brand-sage/30 transition-colors group mb-3">
                  <h3 className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-2 group-hover:text-brand-sage transition-colors">문장 구조</h3>
                  <p className="text-sm text-slate-300 leading-relaxed font-light">
                     {activeProfile.sentenceStructure}
                  </p>
               </div>

               {/* 3. Summary (Raw Analysis) */}
               <div className="bg-gradient-to-r from-white/5 to-transparent rounded-xl p-4 border-l-2 border-brand-sage">
                  <h3 className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-2">AI 분석 요약</h3>
                  <p className="text-xs text-slate-400 italic leading-relaxed">
                     "{activeProfile.analysisRaw}"
                  </p>
               </div>

               {/* Delete Action (Subtle) */}
               {!isWidget && (
                 <div className="mt-8 flex justify-center">
                    <button 
                      onClick={() => onDeleteProfile(activeProfile.id || '')}
                      className="text-[10px] text-white/20 hover:text-red-500 transition-colors flex items-center gap-1"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      프로필 삭제
                    </button>
                 </div>
               )}
            </div>
         )}
      </div>
    </div>
  );
};
