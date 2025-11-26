
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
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
  onSelectProfile, 
  onAddProfile,
  onUpdateProfileName,
  onDeleteProfile,
  isAnalyzing, 
  onAnalyze, 
  hasSources, 
  isOutdated, 
  viewMode = 'full',
  canAddProfile = false
}) => {
  const isWidget = viewMode === 'widget';
  const activeProfile = profiles.find(p => p.id === activeProfileId) || null;
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [tempName, setTempName] = useState('');
  const [showGuide, setShowGuide] = useState(true);

  const startEditing = (profile: DigitalTwinProfile) => {
    setEditingNameId(profile.id || null);
    setTempName(profile.name || '');
  };

  const saveName = (id: string) => {
    if (tempName.trim()) {
      onUpdateProfileName(id, tempName.trim());
    }
    setEditingNameId(null);
  };

  // Helper to generate a consistent color based on name
  const getAvatarColor = (name: string) => {
    const colors = ['bg-brand-sage', 'bg-blue-400', 'bg-purple-400', 'bg-pink-400', 'bg-orange-400', 'bg-teal-400'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  return (
    <div id="tutorial-style-panel" className={`bg-brand-black rounded-xl shadow-lg text-white h-full flex flex-col relative overflow-hidden ${isWidget ? 'p-0' : 'p-0'}`}>
      {/* Background Decor */}
      {!isWidget && (
        <>
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-brand-sage rounded-full opacity-10 blur-3xl pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 bg-brand-red rounded-full opacity-5 blur-3xl pointer-events-none"></div>
        </>
      )}

      {/* 1. Header & Persona Selector */}
      <div className="border-b border-white/10 p-4 bg-black/20 backdrop-blur-sm relative z-20">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            Persona Profile
          </h2>
          <div className="flex gap-2">
            {!isWidget && (
               <button onClick={() => setShowGuide(!showGuide)} className="text-[10px] bg-white/10 hover:bg-white/20 px-2 py-1 rounded text-slate-300 transition-colors">
                 {showGuide ? '가이드 숨기기' : '팁 보기'}
               </button>
            )}
             {isWidget && (
              <Link to="/app/style" className="text-xs text-slate-400 hover:text-white transition-colors" title="Details">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
              </Link>
            )}
          </div>
        </div>

        {/* Profiles Horizontal Scroll List */}
        <div id="tutorial-profile-tabs" className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
          {profiles.map(profile => {
             const isActive = activeProfileId === profile.id;
             return (
               <button
                 key={profile.id}
                 onClick={() => onSelectProfile(profile.id || '')}
                 className={`relative group flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border transition-all shrink-0
                   ${isActive 
                     ? 'bg-white text-brand-black border-white shadow-lg shadow-white/10 ring-2 ring-brand-sage ring-offset-2 ring-offset-brand-black' 
                     : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:border-white/30'
                   }`}
               >
                 <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white ${getAvatarColor(profile.name || 'P')}`}>
                    {(profile.name || 'P').charAt(0).toUpperCase()}
                 </div>
                 <span className="text-xs font-bold max-w-[80px] truncate">{profile.name}</span>
                 {isActive && isOutdated && (
                   <span className="w-1.5 h-1.5 rounded-full bg-brand-red animate-pulse absolute top-0 right-0 -mt-0.5 -mr-0.5"></span>
                 )}
               </button>
             );
          })}
          
          <button 
            onClick={onAddProfile}
            disabled={!canAddProfile}
            className={`w-8 h-8 rounded-full border border-dashed border-white/30 flex items-center justify-center text-slate-400 hover:text-white hover:border-white hover:bg-white/5 transition-all shrink-0 ${!canAddProfile && 'opacity-30 cursor-not-allowed'}`}
            title={!canAddProfile ? "프로필 추가 한도 초과" : "새 페르소나 추가"}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
        </div>
      </div>

      {/* 2. Main Content Area */}
      <div className={`flex-1 flex flex-col relative z-10 overflow-hidden ${isWidget ? 'p-4' : 'p-6'}`}>
        
        {/* Persona Guide Alert (Dismissible) */}
        {!isWidget && showGuide && (
          <div className="mb-4 bg-brand-sage/10 border border-brand-sage/20 rounded-lg p-3 text-xs text-slate-300 animate-[fadeIn_0.3s_ease-out]">
             <div className="flex gap-2">
                <span className="text-lg">💡</span>
                <div>
                  <strong className="text-brand-sage block mb-1">페르소나(Persona) 활용 팁</strong>
                  <p className="leading-relaxed opacity-90">
                    상황에 맞는 여러 개의 '부캐'를 만들어보세요.<br/>
                    예: <span className="text-white">"LinkedIn용(전문적)"</span> vs <span className="text-white">"Instagram용(감성적)"</span>
                  </p>
                </div>
             </div>
          </div>
        )}

        {/* Active Profile Title & Actions */}
        <div className="flex items-center justify-between mb-6 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
             {/* Editable Title */}
             {activeProfile && editingNameId === activeProfile.id ? (
                <div className="flex items-center gap-1">
                  <input 
                    type="text" 
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    onBlur={() => saveName(activeProfile.id || '')}
                    onKeyDown={(e) => e.key === 'Enter' && saveName(activeProfile.id || '')}
                    className="bg-white/10 text-white text-lg font-bold rounded px-2 py-0.5 outline-none focus:ring-1 focus:ring-brand-sage w-full min-w-[120px]"
                    autoFocus
                  />
                  <button onClick={() => saveName(activeProfile.id || '')} className="text-xs text-brand-sage bg-white/10 px-2 py-1 rounded hover:bg-white/20">OK</button>
                </div>
             ) : (
                <div className="group flex items-center gap-2">
                  <h2 className="text-2xl font-bold text-white truncate cursor-pointer hover:text-brand-sage transition-colors" onClick={() => activeProfile && startEditing(activeProfile)} title="이름 수정">
                    {activeProfile?.name || 'Style DNA'}
                  </h2>
                  {activeProfile && (
                     <button onClick={() => startEditing(activeProfile)} className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-white transition-opacity p-1">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                     </button>
                  )}
                </div>
             )}
          </div>

          <div className="flex items-center gap-2">
             {/* Delete Button */}
             {!isWidget && activeProfile && profiles.length > 0 && (
               <button 
                 onClick={() => onDeleteProfile(activeProfile.id || '')}
                 className="p-2 text-slate-600 hover:text-brand-red hover:bg-white/5 rounded-full transition-colors"
                 title="현재 프로필 삭제"
               >
                 <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
               </button>
             )}

             {/* Analyze Button */}
             <button
                id="tutorial-style-btn"
                onClick={onAnalyze}
                disabled={isAnalyzing || !hasSources || !activeProfile}
                className={`relative px-4 py-2 text-xs font-bold rounded-full flex items-center gap-2 transition-all shadow-lg
                  ${hasSources && activeProfile
                    ? isOutdated 
                      ? 'bg-brand-red text-white hover:bg-red-600 ring-2 ring-brand-red/50 animate-pulse'
                      : 'bg-brand-sage text-brand-black hover:bg-[#858d6d]'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-white/5'
                  }`}
              >
                {isAnalyzing ? (
                  <>
                    <svg className="animate-spin h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    <span>분석 중...</span>
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                    <span>{isOutdated && activeProfile?.analyzedAt ? '업데이트' : '분석 실행'}</span>
                  </>
                )}
              </button>
          </div>
        </div>

        {/* 3. Analysis Results Body */}
        {!activeProfile ? (
           <div className="flex-1 flex flex-col items-center justify-center text-center p-4 opacity-50">
             <p className="text-slate-400 text-sm">프로필을 선택하거나 상단의 '+' 버튼으로 새로 만드세요.</p>
           </div>
        ) : !activeProfile.analyzedAt ? (
          // Empty State for Specific Profile
          <div className="flex-1 flex flex-col items-center justify-center text-center p-4 border-2 border-dashed border-white/10 rounded-xl bg-white/5">
            <div className={`rounded-full flex items-center justify-center mb-4 ${isWidget ? 'w-12 h-12 bg-white/5' : 'w-16 h-16 bg-brand-sage/10'}`}>
              <svg xmlns="http://www.w3.org/2000/svg" width={isWidget ? 24 : 32} height={isWidget ? 24 : 32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><path d="M2 12h20"/><path d="M2 17h20"/><path d="M2 7h20"/><path d="M2 22h20"/><path d="M2 2h20"/></svg>
            </div>
            <h3 className="text-white font-bold mb-2">아직 스타일 DNA가 없습니다</h3>
            <p className="text-slate-400 text-xs max-w-xs mb-6 leading-relaxed">
              [지식 베이스]에 등록된 소스를 바탕으로<br/>
              이 페르소나의 말투와 특징을 분석합니다.
            </p>
            {!hasSources ? (
               <Link to="/app/sources" className="text-xs text-brand-sage underline hover:text-white">
                  먼저 소스 데이터 추가하기 →
               </Link>
            ) : (
               <p className="text-xs text-brand-sage animate-pulse">↗ 상단의 분석 버튼을 눌러주세요</p>
            )}
          </div>
        ) : (
          // Analysis Result Data
          <div className={`relative z-10 flex-1 overflow-y-auto pr-2 custom-scrollbar ${isWidget ? 'space-y-4' : 'space-y-6'}`}>
            
            {/* Tone */}
            <div className="bg-white/5 rounded-lg p-4 border border-white/5">
              <h3 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-3 flex items-center gap-2">
                 <span className="w-1.5 h-1.5 rounded-full bg-brand-sage"></span> 어조 (Tone)
              </h3>
              <div className="flex flex-wrap gap-2">
                {activeProfile.tone.map((t, idx) => (
                  <span key={idx} className="px-3 py-1.5 bg-brand-sage text-brand-black rounded-md text-xs font-bold shadow-sm">
                    #{t}
                  </span>
                ))}
              </div>
            </div>

            {/* Keywords */}
            <div>
              <h3 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-3 flex items-center gap-2">
                 <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span> 자주 쓰는 표현 (Keywords)
              </h3>
              <div className="flex flex-wrap gap-2">
                {activeProfile.keywords.map((k, idx) => (
                  <span key={idx} className="px-2 py-1 bg-white/10 text-slate-200 rounded text-xs border border-white/10 hover:bg-white/20 transition-colors cursor-default">
                    {k}
                  </span>
                ))}
              </div>
            </div>

             {/* Sentence Structure */}
             {!isWidget && (
               <div>
                <h3 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-3 flex items-center gap-2">
                   <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span> 문장 구조
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed bg-black/30 p-4 rounded-lg border border-white/5 shadow-inner">
                  {activeProfile.sentenceStructure}
                </p>
              </div>
             )}

             {/* Analysis Summary */}
             {!isWidget && (
               <div>
                <h3 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-3 flex items-center gap-2">
                   <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span> 분석 요약
                </h3>
                <div className="text-sm text-slate-300 italic border-l-2 border-brand-red pl-4 py-1 opacity-80">
                  "{activeProfile.analysisRaw}"
                </div>
                {activeProfile.analyzedAt && (
                  <p className="text-[10px] text-slate-600 mt-3 text-right">
                    Last Analyzed: {new Date(activeProfile.analyzedAt).toLocaleString()}
                  </p>
                )}
              </div>
             )}

          </div>
        )}
      </div>
    </div>
  );
};
