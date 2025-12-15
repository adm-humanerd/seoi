
import React, { useMemo, useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import parse from 'html-react-parser';
import { DigitalTwinProfile, SourceMaterial, GeneratedContent, Campaign, ContentType } from '../types.ts';
import { getCleanTextFromHtml } from '../utils/editorUtils.ts';
import { fetchCampaigns } from '../services/databaseService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';

// Helper: Smart Content Renderer (Markdown vs HTML)
const ContentRenderer: React.FC<{ content: string }> = ({ content }) => {
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(content);
  if (isHtml) {
    return <>{parse(content)}</>;
  }
  return <ReactMarkdown>{content}</ReactMarkdown>;
};

interface DashboardHomeProps {
  activeProfile: DigitalTwinProfile | null;
  recentSources: SourceMaterial[];
  recentHistory: GeneratedContent[];
  onProfileChange?: (id: string) => void;
  onAddProfile?: () => void;
  isMobile?: boolean;
  profiles?: DigitalTwinProfile[];
  isProfilesLoading?: boolean;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({ 
   activeProfile, 
   recentSources, 
   recentHistory,
   onProfileChange,
   onAddProfile,
   isMobile,
   profiles = [],
   isProfilesLoading = false
}) => {
   const { user } = useAuth();
   const navigate = useNavigate();
   const [showMobileProfileSwitcher, setShowMobileProfileSwitcher] = useState(false);
   
   // Campaigns State (for Strategy Center)
   const [activeCampaigns, setActiveCampaigns] = useState<Campaign[]>([]);
   
   // Viewer State
   const [viewingItem, setViewingItem] = useState<GeneratedContent | null>(null);
   const [copiedId, setCopiedId] = useState<string | null>(null);

   // Fetch Recent Campaigns
   useEffect(() => {
      if (user && activeProfile?.id) {
         fetchCampaigns(user.id, activeProfile.id).then(data => {
            // Show only active or planning campaigns
            setActiveCampaigns(data.filter(c => c.status !== 'COMPLETED').slice(0, 3));
         });
      }
   }, [user, activeProfile?.id]);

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

   const handleCopy = (text: string, id: string) => {
      const isHtml = /<\/?[a-z][\s\S]*>/i.test(text);
      let clipboardText = text;
      if (isHtml) {
         clipboardText = getCleanTextFromHtml(text);
      }
      navigator.clipboard.writeText(clipboardText);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
   };

   const handleOsmuClick = (item: GeneratedContent) => {
      const isHtml = /<\/?[a-z][\s\S]*>/i.test(item.content);
      let plainText = item.content;
      if (isHtml) {
         plainText = getCleanTextFromHtml(item.content);
      }
      
      navigate('/app/osmu', { 
          state: { 
              sourceContent: plainText, 
              targetType: item.contentType 
          } 
      });
   };

   // Render Skeleton when loading
   if (isProfilesLoading) {
      return (
         <div className="h-full bg-white relative overflow-y-auto custom-scrollbar">
            <div className={`w-full max-w-7xl mx-auto px-6 lg:px-8 py-8 flex flex-col gap-8 ${isMobile ? 'pb-8' : ''}`}>
               <div className="bg-white border border-slate-100 rounded-[1.5rem] p-6 h-64 animate-pulse shadow-sm flex flex-col justify-center gap-4">
                  <div className="flex gap-4 items-center">
                     <div className="w-20 h-20 bg-slate-100 rounded-[1.2rem]"></div>
                     <div className="flex-1 space-y-3">
                        <div className="h-4 bg-slate-100 w-32 rounded"></div>
                        <div className="h-8 bg-slate-100 w-64 rounded"></div>
                     </div>
                  </div>
                  <div className="h-4 bg-slate-100 w-full max-w-md rounded mt-2"></div>
               </div>
               <div className={`grid gap-8 ${isMobile ? 'grid-cols-1 gap-10' : 'grid-cols-1 lg:grid-cols-2'}`}>
                  <div className="space-y-4">
                     <div className="h-6 bg-slate-100 w-40 rounded"></div>
                     <div className="h-20 bg-slate-50 rounded-2xl animate-pulse"></div>
                  </div>
               </div>
            </div>
         </div>
      );
   }

   return (
      <div className="h-full flex flex-col overflow-y-auto custom-scrollbar bg-white relative">
         {/* Background Aurora */}
         {activeProfile && (
            <div className="absolute top-0 left-0 right-0 h-[500px] bg-gradient-to-b from-brand-sage/5 to-transparent -z-10 pointer-events-none"></div>
         )}

         <div className={`w-full max-w-7xl mx-auto px-6 lg:px-8 py-8 flex flex-col gap-8 ${isMobile ? 'pb-8' : ''}`}>
            
            {/* 1. Identity Passport (Who am I?) */}
            <section className="animate-[slideIn_0.4s_ease-out]">
               <div className={`bg-white/80 backdrop-blur-md border border-slate-100 rounded-[1.5rem] flex flex-col md:flex-row items-center md:items-start shadow-[0_10px_30px_-10px_rgba(0,0,0,0.05)] relative group ${isMobile ? 'overflow-visible p-5 gap-4 z-20' : 'overflow-hidden p-6 gap-6 hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.08)] transition-all duration-500'}`}>
                  
                  {/* ... (Mobile Logic Preserved) ... */}
                  {isMobile ? (
                     <div className="w-full">
                        <div className="flex items-center justify-between mb-3 relative">
                           <div className="flex items-center gap-3" onClick={() => setShowMobileProfileSwitcher(!showMobileProfileSwitcher)}>
                              <div className="w-12 h-12 rounded-xl bg-brand-black text-white flex items-center justify-center text-xl font-bold shadow-lg shrink-0">
                                 {activeProfile ? (activeProfile.name || '?').charAt(0) : '?'}
                              </div>
                              <div>
                                 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse"></span>
                                    사용 중인 페르소나
                                 </div>
                                 <h2 className="text-xl font-extrabold text-brand-black truncate max-w-[150px] flex items-center gap-2">
                                    {activeProfile ? activeProfile.name : "페르소나 선택"}
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`text-slate-400 transition-transform ${showMobileProfileSwitcher ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"/></svg>
                                 </h2>
                              </div>
                           </div>
                           <button onClick={() => setShowMobileProfileSwitcher(!showMobileProfileSwitcher)} className="text-xs bg-slate-100 px-3 py-1.5 rounded-full font-bold text-slate-500 active:bg-slate-200 transition-colors">바꾸기</button>
                           {showMobileProfileSwitcher && (
                              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 z-[60] animate-[slideIn_0.1s_ease-out] overflow-hidden">
                                 <div className="p-2 space-y-1 max-h-[300px] overflow-y-auto custom-scrollbar">
                                    {profiles.map(p => (
                                       <button key={p.id} onClick={() => { if (onProfileChange && p.id) { onProfileChange(p.id); setShowMobileProfileSwitcher(false); } }} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-colors ${activeProfile?.id === p.id ? 'bg-brand-sage/10 text-brand-black' : 'text-slate-500 hover:bg-slate-50'}`}>
                                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${activeProfile?.id === p.id ? 'bg-brand-sage text-white' : 'bg-slate-200'}`}>{(p.name || '?').charAt(0)}</div>
                                          <span className="font-bold text-sm truncate">{p.name}</span>
                                       </button>
                                    ))}
                                    <button onClick={() => { if (onAddProfile) { onAddProfile(); setShowMobileProfileSwitcher(false); } }} className="w-full flex items-center gap-3 p-3 rounded-xl text-slate-400 hover:bg-slate-50 border-t border-slate-50 mt-1"><div className="w-8 h-8 rounded-full border border-dashed border-slate-300 flex items-center justify-center font-bold text-lg">+</div><span className="font-bold text-sm">새 페르소나 만들기</span></button>
                                 </div>
                              </div>
                           )}
                        </div>
                        {activeProfile ? (
                           <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 shadow-sm"><p className="text-xs text-slate-600 font-serif italic leading-relaxed line-clamp-2">"{activeProfile.analysisRaw || "아직 분석되지 않은 프로필이에요."}"</p></div>
                        ) : (
                           <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-center"><p className="text-xs text-slate-400">페르소나를 먼저 선택해주세요.</p></div>
                        )}
                        <div className="mt-4 flex gap-3">
                           <Link to="/app/style" className="flex-1 py-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-center text-slate-600 shadow-sm active:scale-95 transition-transform">분석 결과</Link>
                           <Link to="/app/generate" className="flex-[2] py-3 bg-brand-black text-white rounded-xl text-xs font-bold text-center shadow-md active:scale-95 transition-transform flex items-center justify-center gap-2"><span>글쓰기 시작</span></Link>
                        </div>
                     </div>
                  ) : (
                     // Desktop Layout
                     <>
                        <div className="flex-shrink-0 relative">
                           <div className="w-20 h-20 lg:w-24 lg:h-24 rounded-[1.2rem] bg-brand-black text-white flex items-center justify-center text-3xl font-bold shadow-xl group-hover:scale-105 transition-transform duration-500 rotate-3 group-hover:rotate-0">
                              {activeProfile ? (activeProfile.name || '?').charAt(0) : '?'}
                           </div>
                           {activeProfile?.analyzedAt && (
                              <div className="absolute -bottom-1.5 -right-1.5 bg-white p-1 rounded-full shadow-sm">
                                 <div className="w-6 h-6 bg-green-500 rounded-full border-2 border-white flex items-center justify-center" title="Style DNA Active"><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="text-white"><polyline points="20 6 9 17 4 12"/></svg></div>
                              </div>
                           )}
                        </div>

                        <div className="flex-1 text-center md:text-left min-w-0 w-full flex flex-col justify-center h-full pt-1">
                           <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
                              <div>
                                 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-1.5 justify-center md:justify-start">
                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse"></span>
                                    사용 중인 페르소나
                                 </div>
                                 <h2 className="text-2xl lg:text-3xl font-extrabold text-brand-black truncate tracking-tight">
                                    {activeProfile ? `${activeProfile.name}님, 오늘은 어떤 글을 써볼까요?` : "페르소나를 선택해주세요"}
                                 </h2>
                              </div>
                              
                              <div className="flex gap-2 justify-center md:justify-end">
                                 {activeProfile ? (
                                    <>
                                       <Link to="/app/style" className="px-4 py-2 bg-white border border-slate-200 rounded-full text-[11px] font-bold text-slate-600 hover:bg-slate-50 transition-all shadow-sm">
                                          스타일 분석 결과
                                       </Link>
                                       <Link to="/app/generate" className="px-5 py-2 bg-brand-black text-white rounded-full text-[11px] font-bold hover:bg-slate-800 transition-all shadow-lg flex items-center gap-1.5 animate-bounce-subtle">
                                          <span>글쓰기 시작</span>
                                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                                       </Link>
                                    </>
                                 ) : (
                                    <Link to="/app/style" className="px-5 py-2.5 bg-brand-black text-white rounded-full text-xs font-bold animate-pulse">+ 첫 페르소나 만들기</Link>
                                 )}
                              </div>
                           </div>
                           
                           {activeProfile ? (
                              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 relative">
                                 <div className="absolute top-0 left-4 -translate-y-1/2 bg-white px-2 py-0.5 rounded-full border border-slate-100 shadow-sm">
                                    <span className="text-[9px] font-bold text-slate-400 uppercase">스타일 분석 요약</span>
                                 </div>
                                 <p className="text-sm text-slate-600 font-serif italic leading-relaxed line-clamp-3">
                                    "{activeProfile.analysisRaw || "아직 문체 분석이 안 됐어요. 스타일 DNA를 분석하면 나만의 문체로 글을 쓸 수 있습니다."}"
                                 </p>
                              </div>
                           ) : (
                              <p className="text-slate-400 text-xs">왼쪽 사이드바에서 페르소나를 선택하거나 새로 만들어주세요.</p>
                           )}
                        </div>
                     </>
                  )}
               </div>
            </section>

            {/* 2. Middle: Active Strategy Center (Planner + Quick OSMU) */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-[slideIn_0.5s_ease-out]">
               
               {/* Planner Status */}
               <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:shadow-lg transition-all flex flex-col h-full relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-4 opacity-10 text-9xl transform translate-x-4 -translate-y-4 group-hover:scale-110 transition-transform">🔭</div>
                  <div className="flex items-center justify-between mb-4 relative z-10">
                     <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-sm">🗓️</span>
                        진행 중인 기획
                     </h3>
                     <Link to="/app/planner" className="text-[10px] font-bold text-slate-400 hover:text-brand-black transition-colors bg-slate-50 px-2.5 py-1 rounded-full">기획소 가기</Link>
                  </div>
                  
                  <div className="flex-1 flex flex-col gap-2 relative z-10">
                     {activeCampaigns.length > 0 ? (
                        activeCampaigns.map(camp => (
                           <Link to="/app/planner" key={camp.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                              <div className="flex items-center gap-2 overflow-hidden">
                                 <div className="w-2 h-2 rounded-full bg-green-500 shrink-0"></div>
                                 <span className="text-sm font-bold text-slate-700 truncate">{camp.title}</span>
                              </div>
                              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-400"><polyline points="9 18 15 12 9 6"/></svg>
                           </Link>
                        ))
                     ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-400 gap-2 border-2 border-dashed border-slate-100 rounded-xl min-h-[100px]">
                           <span className="text-2xl">🌱</span>
                           <span className="text-xs">진행 중인 기획이 없어요.</span>
                           <Link to="/app/planner" className="text-xs font-bold text-brand-sage hover:underline">새 캠페인 시작하기</Link>
                        </div>
                     )}
                  </div>
               </div>

               {/* Quick OSMU Actions */}
               <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:shadow-lg transition-all flex flex-col h-full relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-4 opacity-10 text-9xl transform translate-x-4 -translate-y-4 group-hover:scale-110 transition-transform">✨</div>
                  <div className="flex items-center justify-between mb-4 relative z-10">
                     <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-yellow-50 text-yellow-600 flex items-center justify-center text-sm">⚡</span>
                        빠른 변환 (OSMU)
                     </h3>
                  </div>
                  
                  <div className="flex-1 grid grid-cols-2 gap-3 relative z-10">
                     <button onClick={() => navigate('/app/osmu', { state: { targetType: ContentType.LINKEDIN } })} className="p-3 rounded-xl bg-blue-50/50 border border-blue-100 hover:border-blue-300 hover:shadow-md transition-all text-left flex flex-col justify-between">
                        <span className="text-xl">💼</span>
                        <span className="text-xs font-bold text-blue-800">To LinkedIn</span>
                     </button>
                     <button onClick={() => navigate('/app/osmu', { state: { targetType: ContentType.INSTAGRAM } })} className="p-3 rounded-xl bg-pink-50/50 border border-pink-100 hover:border-pink-300 hover:shadow-md transition-all text-left flex flex-col justify-between">
                        <span className="text-xl">📸</span>
                        <span className="text-xs font-bold text-pink-800">To Instagram</span>
                     </button>
                     <button onClick={() => navigate('/app/osmu', { state: { targetType: ContentType.YOUTUBE_SCRIPT } })} className="p-3 rounded-xl bg-red-50/50 border border-red-100 hover:border-red-300 hover:shadow-md transition-all text-left flex flex-col justify-between">
                        <span className="text-xl">🎬</span>
                        <span className="text-xs font-bold text-red-800">To YouTube</span>
                     </button>
                     <button onClick={() => navigate('/app/osmu', { state: { targetType: ContentType.MEMO } })} className="p-3 rounded-xl bg-yellow-50/50 border border-yellow-100 hover:border-yellow-300 hover:shadow-md transition-all text-left flex flex-col justify-between">
                        <span className="text-xl">📝</span>
                        <span className="text-xs font-bold text-yellow-800">To Memo</span>
                     </button>
                  </div>
               </div>

            </section>

            {/* 3. Bottom Grid: Arsenal & Continuity */}
            <section className={`grid gap-8 animate-[slideIn_0.6s_ease-out] ${isMobile ? 'grid-cols-1 gap-10' : 'grid-cols-1 lg:grid-cols-2'}`}>
               
               {/* Left: Knowledge Arsenal */}
               <div className="flex flex-col gap-4 min-w-0">
                  <div className="flex items-center justify-between px-1">
                     <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm">🧠</span>
                        학습한 자료
                     </h3>
                     <Link to="/app/sources" className="text-[10px] font-bold text-slate-400 hover:text-brand-black transition-colors bg-slate-50 px-2.5 py-1 rounded-full">관리하기</Link>
                  </div>
                  
                  <div className={`${isMobile ? 'flex overflow-x-auto gap-3 pb-4 -mx-6 px-6 snap-x snap-mandatory scrollbar-hide' : 'space-y-3'}`}>
                     {filteredSources.slice(0, 5).map(source => (
                        <div key={source.id} className={`group bg-white p-4 rounded-2xl border border-slate-100 hover:border-slate-200 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:shadow-[0_8px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between cursor-default flex-shrink-0 ${isMobile ? 'w-[85%] min-w-[280px] snap-center border-slate-200 shadow-sm' : ''}`}>
                           <div className="flex items-center gap-3 min-w-0 overflow-hidden w-full">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110 ${source.type === 'file' ? 'bg-orange-50 text-orange-500' : 'bg-blue-50 text-blue-500'}`}>
                                 {source.type === 'file' ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                                 ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                                 )}
                              </div>
                              <div className="min-w-0">
                                 <h4 className="font-bold text-xs text-slate-700 truncate mb-0.5">{source.title}</h4>
                                 <span className="text-[10px] text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded uppercase font-bold tracking-wide">{source.category === 'STYLE' ? '스타일' : '지식'}</span>
                              </div>
                           </div>
                        </div>
                     ))}
                     {filteredSources.length === 0 && (
                        <div className={`flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-slate-100 rounded-2xl ${isMobile ? 'w-full' : ''}`}>
                           <div className="text-2xl mb-2">📂</div>
                           <p className="text-xs text-slate-400 font-medium">아직 등록된 자료가 없어요.</p>
                           <Link to="/app/sources" className="mt-2 text-xs font-bold text-brand-sage hover:underline">자료 추가하기</Link>
                        </div>
                     )}
                  </div>
               </div>

               {/* Right: Recent Drafts */}
               <div className="flex flex-col gap-4 min-w-0">
                  <div className="flex items-center justify-between px-1">
                     <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-sm">📝</span>
                        최근 쓴 글
                     </h3>
                     <Link to="/app/history" className="text-[10px] font-bold text-slate-400 hover:text-brand-black transition-colors bg-slate-50 px-2.5 py-1 rounded-full">전체 보기</Link>
                  </div>

                  <div className={`${isMobile ? 'flex overflow-x-auto gap-3 pb-4 -mx-6 px-6 snap-x snap-mandatory scrollbar-hide' : 'space-y-3'}`}>
                     {filteredHistory.slice(0, 3).map(item => (
                        <div 
                           key={item.id} 
                           onClick={() => setViewingItem(item)}
                           className={`bg-white p-4 rounded-2xl border border-slate-100 hover:border-slate-200 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:shadow-[0_8px_20px_rgba(0,0,0,0.04)] transition-all cursor-pointer group flex-shrink-0 ${isMobile ? 'w-[85%] min-w-[280px] snap-center border-slate-200 shadow-sm' : ''}`}
                        >
                           <div className="flex justify-between items-start mb-2">
                              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{item.contentType.replace('_', ' ')}</span>
                              <span className="text-[9px] font-medium text-slate-300">{getRelativeTime(item.createdAt)}</span>
                           </div>
                           <h4 className="font-bold text-sm text-slate-800 line-clamp-2 group-hover:text-brand-sage transition-colors leading-snug">
                              {item.originalTopic}
                           </h4>
                           {/* Quick Action Overlay */}
                           <div className={`gap-2 mt-3 pt-2 border-t border-slate-50 ${isMobile ? 'flex' : 'hidden group-hover:flex'}`}>
                              <button 
                                 onClick={(e) => { e.stopPropagation(); handleOsmuClick(item); }} 
                                 className="text-[10px] font-bold text-brand-sage hover:bg-brand-sage/10 px-2 py-1 rounded transition-colors flex items-center gap-1"
                              >
                                 ✨ 변환
                              </button>
                              <button 
                                 onClick={(e) => { e.stopPropagation(); handleCopy(item.content, item.id); }} 
                                 className="text-[10px] font-bold text-slate-400 hover:bg-slate-100 px-2 py-1 rounded transition-colors"
                              >
                                 복사
                              </button>
                           </div>
                        </div>
                     ))}
                     {filteredHistory.length === 0 && (
                        <div className={`flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-slate-100 rounded-2xl ${isMobile ? 'w-full' : ''}`}>
                           <div className="text-2xl mb-2">✍️</div>
                           <p className="text-xs text-slate-400 font-medium">아직 쓴 글이 없어요.</p>
                           <Link to="/app/generate" className="mt-2 text-xs font-bold text-brand-black hover:underline">첫 글 써보기</Link>
                        </div>
                     )}
                  </div>
               </div>

            </section>
         </div>

         {/* View Modal */}
         {viewingItem && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
               <div className="absolute inset-0 bg-brand-black/60 backdrop-blur-sm transition-opacity" onClick={() => setViewingItem(null)}></div>
               <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full flex flex-col max-h-[85vh] animate-[slideIn_0.2s_ease-out]">
                  <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-50/50 rounded-t-2xl">
                     <div>
                        <div className="flex items-center gap-2 mb-1.5">
                           <span className="text-[10px] font-bold text-brand-black bg-white border border-slate-200 px-2 py-0.5 rounded uppercase tracking-wide">{viewingItem.contentType.replace('_', ' ')}</span>
                        </div>
                        <h3 className="text-lg font-extrabold text-brand-black line-clamp-1">{viewingItem.originalTopic.replace(/\[Platform:.*?\]\n?/, '')}</h3>
                     </div>
                     <div className="flex gap-2">
                        <button onClick={() => handleOsmuClick(viewingItem)} className="px-3 py-1.5 text-brand-sage hover:bg-brand-sage/10 rounded-lg transition-colors font-bold text-xs flex items-center gap-1 border border-brand-sage/20 bg-white">
                           <span>✨ 다른 형식으로 변환</span>
                        </button>
                        <button onClick={() => setViewingItem(null)} className="p-2 text-slate-400 hover:text-brand-red hover:bg-red-50 rounded-full transition-colors"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                     </div>
                  </div>
                  <div className="p-8 overflow-y-auto flex-1 bg-white">
                     <div className="prose prose-slate max-w-none prose-headings:font-bold prose-a:text-brand-sage prose-blockquote:border-brand-sage">
                        <ContentRenderer content={viewingItem.content} />
                     </div>
                  </div>
                  <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex justify-end gap-3 shrink-0">
                     <button onClick={() => handleCopy(viewingItem.content, viewingItem.id)} className={`px-5 py-2.5 border text-sm font-bold rounded-xl flex items-center gap-2 transition-all ${copiedId === viewingItem.id ? 'bg-brand-sage text-white border-brand-sage' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'}`}>
                        {copiedId === viewingItem.id ? '복사했어요!' : '내용 복사'}
                     </button>
                  </div>
               </div>
            </div>
         )}
      </div>
   );
};
