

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
  const [expandedLevel, setExpandedLevel] = useState<number | null>(null);

  const toggleLevel = (level: number) => {
    setExpandedLevel(expandedLevel === level ? null : level);
  };

  const hasDeepAnalysis = !!activeProfile?.deepAnalysis;

  return (
    <div id="tutorial-style-panel" className="bg-brand-black rounded-2xl shadow-lg text-white h-full flex flex-col relative overflow-hidden transition-all duration-300">
      {/* Background Decor - Abstract Globs */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-brand-sage rounded-full opacity-20 blur-[80px] pointer-events-none mix-blend-screen animate-[pulse_8s_infinite]"></div>
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-brand-red rounded-full opacity-10 blur-[80px] pointer-events-none mix-blend-screen"></div>

      {/* Header */}
      <div className="border-b border-white/10 p-5 bg-white/5 backdrop-blur-md relative z-20 shrink-0 flex items-center justify-between">
         <div className="flex items-center gap-3 overflow-hidden">
            <h2 className="text-lg font-bold text-white truncate tracking-tight">
               {activeProfile ? activeProfile.name : "프로필 선택"}
            </h2>
            {activeProfile && (
               <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${activeProfile.analyzedAt ? 'bg-brand-sage/20 border-brand-sage text-brand-sage' : 'bg-slate-700/50 border-slate-600 text-slate-400'}`}>
                  {activeProfile.analyzedAt ? (hasDeepAnalysis ? 'Deep DNA' : 'Analyzed') : 'Setup Required'}
               </div>
            )}
         </div>

         {/* Analyze Button */}
         {activeProfile && (
            <button
               id="tutorial-style-btn"
               onClick={onAnalyze}
               disabled={isAnalyzing || (!hasSources && !activeProfile.analyzedAt)}
               className={`text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-2 transition-all shadow-lg ${
                  isAnalyzing 
                     ? 'bg-white/10 text-white/50 cursor-wait' 
                     : isOutdated || !activeProfile.analyzedAt
                        ? 'bg-white text-brand-black hover:bg-slate-200 hover:scale-105' 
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
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-6 text-white/20 animate-pulse">
                   <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M2 12h5"/><path d="M17 12h5"/><path d="M9 12h6"/></svg>
                </div>
                <h3 className="text-lg font-bold text-white mb-2">스타일 DNA가 비어있습니다</h3>
                <p className="text-sm text-slate-400 max-w-[240px] leading-relaxed mb-8">
                   [소스 관리]에서 학습할 데이터를 추가하고<br/>
                   <span className="text-brand-sage font-bold">분석 시작</span> 버튼을 눌러주세요.
                </p>
            </div>
         ) : (
            <div className="flex flex-col h-full overflow-y-auto px-5 py-5 custom-scrollbar space-y-4">
               
               {/* Summary Card */}
               <div className="relative bg-gradient-to-br from-brand-sage/20 to-transparent rounded-2xl p-5 border border-brand-sage/20">
                  <div className="absolute top-4 left-4 text-brand-sage opacity-50 text-4xl font-serif">"</div>
                  <h3 className="text-[10px] uppercase tracking-wider text-brand-sage font-bold mb-2 pl-4">AI 분석 요약</h3>
                  <p className="text-sm text-slate-200 italic leading-relaxed pl-4 font-serif">
                     {activeProfile.analysisRaw}
                  </p>
               </div>

               {/* Standard Attributes */}
               <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/5 rounded-2xl p-5 border border-white/10 hover:border-brand-sage/40 transition-all hover:bg-white/10 group">
                     <h3 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-3 group-hover:text-brand-sage transition-colors">주요 키워드</h3>
                     <div className="flex flex-wrap gap-2">
                        {activeProfile.keywords.slice(0, 6).map((k, idx) => (
                           <span key={idx} className="text-xs text-slate-300 bg-white/5 px-2 py-0.5 rounded border border-transparent hover:border-white/10 transition-colors">
                              #{k}
                           </span>
                        ))}
                     </div>
                  </div>
                  <div className="bg-white/5 rounded-2xl p-5 border border-white/10 hover:border-brand-sage/40 transition-all hover:bg-white/10 group">
                     <h3 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-3 group-hover:text-brand-sage transition-colors">문장 리듬</h3>
                     <p className="text-sm text-slate-300 leading-relaxed font-light line-clamp-3">
                        {activeProfile.sentenceStructure}
                     </p>
                  </div>
               </div>

               {/* Deep Analysis Accordion (If available) */}
               {hasDeepAnalysis && !isWidget && (
                 <div className="space-y-2 pt-2 animate-[fadeIn_0.3s_ease-out]">
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-1 mb-2">Deep Profile Analysis</div>
                    
                    {/* Level 1 */}
                    <div className="bg-white/5 rounded-xl border border-white/5 overflow-hidden">
                       <button onClick={() => toggleLevel(1)} className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors">
                          <span className="text-sm font-bold text-slate-200">Level 1: Core Identity (핵심 정체성)</span>
                          <span className={`text-slate-400 transform transition-transform ${expandedLevel === 1 ? 'rotate-180' : ''}`}>▼</span>
                       </button>
                       {expandedLevel === 1 && (
                          <div className="p-4 pt-0 text-sm text-slate-300 space-y-3 bg-black/20 border-t border-white/5">
                             <div>
                                <span className="text-xs font-bold text-brand-sage block mb-1">Core Values</span>
                                <div className="flex flex-wrap gap-1">
                                   {activeProfile.deepAnalysis?.level1_core.coreValues.map((v, i) => (
                                      <span key={i} className="px-2 py-0.5 bg-white/10 rounded text-xs">{v}</span>
                                   ))}
                                </div>
                             </div>
                             <div>
                                <span className="text-xs font-bold text-brand-sage block mb-1">Worldview</span>
                                <p className="text-xs opacity-80">{activeProfile.deepAnalysis?.level1_core.worldview}</p>
                             </div>
                             <div>
                                <span className="text-xs font-bold text-brand-sage block mb-1">Self-Concept</span>
                                <p className="text-xs opacity-80">{activeProfile.deepAnalysis?.level1_core.selfConcept}</p>
                             </div>
                          </div>
                       )}
                    </div>

                    {/* Level 2 */}
                    <div className="bg-white/5 rounded-xl border border-white/5 overflow-hidden">
                       <button onClick={() => toggleLevel(2)} className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors">
                          <span className="text-sm font-bold text-slate-200">Level 2: Expression Style (표현 양식)</span>
                          <span className={`text-slate-400 transform transition-transform ${expandedLevel === 2 ? 'rotate-180' : ''}`}>▼</span>
                       </button>
                       {expandedLevel === 2 && (
                          <div className="p-4 pt-0 text-sm text-slate-300 space-y-3 bg-black/20 border-t border-white/5">
                             <div className="grid grid-cols-2 gap-2">
                                <div>
                                   <span className="text-xs font-bold text-brand-sage block mb-1">Tone Attitude</span>
                                   <p className="text-xs opacity-80">{activeProfile.deepAnalysis?.level2_style.tone.attitude}</p>
                                </div>
                                <div>
                                   <span className="text-xs font-bold text-brand-sage block mb-1">Engagement</span>
                                   <p className="text-xs opacity-80">{activeProfile.deepAnalysis?.level2_style.tone.engagement}</p>
                                </div>
                             </div>
                             <div>
                                <span className="text-xs font-bold text-brand-sage block mb-1">Diction Complexity</span>
                                <p className="text-xs opacity-80">{activeProfile.deepAnalysis?.level2_style.diction.complexity}</p>
                             </div>
                             <div>
                                <span className="text-xs font-bold text-brand-sage block mb-1">Rhythm</span>
                                <p className="text-xs opacity-80">{activeProfile.deepAnalysis?.level2_style.rhythm}</p>
                             </div>
                          </div>
                       )}
                    </div>

                    {/* Level 3 */}
                    <div className="bg-white/5 rounded-xl border border-white/5 overflow-hidden">
                       <button onClick={() => toggleLevel(3)} className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors">
                          <span className="text-sm font-bold text-slate-200">Level 3: Structural Patterns (구조)</span>
                          <span className={`text-slate-400 transform transition-transform ${expandedLevel === 3 ? 'rotate-180' : ''}`}>▼</span>
                       </button>
                       {expandedLevel === 3 && (
                          <div className="p-4 pt-0 text-sm text-slate-300 space-y-3 bg-black/20 border-t border-white/5">
                             <div>
                                <span className="text-xs font-bold text-brand-sage block mb-1">Logical Structure</span>
                                <p className="text-xs opacity-80">{activeProfile.deepAnalysis?.level3_structure.logic}</p>
                             </div>
                             <div>
                                <span className="text-xs font-bold text-brand-sage block mb-1">Persuasion Strategies</span>
                                <div className="flex flex-wrap gap-1">
                                   {activeProfile.deepAnalysis?.level3_structure.persuasion.map((v, i) => (
                                      <span key={i} className="px-2 py-0.5 bg-white/10 rounded text-xs">{v}</span>
                                   ))}
                                </div>
                             </div>
                          </div>
                       )}
                    </div>

                    {/* Level 4 */}
                    <div className="bg-white/5 rounded-xl border border-white/5 overflow-hidden">
                       <button onClick={() => toggleLevel(4)} className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors">
                          <span className="text-sm font-bold text-slate-200">Level 4: Context (맥락적 변이)</span>
                          <span className={`text-slate-400 transform transition-transform ${expandedLevel === 4 ? 'rotate-180' : ''}`}>▼</span>
                       </button>
                       {expandedLevel === 4 && (
                          <div className="p-4 pt-0 text-sm text-slate-300 space-y-3 bg-black/20 border-t border-white/5">
                             <div>
                                <span className="text-xs font-bold text-brand-sage block mb-1">Audience Design</span>
                                <p className="text-xs opacity-80">{activeProfile.deepAnalysis?.level4_context.audienceDesign}</p>
                             </div>
                             <div>
                                <span className="text-xs font-bold text-brand-sage block mb-1">Adaptability</span>
                                <p className="text-xs opacity-80">{activeProfile.deepAnalysis?.level4_context.situationalAdaptability}</p>
                             </div>
                          </div>
                       )}
                    </div>
                 </div>
               )}

               {/* Delete Action */}
               {!isWidget && (
                 <div className="pt-8 flex justify-center">
                    <button 
                      onClick={() => onDeleteProfile(activeProfile.id || '')}
                      className="text-xs text-white/30 hover:text-red-400 transition-colors flex items-center gap-2 hover:underline decoration-1 underline-offset-4"
                    >
                      프로필 삭제하기
                    </button>
                 </div>
               )}
            </div>
         )}
      </div>
    </div>
  );
};