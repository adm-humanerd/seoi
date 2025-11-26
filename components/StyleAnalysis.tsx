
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
  onUpdateProfileName,
  onDeleteProfile,
  isAnalyzing, 
  onAnalyze, 
  hasSources, 
  isOutdated, 
  viewMode = 'full',
}) => {
  const isWidget = viewMode === 'widget';
  const activeProfile = profiles.find(p => p.id === activeProfileId) || null;
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [tempName, setTempName] = useState('');
  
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

  return (
    <div id="tutorial-style-panel" className={`bg-brand-black rounded-xl shadow-lg text-white h-full flex flex-col relative overflow-hidden transition-all duration-300 ${isWidget ? 'p-0' : 'p-0'}`}>
      {/* Background Decor - Identity Card Aesthetic */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-brand-sage rounded-full opacity-10 blur-[80px] pointer-events-none mix-blend-screen"></div>
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-brand-red rounded-full opacity-5 blur-[80px] pointer-events-none mix-blend-screen"></div>

      {/* Header */}
      <div className="border-b border-white/10 p-5 bg-white/5 backdrop-blur-md relative z-20 shrink-0 flex items-center justify-between">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <span className={`w-1.5 h-1.5 rounded-full shadow-[0_0_8px_rgba(151,160,124,0.8)] ${activeProfile?.analyzedAt ? 'bg-brand-sage' : 'bg-slate-500'}`}></span>
          Digital Twin Identity
        </h2>
        
        {/* Actions */}
        {!isWidget && activeProfile && (
           <button 
             onClick={() => onDeleteProfile(activeProfile.id || '')}
             className="text-white/20 hover:text-brand-red transition-colors p-1"
             title="Delete Profile"
           >
             <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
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
                <p className="mt-2 text-sm font-medium">No Persona Selected</p>
                <p className="text-xs opacity-50">Select or create a persona from the sidebar.</p>
            </div>
         ) : (
            <div className="flex flex-col h-full">
               {/* Profile Identity Section */}
               <div className="px-6 pt-6 pb-2">
                  <div className="flex items-center gap-4 mb-2">
                     {editingNameId === activeProfile.id ? (
                        <div className="flex items-center gap-2 flex-1 animate-[fadeIn_0.2s_ease-out]">
                           <input 
                              type="text" 
                              value={tempName}
                              onChange={(e) => setTempName(e.target.value)}
                              onBlur={() => saveName(activeProfile.id || '')}
                              onKeyDown={(e) => e.key === 'Enter' && saveName(activeProfile.id || '')}
                              className="bg-white/10 text-white text-2xl font-bold rounded px-2 py-0.5 outline-none focus:ring-1 focus:ring-brand-sage w-full"
                              autoFocus
                           />
                           <button onClick={() => saveName(activeProfile.id || '')} className="text-xs bg-brand-sage text-brand-black px-2 py-1 rounded font-bold hover:bg-white transition-colors">Save</button>
                        </div>
                     ) : (
                        <h1 
                           className="text-2xl md:text-3xl font-extrabold text-white tracking-tight cursor-pointer hover:text-brand-sage transition-colors truncate"
                           onClick={() => startEditing(activeProfile)}
                           title="Click to Rename"
                        >
                           {activeProfile.name}
                        </h1>
                     )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
                     <span className="opacity-50">ID: {activeProfile.id?.slice(-8).toUpperCase()}</span>
                     <span className="opacity-30">|</span>
                     {activeProfile.analyzedAt ? (
                        <span className="text-brand-sage flex items-center gap-1.5">
                           <span className="w-1.5 h-1.5 bg-brand-sage rounded-full animate-pulse"></span>
                           ANALYSIS ACTIVE
                        </span>
                     ) : (
                        <span className="text-white/40 flex items-center gap-1.5">
                           <span className="w-1.5 h-1.5 bg-white/20 rounded-full"></span>
                           NOT ANALYZED
                        </span>
                     )}
                  </div>
               </div>

               {/* Analysis Data or Empty State */}
               <div className="flex-1 overflow-y-auto px-6 pb-6 custom-scrollbar">
                  {!activeProfile.analyzedAt ? (
                     <div className="h-full flex flex-col items-center justify-center text-center p-4">
                        <div className="relative mb-6 group cursor-pointer" onClick={hasSources ? onAnalyze : undefined}>
                           <div className="w-20 h-20 rounded-full bg-white/5 border border-white/10 flex items-center justify-center relative z-10 group-hover:scale-110 transition-transform duration-500">
                              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/50 group-hover:text-brand-sage transition-colors"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                           </div>
                           <div className="absolute inset-0 bg-brand-sage/20 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                        </div>
                        
                        <h3 className="text-lg font-bold text-white mb-2">Initialize DNA</h3>
                        <p className="text-slate-400 text-xs mb-6 max-w-[240px] leading-relaxed">
                           Upload your past writings to sources, then analyze to extract your unique voice.
                        </p>
                        
                        <button
                           id="tutorial-style-btn"
                           onClick={onAnalyze}
                           disabled={isAnalyzing || !hasSources}
                           className={`px-6 py-2.5 rounded-full font-bold text-sm flex items-center gap-2 transition-all border
                              ${!hasSources 
                                 ? 'bg-transparent border-white/10 text-white/30 cursor-not-allowed' 
                                 : 'bg-brand-sage border-brand-sage text-brand-black hover:bg-white hover:border-white hover:shadow-[0_0_20px_rgba(151,160,124,0.3)]'
                              }`}
                        >
                           {isAnalyzing ? (
                              <><span className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full"></span> Processing...</>
                           ) : (
                              <>{hasSources ? 'Start Analysis' : 'Add Sources First'}</>
                           )}
                        </button>
                     </div>
                  ) : (
                     <div className="space-y-4 animate-[fadeIn_0.5s_ease-out] pt-2">
                        {/* 1. Bento Grid for Core Attributes */}
                        <div className="grid grid-cols-2 gap-3">
                           {/* Tone Card */}
                           <div className="bg-white/5 rounded-xl p-4 border border-white/5 hover:border-brand-sage/30 transition-colors group">
                              <h3 className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-3 group-hover:text-brand-sage transition-colors">Tone</h3>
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
                              <h3 className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-3 group-hover:text-brand-sage transition-colors">Keywords</h3>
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
                        <div className="bg-white/5 rounded-xl p-4 border border-white/5 hover:border-brand-sage/30 transition-colors group">
                           <h3 className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-2 group-hover:text-brand-sage transition-colors">Sentence Structure</h3>
                           <p className="text-sm text-slate-300 leading-relaxed font-light">
                              {activeProfile.sentenceStructure}
                           </p>
                        </div>

                        {/* 3. Summary (Raw Analysis) */}
                        <div className="bg-gradient-to-r from-white/5 to-transparent rounded-xl p-4 border-l-2 border-brand-sage">
                           <h3 className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-2">AI Summary</h3>
                           <p className="text-xs text-slate-400 italic leading-relaxed">
                              "{activeProfile.analysisRaw}"
                           </p>
                        </div>

                        {/* Refresh Action */}
                        <div className="flex justify-center pt-4 opacity-50 hover:opacity-100 transition-opacity">
                           <button
                              onClick={onAnalyze}
                              disabled={isAnalyzing}
                              className={`text-xs flex items-center gap-2 px-4 py-2 rounded-full border transition-all ${
                                 isOutdated 
                                 ? 'bg-brand-red/20 text-brand-red border-brand-red animate-pulse' 
                                 : 'bg-transparent text-slate-500 border-slate-700 hover:text-white hover:border-white'
                              }`}
                           >
                              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                              {isAnalyzing ? 'Re-analyzing...' : (isOutdated ? 'Update Analysis (Sources Changed)' : 'Refresh Analysis')}
                           </button>
                        </div>
                     </div>
                  )}
               </div>
            </div>
         )}
      </div>
    </div>
  );
};
