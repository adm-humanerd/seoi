
import React, { useState, useEffect } from 'react';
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

  // Load guide preference
  useEffect(() => {
    const hideGuide = localStorage.getItem('hide_persona_guide');
    if (hideGuide === 'true') setShowGuide(false);
  }, []);

  const handleDismissGuide = () => {
    setShowGuide(false);
    localStorage.setItem('hide_persona_guide', 'true');
  };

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
    const colors = ['bg-blue-500', 'bg-purple-500', 'bg-pink-500', 'bg-orange-500', 'bg-teal-500', 'bg-indigo-500'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  return (
    <div id="tutorial-style-panel" className={`bg-brand-black rounded-xl shadow-lg text-white h-full flex flex-col relative overflow-hidden transition-all duration-300 ${isWidget ? 'p-0' : 'p-0'}`}>
      {/* Background Decor */}
      {!isWidget && (
        <>
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-brand-sage rounded-full opacity-5 blur-3xl pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 bg-brand-red rounded-full opacity-5 blur-3xl pointer-events-none"></div>
        </>
      )}

      {/* 1. Header & Persona Guide */}
      <div className="border-b border-white/10 p-5 bg-black/20 backdrop-blur-md relative z-20">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            Persona DNA
          </h2>
          <div className="flex gap-2">
            {!isWidget && !showGuide && (
               <button onClick={() => setShowGuide(true)} className="text-[10px] bg-white/5 hover:bg-white/10 px-2 py-1 rounded-full text-slate-400 transition-colors border border-white/5">
                 💡 팁 보기
               </button>
            )}
            {isWidget && (
              <Link to="/app/style" className="text-xs text-slate-400 hover:text-white transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>
              </Link>
            )}
          </div>
        </div>

        {/* Persona Guide Alert (Dismissible) */}
        {!isWidget && showGuide && (
          <div className="mb-5 bg-gradient-to-r from-brand-sage/10 to-transparent border border-brand-sage/20 rounded-lg p-3 relative group animate-[fadeIn_0.3s_ease-out]">
             <button 
               onClick={handleDismissGuide}
               className="absolute top-2 right-2 text-slate-500 hover:text-white transition-colors"
             >
               <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
             </button>
             <div className="flex gap-3">
                <span className="text-xl pt-0.5">🎭</span>
                <div>
                  <strong className="text-brand-sage text-sm block mb-1">페르소나(부캐) 활용 가이드</strong>
                  <p className="text-xs text-slate-300 leading-relaxed opacity-90">
                    상황에 따라 다른 '나'를 정의하세요. <br/>
                    <span className="text-white font-bold">∙ 전문적인 나</span>: 링크드인, 제안서, 보고서용<br/>
                    <span className="text-white font-bold">∙ 친근한 나</span>: 인스타그램, 블로그, 유튜브용
                  </p>
                </div>
             </div>
          </div>
        )}

        {/* Profiles Horizontal Scroll List (Avatar Style) */}
        <div id="tutorial-profile-tabs" className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-2 pt-1">
          {profiles.map(profile => {
             const isActive = activeProfileId === profile.id;
             const avatarColor = getAvatarColor(profile.name || 'P');
             
             return (
               <button
                 key={profile.id}
                 onClick={() => onSelectProfile(profile.id || '')}
                 className="group flex flex-col items-center gap-1.5 shrink-0 relative focus:outline-none"
               >
                 {/* Avatar Circle */}
                 <div className={`
                    w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold text-white shadow-lg transition-all duration-300
                    ${isActive 
                      ? `ring-2 ring-brand-sage ring-offset-2 ring-offset-brand-black scale-110 ${avatarColor}` 
                      : `bg-white/10 hover:bg-white/20 hover:scale-105 border border-white/10 opacity-70 hover:opacity-100`
                    }
                 `}>
                    {(profile.name || 'P').charAt(0).toUpperCase()}
                 </div>
                 
                 {/* Name Label */}
                 <span className={`text-[10px] font-medium max-w-[70px] truncate transition-colors ${isActive ? 'text-brand-sage' : 'text-slate-500 group-hover:text-slate-300'}`}>
                    {profile.name}
                 </span>

                 {/* Outdated Indicator */}
                 {isActive && isOutdated && (
                   <span className="absolute top-0 right-1 w-2.5 h-2.5 rounded-full bg-brand-red border-2 border-brand-black z-10"></span>
                 )}
               </button>
             );
          })}
          
          {/* Add Profile Button */}
          <button 
            onClick={onAddProfile}
            disabled={!canAddProfile}
            className={`flex flex-col items-center gap-1.5 shrink-0 group ${!canAddProfile && 'opacity-40 cursor-not-allowed'}`}
            title={!canAddProfile ? "프로필 추가 한도 초과" : "새 페르소나 추가"}
          >
            <div className="w-12 h-12 rounded-full border border-dashed border-slate-600 flex items-center justify-center text-slate-500 group-hover:border-white group-hover:text-white group-hover:bg-white/5 transition-all">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </div>
            <span className="text-[10px] font-medium text-slate-600 group-hover:text-slate-400">Add New</span>
          </button>
        </div>
      </div>

      {/* 2. Main Content Area */}
      <div className={`flex-1 flex flex-col relative z-10 overflow-hidden ${isWidget ? 'p-5' : 'p-6'}`}>
        
        {/* Active Profile Title & Actions */}
        <div className="flex items-center justify-between mb-6 shrink-0 border-b border-white/5 pb-4">
          <div className="flex flex-col min-w-0">
             <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Active Persona</span>
             {/* Editable Title */}
             {activeProfile && editingNameId === activeProfile.id ? (
                <div className="flex items-center gap-2">
                  <input 
                    type="text" 
                    value={tempName}
                    onChange={(e) => setTempName(e.target.value)}
                    onBlur={() => saveName(activeProfile.id || '')}
                    onKeyDown={(e) => e.key === 'Enter' && saveName(activeProfile.id || '')}
                    className="bg-white/10 text-white text-xl font-bold rounded px-2 py-0.5 outline-none focus:ring-1 focus:ring-brand-sage w-full min-w-[150px]"
                    autoFocus
                  />
                  <button onClick={() => saveName(activeProfile.id || '')} className="text-xs text-brand-black bg-brand-sage px-2 py-1 rounded font-bold">저장</button>
                </div>
             ) : (
                <div className="group flex items-center gap-2">
                  <h2 className="text-2xl font-bold text-white truncate cursor-pointer hover:text-brand-sage transition-colors" onClick={() => activeProfile && startEditing(activeProfile)} title="이름 수정">
                    {activeProfile?.name || 'Select Profile'}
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
                 title="현재 페르소나 삭제"
               >
                 <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
               </button>
             )}
          </div>
        </div>

        {/* 3. Analysis Results Body */}
        {!activeProfile ? (
           <div className="flex-1 flex flex-col items-center justify-center text-center p-4 opacity-50">
             <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><circle cx="12" cy="12" r="10"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>
             </div>
             <p className="text-slate-400 text-sm">상단의 페르소나를 선택하거나<br/>새로 추가해주세요.</p>
           </div>
        ) : !activeProfile.analyzedAt ? (
          // Empty State: Need Analysis
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6 border border-dashed border-white/10 rounded-xl bg-white/5 relative overflow-hidden group">
            {/* Pulsing Background */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-brand-sage/20 rounded-full blur-3xl group-hover:bg-brand-sage/30 transition-colors"></div>
            
            <div className="relative z-10">
                <div className={`rounded-full flex items-center justify-center mb-4 mx-auto shadow-xl ${isWidget ? 'w-12 h-12 bg-brand-sage text-brand-black' : 'w-16 h-16 bg-brand-sage text-brand-black'}`}>
                  <svg xmlns="http://www.w3.org/2000/svg" width={isWidget ? 24 : 32} height={isWidget ? 24 : 32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12h20"/><path d="M2 17h20"/><path d="M2 7h20"/><path d="M2 22h20"/><path d="M2 2h20"/></svg>
                </div>
                
                <h3 className="text-white font-bold mb-2 text-lg">아직 학습되지 않은 페르소나입니다</h3>
                <p className="text-slate-400 text-xs max-w-xs mx-auto mb-6 leading-relaxed">
                  [지식 베이스]에 등록된 '말투 학습용' 소스를 사용하여<br/>
                  <strong className="text-white">"{activeProfile.name}"</strong>의 스타일을 분석합니다.
                </p>

                <button
                  id="tutorial-style-btn"
                  onClick={onAnalyze}
                  disabled={isAnalyzing || !hasSources}
                  className={`px-6 py-3 rounded-full font-bold text-sm flex items-center gap-2 mx-auto transition-all shadow-lg hover:shadow-brand-sage/20 hover:-translate-y-1
                    ${!hasSources 
                      ? 'bg-slate-700 text-slate-400 cursor-not-allowed' 
                      : 'bg-brand-sage text-brand-black hover:bg-[#aab58b]'
                    }`}
                >
                  {isAnalyzing ? (
                    <>
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                      분석 중...
                    </>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v20M2 12h20"/></svg>
                      지금 분석 시작하기
                    </>
                  )}
                </button>

                {!hasSources && (
                  <Link to="/app/sources" className="inline-block mt-4 text-xs text-brand-sage underline hover:text-white transition-colors">
                      ⚠️ 먼저 소스 데이터를 추가해주세요
                  </Link>
                )}
            </div>
          </div>
        ) : (
          // Analysis Result Data
          <div className="relative z-10 flex-1 flex flex-col min-h-0">
             {/* Action Bar */}
             <div className="flex justify-end mb-4">
               <button
                  onClick={onAnalyze}
                  disabled={isAnalyzing}
                  className={`text-[10px] font-bold px-3 py-1.5 rounded-full border flex items-center gap-1 transition-all ${
                     isOutdated 
                     ? 'bg-brand-red/20 border-brand-red text-brand-red hover:bg-brand-red hover:text-white animate-pulse' 
                     : 'border-white/20 text-slate-400 hover:text-white hover:border-white/50'
                  }`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                  {isAnalyzing ? '분석 중...' : (isOutdated ? '소스 변경됨: 재분석 필요' : '재분석')}
               </button>
             </div>

            <div className={`overflow-y-auto pr-2 custom-scrollbar flex-1 ${isWidget ? 'space-y-4' : 'space-y-6'}`}>
              {/* Tone */}
              <div className="bg-white/5 rounded-xl p-4 border border-white/5 hover:border-brand-sage/30 transition-colors">
                <h3 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-3 flex items-center gap-2">
                   <span className="w-1.5 h-1.5 rounded-full bg-brand-sage"></span> 어조 (Tone)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {activeProfile.tone.map((t, idx) => (
                    <span key={idx} className="px-3 py-1 bg-brand-sage text-brand-black rounded-lg text-xs font-bold shadow-sm">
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
                    <span key={idx} className="px-2.5 py-1.5 bg-white/5 text-slate-300 rounded-md text-xs border border-white/10 hover:bg-white/10 transition-colors cursor-default">
                      {k}
                    </span>
                  ))}
                </div>
              </div>

               {/* Sentence Structure */}
               {!isWidget && (
                 <div>
                  <h3 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-3 flex items-center gap-2">
                     <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span> 문장 구조 패턴
                  </h3>
                  <div className="text-sm text-slate-300 leading-relaxed bg-black/20 p-4 rounded-xl border border-white/5">
                    {activeProfile.sentenceStructure}
                  </div>
                </div>
               )}

               {/* Analysis Summary */}
               {!isWidget && (
                 <div>
                  <h3 className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-3 flex items-center gap-2">
                     <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span> AI 분석 요약
                  </h3>
                  <div className="text-sm text-slate-400 italic border-l-2 border-brand-red/50 pl-4 py-1">
                    "{activeProfile.analysisRaw}"
                  </div>
                  {activeProfile.analyzedAt && (
                    <p className="text-[10px] text-slate-600 mt-4 text-right">
                      Last Updated: {new Date(activeProfile.analyzedAt).toLocaleString()}
                    </p>
                  )}
                </div>
               )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
