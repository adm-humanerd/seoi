import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { DigitalTwinProfile } from '../types.ts';
import { generateShareCaption } from '../services/geminiService.ts';
import { useNotification } from '../contexts/NotificationContext.tsx';
import html2canvas from 'html2canvas';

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

// Visual Trait Bar Component
const TraitBar: React.FC<{ label: string; value: number; leftLabel: string; rightLabel: string; color: string }> = ({ label, value, leftLabel, rightLabel, color }) => (
  <div className="mb-4 group">
    <div className="flex justify-between text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1.5 transition-colors group-hover:text-slate-300">
      <span>{leftLabel}</span>
      <span className="text-white opacity-80">{label}</span>
      <span>{rightLabel}</span>
    </div>
    <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden relative">
      <div 
        className="absolute top-0 bottom-0 w-2 h-full rounded-full shadow-[0_0_12px_currentColor] transition-all duration-1000 ease-out z-10"
        style={{ left: `${value}%`, backgroundColor: color }}
      ></div>
      {/* Track Background Gradient */}
      <div className="absolute top-0 bottom-0 left-0 right-0 opacity-30" style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)`, transform: `translateX(${value - 50}%)` }}></div>
    </div>
  </div>
);

export const StyleAnalysis: React.FC<StyleAnalysisProps> = ({ 
  profiles, 
  activeProfileId, 
  onDeleteProfile,
  onUpdateProfileName,
  isAnalyzing, 
  onAnalyze, 
  hasSources, 
  isOutdated, 
  viewMode = 'full',
}) => {
  const { notify } = useNotification();
  const isWidget = viewMode === 'widget';
  const activeProfile = profiles.find(p => p.id === activeProfileId) || null;
  
  // Local state for name editing
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');

  // Share Modal State
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareImage, setShareImage] = useState<string | null>(null);
  const [shareCaption, setShareCaption] = useState('');
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);
  
  // Celebration State
  const [showCelebration, setShowCelebration] = useState(false);
  const prevIsAnalyzing = useRef(isAnalyzing);
  const isReanalysis = useRef(false);
  
  // Ref for the hidden container used for image generation
  const exportContainerRef = useRef<HTMLDivElement>(null);

  // Sync editedName when activeProfile changes
  useEffect(() => {
    if (activeProfile) {
      setEditedName(activeProfile.name || '');
    }
  }, [activeProfile]);

  // Trigger Celebration on Analysis Completion
  useEffect(() => {
    if (prevIsAnalyzing.current && !isAnalyzing) {
       // Analysis Just Finished
       if (activeProfile?.analyzedAt) {
          if (isReanalysis.current) {
             notify('success', '스타일이 업데이트되었습니다.', 3000);
          } else {
             setShowCelebration(true);
          }
       }
       isReanalysis.current = false; // Reset
    }
    prevIsAnalyzing.current = isAnalyzing;
  }, [isAnalyzing, activeProfile, notify]);

  const handleAnalyzeClick = () => {
     if (activeProfile?.analyzedAt) {
        isReanalysis.current = true;
     } else {
        isReanalysis.current = false;
     }
     onAnalyze();
  };

  const handleNameSave = () => {
    if (activeProfile && editedName.trim() && editedName !== activeProfile.name) {
      onUpdateProfileName(activeProfile.id!, editedName);
    }
    setIsEditingName(false);
  };

  // Trait Visualization Logic
  const traits = useMemo(() => {
    if (!activeProfile?.analysisRaw) return null;

    if (activeProfile.deepAnalysis?.traits) {
       return {
          emotion: activeProfile.deepAnalysis.traits.analytical_emotional,
          formality: activeProfile.deepAnalysis.traits.casual_formal,
          length: activeProfile.deepAnalysis.traits.brief_detailed
       };
    }

    return {
      emotion: 50,
      formality: 50,
      length: 50,
    };
  }, [activeProfile]);

  const level5 = activeProfile?.deepAnalysis?.level5_variance;

  // --- SHARE FUNCTIONALITY ---
  const handleShareClick = async () => {
    if (!activeProfile || !traits) return;
    
    setIsShareModalOpen(true);
    setShareImage(null); // Reset
    setShareCaption(''); // Reset
    setIsGeneratingCaption(true);

    try {
      // Parallel Execution for Speed:
      // 1. Generate Caption via API
      const captionPromise = generateShareCaption(activeProfile);

      // 2. Generate Image via html2canvas (client-side)
      // We must wait a tick for the hidden container to be rendered by React
      const imagePromise = new Promise<string>(async (resolve, reject) => {
         // Slight delay to ensure DOM is ready (Export Container is conditional)
         await new Promise(r => setTimeout(r, 100));
         
         if (exportContainerRef.current) {
            try {
               const canvas = await html2canvas(exportContainerRef.current, {
                  backgroundColor: '#1A1D21',
                  scale: 2, // High resolution
                  useCORS: true,
                  logging: false,
                  allowTaint: true
               });
               resolve(canvas.toDataURL('image/png'));
            } catch (err) {
               reject(err);
            }
         } else {
            reject("Export container not found");
         }
      });

      // Wait for both
      const [generatedCaption, generatedImage] = await Promise.all([captionPromise, imagePromise]);
      
      setShareCaption(generatedCaption);
      setShareImage(generatedImage);

    } catch (e) {
      console.error("Share generation failed:", e);
      setShareCaption("문체 분석 결과 공유\n\nSEO-i | 내 문체를 복제하는 AI 콘텐츠 스튜디오\nhttps://seo-i.com"); // Fallback
    } finally {
      setIsGeneratingCaption(false);
    }
  };

  const downloadImage = () => {
    if (shareImage) {
      const link = document.createElement('a');
      link.href = shareImage;
      link.download = `SEO-i_DNA_${activeProfile?.name || 'Profile'}.png`;
      link.click();
    }
  };

  const shareNative = async () => {
    if (!shareImage) return;

    try {
      // 1. Convert base64 to blob/file
      const res = await fetch(shareImage);
      const blob = await res.blob();
      const file = new File([blob], "seoi_dna_card.png", { type: "image/png" });

      // 2. Check if native sharing is supported for files
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        
        // UX HACK: Copy caption to clipboard FIRST
        // Instagram/Threads often ignore the 'text' field when sharing an image.
        // We copy it so the user can just paste it.
        try {
           await navigator.clipboard.writeText(shareCaption);
           // Show a quick native alert to inform the user (blocking to ensure they read it)
           alert("📝 캡션이 복사되었습니다!\n\nSNS(인스타, 스레드 등) 선택 후 붙여넣기 하세요.");
        } catch (clipErr) {
           console.warn("Clipboard copy failed", clipErr);
        }

        // 3. Trigger Share Sheet
        await navigator.share({
          files: [file],
          title: "My SEO-i Style DNA",
          text: shareCaption, // Fallback for apps that support both
        });
      } else {
        // Fallback for Desktop or unsupported browsers
        throw new Error("Web Share API not supported");
      }
    } catch (e) {
      // Desktop Fallback Flow
      console.warn("Native sharing failed or unsupported", e);
      
      try {
         await navigator.clipboard.writeText(shareCaption);
         alert("캡션이 클립보드에 복사되었습니다.\n\n이미지 저장을 눌러 직접 공유해주세요.");
      } catch (clipErr) {
         alert("공유 기능을 사용할 수 없습니다. 이미지 저장을 이용해주세요.");
      }
    }
  };

  return (
    <div className="h-full flex flex-col relative">
      <div id="style-dna-panel" className="bg-[#1A1D21] rounded-2xl shadow-lg text-white h-full flex flex-col relative overflow-hidden transition-all duration-300 border border-white/5 group/panel">
        {/* Background Decor - Abstract Cyber Globs */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-brand-sage rounded-full opacity-5 blur-[100px] pointer-events-none mix-blend-screen animate-[pulse_8s_infinite]"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500 rounded-full opacity-5 blur-[80px] pointer-events-none mix-blend-screen"></div>

        {/* Header */}
        <div className="p-6 relative z-20 shrink-0 flex items-center justify-between bg-gradient-to-b from-white/5 to-transparent">
          <div className="flex items-center gap-3 overflow-hidden flex-1">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-sage to-emerald-600 flex items-center justify-center shadow-lg shadow-brand-sage/20 font-bold text-lg transform group-hover/panel:scale-105 transition-transform duration-300 shrink-0">
                {activeProfile ? (activeProfile.name || '?').charAt(0) : '?'}
              </div>
              <div className="min-w-0 flex-1">
                {isEditingName ? (
                    <div className="flex items-center gap-2 mb-1">
                        <input 
                            type="text" 
                            value={editedName}
                            onChange={(e) => setEditedName(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleNameSave();
                                if (e.key === 'Escape') {
                                    setEditedName(activeProfile?.name || '');
                                    setIsEditingName(false);
                                }
                            }}
                            onBlur={handleNameSave}
                            className="bg-white/10 border border-white/20 rounded px-2 py-0.5 text-lg font-bold text-white w-full outline-none focus:border-brand-sage focus:ring-1 focus:ring-brand-sage transition-all"
                            autoFocus
                        />
                    </div>
                ) : (
                    <h2 
                      className="text-lg font-bold text-white truncate tracking-tight leading-none mb-1 flex items-center gap-2 group/title cursor-pointer hover:text-brand-sage transition-colors"
                      onClick={() => activeProfile && setIsEditingName(true)}
                      title="클릭하여 이름 수정"
                    >
                      {activeProfile ? (activeProfile.name || 'Unknown') : "프로필 선택"}
                      {activeProfile && (
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="opacity-0 group-hover/title:opacity-50 text-slate-400 hover:text-white transition-all"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      )}
                    </h2>
                )}
                <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${activeProfile?.analyzedAt ? 'bg-green-400 shadow-[0_0_8px_#4ade80]' : 'bg-red-400'}`}></span>
                    <span className="text-[10px] font-medium text-slate-400 uppercase tracking-widest">
                      {activeProfile?.analyzedAt ? 'DNA Active' : 'Not Analyzed'}
                    </span>
                </div>
              </div>
          </div>

          {/* Action Buttons */}
          {activeProfile && (
              <div className="flex gap-2">
                {activeProfile.analyzedAt && !isOutdated && (
                  <button 
                    onClick={handleShareClick}
                    className="w-9 h-9 rounded-lg flex items-center justify-center transition-all shadow-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white shrink-0"
                    title="공유하기"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
                  </button>
                )}
                <button
                  id="style-analyze-btn"
                  onClick={handleAnalyzeClick}
                  disabled={isAnalyzing}
                  className={`text-xs font-bold px-4 py-2.5 rounded-lg flex items-center gap-2 transition-all shadow-lg border border-white/10 shrink-0 ${
                      isAnalyzing 
                        ? 'bg-white/5 text-white/50 cursor-wait' 
                        : isOutdated || !activeProfile.analyzedAt
                            ? 'bg-brand-sage text-brand-black hover:bg-white hover:scale-105 shadow-[0_0_15px_rgba(151,160,124,0.3)]' 
                            : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {isAnalyzing ? (
                      <><span className="animate-spin w-3 h-3 border-2 border-current border-t-transparent rounded-full"></span> analyzing...</>
                  ) : (
                      <>
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>
                        {isOutdated || !activeProfile.analyzedAt ? '분석 시작' : '재분석'}
                      </>
                  )}
                </button>
              </div>
          )}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col relative z-10 overflow-hidden">
          {!activeProfile ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-white/30">
                  <p className="text-sm font-medium">선택된 페르소나 없음</p>
                  <p className="text-xs opacity-50 mt-2">좌측 사이드바에서 페르소나를 선택하세요.</p>
              </div>
          ) : !activeProfile.analyzedAt ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                {hasSources ? (
                    // Case: Sources Exist but Not Analyzed
                    <>
                      <div className="w-24 h-24 rounded-full bg-brand-sage/20 border border-brand-sage/50 flex items-center justify-center mb-6 text-brand-sage shadow-[0_0_30px_rgba(151,160,124,0.2)] animate-pulse">
                          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2">데이터 준비 완료</h3>
                      <p className="text-sm text-slate-400 max-w-[240px] leading-relaxed mb-8">
                          학습할 소스가 준비되었습니다.<br/>
                          상단의 <strong>분석 시작</strong> 버튼을 눌러주세요.
                      </p>
                      <button 
                          onClick={handleAnalyzeClick}
                          disabled={isAnalyzing}
                          className="px-8 py-3 bg-brand-sage text-brand-black rounded-full text-sm font-bold hover:bg-white hover:scale-105 transition-all shadow-xl flex items-center gap-2"
                      >
                          {isAnalyzing ? '분석 중...' : '지금 분석 시작하기'}
                      </button>
                    </>
                ) : (
                    // Case: No Sources
                    <>
                      <div className="w-24 h-24 rounded-full border border-dashed border-white/20 flex items-center justify-center mb-6 text-white/20 animate-[spin_10s_linear_infinite]">
                          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2">Style DNA Empty</h3>
                      <p className="text-sm text-slate-400 max-w-[240px] leading-relaxed mb-6">
                          학습 데이터가 없습니다.<br/>
                          데이터를 추가해야 문체 분석이 가능합니다.
                      </p>
                      <Link to="/app/sources" className="px-5 py-2.5 bg-white/10 text-white rounded-full text-xs font-bold hover:bg-brand-sage hover:text-brand-black transition-all border border-white/10 hover:border-transparent flex items-center gap-2">
                          + 지식 베이스에 글 추가하기
                      </Link>
                    </>
                )}
              </div>
          ) : (
              <div className="flex flex-col h-full overflow-y-auto px-6 py-4 custom-scrollbar space-y-6">
                
                {/* 1. Executive Summary Card */}
                <div className="relative bg-white/5 rounded-2xl p-6 border border-white/10 backdrop-blur-sm shadow-xl flex-shrink-0">
                    <div className="text-[10px] font-bold text-brand-sage uppercase tracking-widest mb-3 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 bg-brand-sage rounded-full animate-pulse"></span>
                      Executive Summary
                    </div>
                    {/* Fixed Height with Scroll for consistency */}
                    <div className="max-h-[120px] overflow-y-auto custom-scrollbar pr-2">
                       <p className="text-base text-slate-200 font-serif leading-relaxed italic">
                         "{activeProfile.analysisRaw}"
                       </p>
                    </div>
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                   {/* 2. Visual Trait Bars */}
                   {traits && (
                     <div className="space-y-1">
                         <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">Personality Matrix</div>
                         <TraitBar 
                           label="Tone" 
                           value={traits.emotion} 
                           leftLabel="Logical" 
                           rightLabel="Emotional" 
                           color="#97A07C" 
                         />
                         <TraitBar 
                           label="Formality" 
                           value={traits.formality} 
                           leftLabel="Casual" 
                           rightLabel="Formal" 
                           color="#6366f1" 
                         />
                         <TraitBar 
                           label="Density" 
                           value={traits.length} 
                           leftLabel="Concise" 
                           rightLabel="Detailed" 
                           color="#f43f5e" 
                         />
                     </div>
                   )}

                   {/* 3. Level 5: Variance */}
                   {level5 && (
                       <div className="bg-gradient-to-br from-white/5 to-white/0 rounded-2xl p-5 border border-white/10 relative overflow-hidden flex flex-col h-full min-h-[200px]">
                         <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/10 rounded-full blur-2xl pointer-events-none"></div>
                         
                         <div className="text-[10px] font-bold text-rose-300 uppercase tracking-widest mb-4 flex items-center gap-2 shrink-0 relative z-10">
                             <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" /></svg>
                             Human Touch DNA (Variance)
                         </div>
                         
                         <div className="space-y-4 overflow-y-auto pr-2 relative z-10 flex-1 custom-scrollbar">
                             <div>
                               <div className="text-[10px] text-slate-500 mb-2">종결어미 패턴 (Endings)</div>
                               <div className="flex flex-wrap gap-2">
                                   {/* SAFE RENDER */}
                                   {(Array.isArray(level5?.endingHabits) ? level5.endingHabits : []).map((habit, i) => (
                                     <span key={i} className="px-2 py-1 bg-rose-500/10 border border-rose-500/20 rounded text-xs text-rose-200 font-medium">
                                         {habit}
                                     </span>
                                   ))}
                               </div>
                             </div>

                             <div>
                               <div className="text-[10px] text-slate-500 mb-2">습관 & 버릇 (Quirks)</div>
                               <div className="flex flex-wrap gap-2">
                                   {/* SAFE RENDER */}
                                   {(Array.isArray(level5?.humanQuirks) ? level5.humanQuirks : []).map((quirk, i) => (
                                     <span key={i} className="px-2 py-1 bg-white/5 border border-white/10 rounded text-xs text-slate-300">
                                         {quirk}
                                     </span>
                                   ))}
                               </div>
                             </div>

                             <div>
                               <div className="text-[10px] text-slate-500 mb-1">문장 호흡 (Breathing)</div>
                               <p className="text-xs text-slate-300 leading-relaxed opacity-80">{level5.sentenceBreathing}</p>
                             </div>
                         </div>
                       </div>
                   )}
                </div>

                {/* 4. Signature Keywords Cloud */}
                <div>
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 pl-1">Signature Keywords</div>
                    <div className="flex flex-wrap gap-2">
                      {/* SAFE RENDER */}
                      {(Array.isArray(activeProfile.keywords) ? activeProfile.keywords : []).map((k, idx) => (
                          <span key={idx} className="text-xs font-medium text-slate-300 bg-white/5 px-3 py-1.5 rounded-full border border-white/5 hover:border-brand-sage/50 hover:text-brand-sage hover:bg-brand-sage/10 transition-all cursor-default">
                            #{k}
                          </span>
                      ))}
                    </div>
                </div>

                {/* Delete Action */}
                {!isWidget && (
                  <div className="pt-8 pb-4 flex justify-center opacity-30 hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => onDeleteProfile(activeProfile.id || '')}
                        className="text-[10px] text-red-400 hover:text-red-300 transition-colors flex items-center gap-2 border-b border-transparent hover:border-red-400 pb-0.5"
                      >
                        Delete Profile DNA
                      </button>
                  </div>
                )}
              </div>
          )}
        </div>
      </div>

      {/* --- HIDDEN EXPORT CONTAINER (FOR HTML2CANVAS) --- */}
      {/* 
          This container replicates the style card but without scrollbars.
          It's positioned off-screen.
          On mobile, we enforce a 4:5 ratio via fixed width/height class logic.
      */}
      {activeProfile && traits && (
        <div 
          ref={exportContainerRef}
          className="fixed top-[-9999px] left-[-9999px] bg-[#1A1D21] text-white p-8 flex flex-col justify-between font-sans"
          style={{
             width: window.innerWidth < 768 ? '400px' : '600px', // Mobile: Fixed Width
             height: window.innerWidth < 768 ? '500px' : 'auto', // Mobile: 4:5 Ratio (400x500)
             aspectRatio: window.innerWidth < 768 ? '4/5' : 'auto'
          }}
        >
           {/* Background Decor */}
           <div className="absolute top-0 right-0 w-64 h-64 bg-brand-sage rounded-full opacity-10 blur-[80px]"></div>
           <div className="absolute bottom-0 left-0 w-48 h-48 bg-indigo-500 rounded-full opacity-10 blur-[60px]"></div>

           {/* Content */}
           <div className="relative z-10 space-y-8 flex-1">
              {/* Header */}
              <div className="flex items-center gap-4 border-b border-white/10 pb-6">
                 <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-sage to-emerald-600 flex items-center justify-center font-bold text-2xl shadow-lg shrink-0">
                    {activeProfile.name?.charAt(0)}
                 </div>
                 <div>
                    <h2 className="text-2xl font-bold">{activeProfile.name}</h2>
                    <p className="text-xs text-brand-sage font-bold uppercase tracking-widest mt-1">Digital Twin DNA Profile</p>
                 </div>
              </div>

              {/* Personality Matrix */}
              <div className="space-y-2">
                 <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Personality Matrix</div>
                 <TraitBar label="Tone" value={traits.emotion} leftLabel="Logical" rightLabel="Emotional" color="#97A07C" />
                 <TraitBar label="Formality" value={traits.formality} leftLabel="Casual" rightLabel="Formal" color="#6366f1" />
                 <TraitBar label="Density" value={traits.length} leftLabel="Concise" rightLabel="Detailed" color="#f43f5e" />
              </div>

              {/* Human Touch (Simplified for Card) */}
              <div className="bg-white/5 rounded-xl p-5 border border-white/5">
                 <div className="text-[10px] font-bold text-rose-300 uppercase tracking-widest mb-3">Human Touch (Variance)</div>
                 <div className="flex flex-wrap gap-2">
                    {/* SAFE RENDER */}
                    {(Array.isArray(level5?.humanQuirks) ? level5.humanQuirks : []).slice(0, 3).map((q, i) => (
                       <span key={i} className="px-2 py-1 bg-white/5 rounded text-xs text-slate-300">{q}</span>
                    ))}
                    {(Array.isArray(level5?.endingHabits) ? level5.endingHabits : []).slice(0, 2).map((h, i) => (
                       <span key={i} className="px-2 py-1 bg-rose-500/10 text-rose-200 rounded text-xs">{h}</span>
                    ))}
                 </div>
              </div>

              {/* Keywords */}
              <div>
                 <div className="flex flex-wrap gap-2">
                    {/* SAFE RENDER */}
                    {(Array.isArray(activeProfile.keywords) ? activeProfile.keywords : []).slice(0, 6).map((k, i) => (
                       <span key={i} className="text-xs font-medium text-slate-400">#{k}</span>
                    ))}
                 </div>
              </div>
           </div>

           {/* Footer */}
           <div className="relative z-10 pt-8 mt-auto border-t border-white/5 flex justify-between items-center">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Generated by SEO-i</span>
              <div className="flex items-center gap-1">
                 <div className="w-2 h-2 bg-brand-sage rounded-full"></div>
                 <span className="text-[10px] text-white">seo-i.com</span>
              </div>
           </div>
        </div>
      )}

      {/* --- CELEBRATION MODAL --- */}
      {showCelebration && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setShowCelebration(false)}></div>
           <div className="relative bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center overflow-hidden animate-[scaleIn_0.3s_ease-out] z-10">
              
              {/* Confetti Decor */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <div className="absolute top-[10%] left-[10%] text-2xl animate-[bounce_2s_infinite]">✨</div>
                  <div className="absolute top-[20%] right-[10%] text-xl animate-[bounce_2.5s_infinite]">🎉</div>
                  <div className="absolute bottom-[20%] left-[20%] text-xl animate-[bounce_1.5s_infinite]">🎈</div>
                  <div className="absolute top-[-10%] left-[50%] w-2 h-20 bg-gradient-to-b from-brand-sage to-transparent opacity-30 rotate-45"></div>
              </div>

              <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6 text-4xl shadow-lg animate-[bounce_1s]">
                  🧬
              </div>
              
              <h3 className="text-2xl font-extrabold text-brand-black mb-3">분석 완료!</h3>
              <p className="text-slate-600 mb-8 leading-relaxed text-sm">
                  스타일 DNA 추출이 성공적으로 끝났습니다.<br/>
                  <span className="font-bold text-brand-sage">나만의 디지털 트윈</span>이 준비되었습니다.
              </p>
              
              <div className="flex flex-col gap-3">
                  <button
                      onClick={() => { setShowCelebration(false); handleShareClick(); }}
                      className="w-full py-3.5 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-xl hover:-translate-y-0.5 flex items-center justify-center gap-2"
                  >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                      분석 결과 공유하기
                  </button>
                  <button
                      onClick={() => setShowCelebration(false)}
                      className="w-full py-3.5 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors text-sm"
                  >
                      결과 확인하기
                  </button>
              </div>
           </div>
        </div>
      )}

      {/* --- SHARE MODAL --- */}
      {isShareModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
           <div className="absolute inset-0 bg-brand-black/80 backdrop-blur-md transition-opacity" onClick={() => setIsShareModalOpen(false)}></div>
           <div className="relative bg-[#1A1D21] border border-white/10 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] animate-[scaleIn_0.2s_ease-out]">
              
              <div className="p-4 border-b border-white/10 flex justify-between items-center">
                 <h3 className="text-white font-bold text-lg">Share DNA</h3>
                 <button onClick={() => setIsShareModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                 {/* Image Preview */}
                 <div className="bg-black/50 rounded-xl overflow-hidden border border-white/10 flex justify-center items-center min-h-[200px]">
                    {shareImage ? (
                       <img src={shareImage} alt="Profile Card" className="max-w-full max-h-[300px] object-contain shadow-lg rounded-lg" />
                    ) : (
                       <div className="flex flex-col items-center gap-2 text-slate-500">
                          <span className="w-5 h-5 border-2 border-slate-500 border-t-transparent rounded-full animate-spin"></span>
                          <span className="text-xs">Generating Image...</span>
                       </div>
                    )}
                 </div>

                 {/* Caption Input */}
                 <div>
                    <div className="flex justify-between items-center mb-2">
                       <label className="text-xs font-bold text-slate-400 uppercase">Analysis Summary</label>
                       {isGeneratingCaption && <span className="text-[10px] text-brand-sage animate-pulse">Analyzing...</span>}
                    </div>
                    <textarea 
                       value={shareCaption}
                       onChange={(e) => setShareCaption(e.target.value)}
                       className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-slate-200 outline-none focus:border-brand-sage transition-colors resize-none h-24"
                       placeholder="AI writing summary..."
                    />
                 </div>
              </div>

              <div className="p-4 border-t border-white/10 bg-white/5 flex gap-3">
                 <button 
                    onClick={downloadImage}
                    disabled={!shareImage}
                    className="flex-1 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-bold transition-all disabled:opacity-50"
                 >
                    이미지 저장
                 </button>
                 <button 
                    onClick={shareNative}
                    disabled={!shareImage}
                    className="flex-[2] py-3 bg-brand-sage text-brand-black hover:bg-white rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                    SNS 공유
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};