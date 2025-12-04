
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { DigitalTwinProfile, SourceMaterial, GeneratedContent } from '../types.ts';

interface DashboardHomeProps {
  activeProfile: DigitalTwinProfile | null;
  recentSources: SourceMaterial[];
  recentHistory: GeneratedContent[];
  onProfileChange?: (id: string) => void;
  onAddProfile?: () => void;
  isMobile?: boolean;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({ 
   activeProfile, 
   recentSources, 
   recentHistory,
   onProfileChange,
   onAddProfile,
   isMobile
}) => {
   
   // Filter Sources based on Active Profile
   const filteredSources = useMemo(() => {
      if (!activeProfile?.id) return recentSources;
      return recentSources.filter(source => source.metadata?.profileId === activeProfile.id);
   }, [recentSources, activeProfile]);

   // Filter History based on Active Profile
   const filteredHistory = useMemo(() => {
      if (!activeProfile?.id) return recentHistory;
      return recentHistory.filter(item => item.profileId === activeProfile.id);
   }, [recentHistory, activeProfile]);

   // Helper: Format relative time
   const getRelativeTime = (timestamp: number) => {
      const diff = Date.now() - timestamp;
      const mins = Math.floor(diff / 60000);
      const hours = Math.floor(mins / 60);
      const days = Math.floor(hours / 24);
      if (mins < 1) return '방금 전';
      if (mins < 60) return `${mins}분 전`;
      if (hours < 24) return `${hours}시간 전`;
      return `${days}일 전`;
   };

   return (
      <div className="h-full flex flex-col overflow-y-auto custom-scrollbar bg-white relative">
         {/* Background Aurora */}
         {activeProfile && (
            <div className="absolute top-0 left-0 right-0 h-[500px] bg-gradient-to-b from-brand-sage/5 to-transparent -z-10 pointer-events-none"></div>
         )}

         <div className={`w-full max-w-7xl mx-auto px-6 lg:px-8 py-8 flex flex-col gap-8 ${isMobile ? 'pb-24' : ''}`}>
            
            {/* 1. Identity Passport (Who am I?) */}
            <section className="animate-[slideIn_0.4s_ease-out]">
               <div className={`bg-white/80 backdrop-blur-md border border-slate-100 rounded-[1.5rem] flex flex-col md:flex-row items-center md:items-start shadow-[0_10px_30px_-10px_rgba(0,0,0,0.05)] relative overflow-hidden group ${isMobile ? 'p-5 gap-4' : 'p-6 gap-6 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.08)] transition-all duration-500'}`}>
                  
                  {/* Mobile: Compact Header */}
                  {isMobile ? (
                     <div className="w-full">
                        <div className="flex items-center justify-between mb-3">
                           <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-xl bg-brand-black text-white flex items-center justify-center text-xl font-bold shadow-lg shrink-0">
                                 {activeProfile ? (activeProfile.name || '?').charAt(0) : '?'}
                              </div>
                              <div>
                                 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse"></span>
                                    Identity
                                 </div>
                                 <h2 className="text-xl font-extrabold text-brand-black truncate max-w-[150px]">
                                    {activeProfile ? activeProfile.name : "Select Profile"}
                                 </h2>
                              </div>
                           </div>
                           
                           {/* Simple Profile Switcher Trigger for Mobile */}
                           {onProfileChange && (
                              <button onClick={() => {/* Trigger Profile Modal - Ideally handled by BottomNav MY tab */}} className="text-xs bg-slate-100 px-3 py-1.5 rounded-full font-bold text-slate-500">
                                 변경
                              </button>
                           )}
                        </div>
                        
                        {activeProfile ? (
                           <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                              <p className="text-xs text-slate-600 font-serif italic leading-relaxed line-clamp-2">
                                 "{activeProfile.analysisRaw || "아직 분석되지 않은 프로필입니다."}"
                              </p>
                           </div>
                        ) : (
                           <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-center">
                              <p className="text-xs text-slate-400">프로필을 선택해주세요.</p>
                           </div>
                        )}
                        
                        <div className="mt-4 flex gap-2">
                           <Link to="/app/style" className="flex-1 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-center text-slate-600 shadow-sm">
                              DNA 분석
                           </Link>
                           <Link to="/app/generate" className="flex-1 py-2.5 bg-brand-black text-white rounded-xl text-xs font-bold text-center shadow-md">
                              글쓰기
                           </Link>
                        </div>
                     </div>
                  ) : (
                     // Desktop Layout (Existing)
                     <>
                        <div className="flex-shrink-0 relative">
                           <div className="w-20 h-20 lg:w-24 lg:h-24 rounded-[1.2rem] bg-brand-black text-white flex items-center justify-center text-3xl font-bold shadow-xl group-hover:scale-105 transition-transform duration-500 rotate-3 group-hover:rotate-0">
                              {activeProfile ? (activeProfile.name || '?').charAt(0) : '?'}
                           </div>
                           {activeProfile?.analyzedAt && (
                              <div className="absolute -bottom-1.5 -right-1.5 bg-white p-1 rounded-full shadow-sm">
                                 <div className="w-6 h-6 bg-green-500 rounded-full border-2 border-white flex items-center justify-center" title="Style DNA Active">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="text-white"><polyline points="20 6 9 17 4 12"/></svg>
                                 </div>
                              </div>
                           )}
                        </div>

                        <div className="flex-1 text-center md:text-left min-w-0 w-full flex flex-col justify-center h-full pt-1">
                           <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
                              <div>
                                 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1.5 justify-center md:justify-start">
                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse"></span>
                                    Current Persona
                                 </div>
                                 <h2 className="text-2xl lg:text-3xl font-extrabold text-brand-black truncate tracking-tight">
                                    {activeProfile ? activeProfile.name : "페르소나를 선택하세요"}
                                 </h2>
                              </div>
                              
                              <div className="flex gap-2 justify-center md:justify-end">
                                 {activeProfile ? (
                                    <>
                                       <Link to="/app/style" className="px-4 py-2 bg-white border border-slate-200 rounded-full text-[11px] font-bold text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
                                          DNA 리포트
                                       </Link>
                                       <Link to="/app/generate" className="px-5 py-2 bg-brand-black text-white rounded-full text-[11px] font-bold hover:bg-slate-800 transition-all shadow-lg flex items-center gap-1.5 animate-bounce-subtle">
                                          <span>글쓰기 시작</span>
                                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                                       </Link>
                                    </>
                                 ) : (
                                    <Link to="/app/style" className="px-5 py-2.5 bg-brand-black text-white rounded-full text-xs font-bold animate-pulse">
                                       + 첫 페르소나 생성하기
                                    </Link>
                                 )}
                              </div>
                           </div>
                           
                           {activeProfile ? (
                              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 relative">
                                 <div className="absolute top-0 left-4 -translate-y-1/2 bg-white px-2 py-0.5 rounded-full border border-slate-100 shadow-sm">
                                    <span className="text-[9px] font-bold text-slate-400 uppercase">Analysis Summary</span>
                                 </div>
                                 <p className="text-sm text-slate-600 font-serif italic leading-relaxed line-clamp-3">
                                    "{activeProfile.analysisRaw || "아직 분석되지 않은 프로필입니다. 스타일 DNA를 분석하여 나만의 문체를 완성하세요."}"
                                 </p>
                              </div>
                           ) : (
                              <p className="text-slate-400 text-xs">
                                 왼쪽 사이드바에서 프로필을 선택하거나 새로 만들어주세요.
                              </p>
                           )}
                        </div>
                     </>
                  )}
               </div>
            </section>

            {/* 2. Bottom Grid: Arsenal & Continuity */}
            <section className={`grid gap-8 animate-[slideIn_0.6s_ease-out] ${isMobile ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
               
               {/* Left: Knowledge Arsenal */}
               <div className="flex flex-col gap-4 min-w-0">
                  <div className="flex items-center justify-between px-1">
                     <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm">🧠</span>
                        Knowledge Arsenal
                     </h3>
                     <Link to="/app/sources" className="text-[10px] font-bold text-slate-400 hover:text-brand-black transition-colors bg-slate-50 px-2.5 py-1 rounded-full">Manage</Link>
                  </div>
                  
                  {/* Mobile: Horizontal Scroll, Desktop: Vertical Stack */}
                  <div className={`${isMobile ? 'flex overflow-x-auto gap-4 pb-4 -mx-6 px-6 snap-x snap-mandatory' : 'space-y-3'}`}>
                     {filteredSources.slice(0, 3).map(source => (
                        <div key={source.id} className={`group bg-white p-4 rounded-2xl border border-slate-100 hover:border-slate-200 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:shadow-[0_8px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between cursor-default flex-shrink-0 ${isMobile ? 'w-[85%] snap-center' : ''}`}>
                           <div className="flex items-center gap-3 min-w-0 overflow-hidden w-full">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110 ${source.type === 'file' ? 'bg-orange-50 text-orange-500' : 'bg-blue-50 text-blue-500'}`}>
                                 {source.type === 'file' ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                                 ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                                 )}
                              </div>
                              <div className="min-w-0 flex-1">
                                 <h4 className="text-sm font-bold text-slate-700 truncate group-hover:text-brand-black transition-colors">{source.title}</h4>
                                 <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[9px] text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded">{source.category === 'STYLE' ? 'Style' : 'Ref'}</span>
                                    <span className="text-[9px] text-slate-300">{getRelativeTime(source.dateAdded)}</span>
                                 </div>
                              </div>
                           </div>
                           {!isMobile && (
                              <Link 
                                 to="/app/generate"
                                 state={{ initialTopic: `[Source: ${source.title}] 에 대한 글 써줘` }}
                                 className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 bg-brand-black text-white text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all shadow-md hover:bg-slate-800 whitespace-nowrap"
                              >
                                 Use This
                              </Link>
                           )}
                        </div>
                     ))}
                     {filteredSources.length === 0 && (
                        <div className={`p-8 text-center border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/30 ${isMobile ? 'w-full' : ''}`}>
                           <p className="text-xs text-slate-400 mb-2 font-medium">이 페르소나에 등록된 소스가 없습니다.</p>
                           <Link to="/app/sources" className="text-[10px] font-bold text-brand-sage bg-brand-sage/10 px-3 py-1.5 rounded-full hover:bg-brand-sage hover:text-white transition-all">소스 추가하기</Link>
                        </div>
                     )}
                  </div>
               </div>

               {/* Right: Stream Continuity */}
               <div className="flex flex-col gap-4 min-w-0">
                  <div className="flex items-center justify-between px-1">
                     <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-brand-sage/10 text-brand-sage flex items-center justify-center text-sm">📝</span>
                        Recent Drafts
                     </h3>
                     <Link to="/app/history" className="text-[10px] font-bold text-slate-400 hover:text-brand-black transition-colors bg-slate-50 px-2.5 py-1 rounded-full">View All</Link>
                  </div>

                  <div className={`${isMobile ? 'flex overflow-x-auto gap-4 pb-4 -mx-6 px-6 snap-x snap-mandatory' : 'space-y-3'}`}>
                     {filteredHistory.slice(0, 3).map(item => (
                        <Link to="/app/history" key={item.id} className={`group block bg-white p-4 rounded-2xl border border-slate-100 hover:border-brand-sage/30 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:shadow-[0_8px_20px_rgba(0,0,0,0.04)] hover:-translate-y-0.5 transition-all flex-shrink-0 ${isMobile ? 'w-[85%] snap-center' : ''}`}>
                           <div className="flex justify-between items-start mb-2">
                              <span className="text-[9px] font-bold uppercase px-2 py-0.5 bg-slate-50 text-slate-500 rounded border border-slate-100 group-hover:bg-brand-black group-hover:text-white group-hover:border-transparent transition-colors">
                                 {item.contentType}
                              </span>
                              <span className="text-[9px] text-slate-300 group-hover:text-slate-400 transition-colors font-medium">
                                 {getRelativeTime(item.createdAt)}
                              </span>
                           </div>
                           <h4 className="text-sm font-bold text-slate-800 line-clamp-1 group-hover:text-brand-sage transition-colors mb-1.5">
                              {item.originalTopic.replace(/\[Platform:.*?\]\n?/, '')}
                           </h4>
                           <p className="text-xs text-slate-400 line-clamp-1 leading-relaxed">
                              {item.content.substring(0, 80)}...
                           </p>
                        </Link>
                     ))}
                     {filteredHistory.length === 0 && (
                        <div className={`p-8 text-center border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/30 ${isMobile ? 'w-full' : ''}`}>
                           <p className="text-xs text-slate-400 font-medium">이 페르소나로 작성된 글이 없습니다.</p>
                        </div>
                     )}
                  </div>
               </div>

            </section>

         </div>
      </div>
   );
};
