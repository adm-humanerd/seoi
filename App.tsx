
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, ContentType } from './types.ts';
import { KnowledgeBase } from './components/KnowledgeBase.tsx';
import { StyleAnalysis } from './components/StyleAnalysis.tsx';
import { ContentGenerator } from './components/ContentGenerator.tsx';
import { HistoryPage } from './components/HistoryPage.tsx';
import { LongFormGenerator } from './components/LongFormGenerator.tsx'; 
import { analyzeStyle, generateContent } from './services/geminiService.ts';
import { 
  fetchSources, addSourceToDB, updateSourceInDB, deleteSourcesFromDB,
  fetchProfiles, createProfileInDB, saveProfileToDB, deleteProfileFromDB,
  fetchHistory, addHistoryToDB, updateHistoryInDB, deleteHistoryFromDB,
  wipeUserData, learnStyleFromContent
} from './services/databaseService.ts';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { SubscriptionProvider, useSubscription } from './contexts/SubscriptionContext.tsx';
import { initializePaddle as initPaddleService } from './services/paddleService.ts';
import { LoginPage } from './components/LoginPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { FeaturesPage } from './pages/FeaturesPage.tsx';
import { PublicPricingPage } from './pages/PublicPricingPage.tsx';
import { BlogPage } from './pages/BlogPage.tsx';
import { BlogPostPage } from './pages/BlogPostPage.tsx';
import { BlogEditorPage } from './pages/BlogEditorPage.tsx';
import { TermsPage } from './pages/TermsPage.tsx';
import { PrivacyPage } from './pages/PrivacyPage.tsx';
import { ProfileSettings } from './components/ProfileSettings.tsx';
import { TutorialOverlay } from './components/TutorialOverlay.tsx';
import { FeedbackModal } from './components/FeedbackModal.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { UpgradeSuccessPage } from './pages/UpgradeSuccessPage.tsx';
import { AppLogo } from './components/AppLogo.tsx';
import { BillingNotification } from './components/BillingNotification.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

// Fix: Use React.ReactNode for children prop to avoid namespace issues
const ProtectedRoute = ({ children }: { children?: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="h-screen flex items-center justify-center bg-white"><div className="w-8 h-8 border-2 border-brand-sage rounded-full animate-spin"></div></div>;
  if (!user) return <Navigate to="/login" />;
  return <>{children}</>;
};

// --- MAIN DASHBOARD: The Creative Cockpit ---
const DashboardHome: React.FC<{ 
   activeProfile: DigitalTwinProfile | null;
   recentSources: SourceMaterial[];
   recentHistory: GeneratedContent[];
}> = ({ activeProfile, recentSources, recentHistory }) => {
   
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

         <div className="w-full max-w-7xl mx-auto px-6 lg:px-8 py-8 flex flex-col gap-8">
            
            {/* 1. Identity Passport (Who am I?) */}
            <section className="animate-[slideIn_0.4s_ease-out]">
               <div className="bg-white/80 backdrop-blur-md border border-slate-100 rounded-[1.5rem] p-6 flex flex-col md:flex-row items-center md:items-start gap-6 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.05)] hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.08)] transition-all duration-500 relative overflow-hidden group">
                  
                  {/* Avatar Area */}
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

                  {/* Info Area */}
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
               </div>
            </section>

            {/* 2. Bottom Grid: Arsenal & Continuity */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-[slideIn_0.6s_ease-out]">
               
               {/* Left: Knowledge Arsenal */}
               <div className="flex flex-col gap-4 min-w-0">
                  <div className="flex items-center justify-between px-1">
                     <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-sm">🧠</span>
                        Knowledge Arsenal
                     </h3>
                     <Link to="/app/sources" className="text-[10px] font-bold text-slate-400 hover:text-brand-black transition-colors bg-slate-50 px-2.5 py-1 rounded-full">Manage</Link>
                  </div>
                  
                  <div className="space-y-3">
                     {recentSources.slice(0, 3).map(source => (
                        <div key={source.id} className="group bg-white p-4 rounded-2xl border border-slate-100 hover:border-slate-200 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:shadow-[0_8px_20px_rgba(0,0,0,0.04)] transition-all flex items-center justify-between cursor-default">
                           <div className="flex items-center gap-3 min-w-0 overflow-hidden">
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
                           <Link 
                              to="/app/generate"
                              state={{ initialTopic: `[Source: ${source.title}] 에 대한 글 써줘` }}
                              className="opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 bg-brand-black text-white text-[10px] font-bold px-3 py-1.5 rounded-lg transition-all shadow-md hover:bg-slate-800 whitespace-nowrap"
                           >
                              Use This
                           </Link>
                        </div>
                     ))}
                     {recentSources.length === 0 && (
                        <div className="p-8 text-center border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/30">
                           <p className="text-xs text-slate-400 mb-2 font-medium">등록된 지식 소스가 없습니다.</p>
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

                  <div className="space-y-3">
                     {recentHistory.slice(0, 3).map(item => (
                        <Link to="/app/history" key={item.id} className="group block bg-white p-4 rounded-2xl border border-slate-100 hover:border-brand-sage/30 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:shadow-[0_8px_20px_rgba(0,0,0,0.04)] hover:-translate-y-0.5 transition-all">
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
                     {recentHistory.length === 0 && (
                        <div className="p-8 text-center border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/30">
                           <p className="text-xs text-slate-400 font-medium">아직 작성된 글이 없습니다.</p>
                        </div>
                     )}
                  </div>
               </div>

            </section>

         </div>
      </div>
   );
};

// --- MAIN WRAPPER & SIDEBAR ---
const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { canGenerate, incrementUsage, upgradeToPlan, subscription, daysRemaining, graceDaysRemaining, markDataAsWiped, canAddProfile } = useSubscription();
  const navigate = useNavigate();
  const location = useLocation();

  // Data State
  const [sources, setSources] = useState<SourceMaterial[]>([]);
  const [profiles, setProfiles] = useState<DigitalTwinProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [history, setHistory] = useState<GeneratedContent[]>([]);
  
  // UI State
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [showProfile, setShowProfile] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  
  // Cross-Component Communication
  const [generatorInitialTopic, setGeneratorInitialTopic] = useState('');

  // Clear generator topic when navigating away from generator
  useEffect(() => {
    if (location.pathname !== '/app/generate') {
      setGeneratorInitialTopic('');
    }
  }, [location.pathname]);

  useEffect(() => {
    initPaddleService();
  }, []);

  // Data Loading
  useEffect(() => {
    const loadData = async () => {
      if (!user?.id) return;
      setIsLoadingData(true);
      try {
        const RETENTION_MS = 21 * 24 * 60 * 60 * 1000;
        const timeSinceStart = Date.now() - subscription.trialStartDate;
        if (subscription.status === 'EXPIRED' && timeSinceStart > RETENTION_MS && !subscription.dataWiped) {
           await wipeUserData(user.id);
           markDataAsWiped(); 
        }

        const [dbSources, dbProfiles, dbHistory] = await Promise.all([
           fetchSources(user.id),
           fetchProfiles(user.id),
           fetchHistory(user.id)
        ]);

        setSources(dbSources);
        setProfiles(dbProfiles);
        setHistory(dbHistory);

        if (dbProfiles.length > 0) {
          const lastUsedId = localStorage.getItem(`last_active_profile_${user.id}`);
          const targetProfile = dbProfiles.find(p => p.id === lastUsedId) || dbProfiles[0];
          setActiveProfileId(targetProfile.id || null);
        }
      } catch (error) {
        console.error("Data loading failed", error);
      } finally {
        setIsLoadingData(false);
      }
    };
    loadData();
  }, [user?.id]);

  // Content Management Handlers
  const handleUpdateContent = async (item: GeneratedContent) => {
    if (!user?.id) return;
    try {
      await updateHistoryInDB(user.id, item);
      setHistory(prev => prev.map(h => h.id === item.id ? item : h));
    } catch (e) {
      console.error("Update failed", e);
    }
  };

  const handleDeleteContent = async (id: string) => {
    if (!user?.id) return;
    try {
      await deleteHistoryFromDB(user.id, id);
      setHistory(prev => prev.filter(h => h.id !== id));
    } catch (e) {
      console.error("Delete failed", e);
    }
  };

  // IMPORTANT: Returns boolean indicating success
  const handleGenerateContent = async (topic: string, type: ContentType): Promise<boolean> => {
    if (!user || !activeProfileId) return false;
    const activeProfile = profiles.find(p => p.id === activeProfileId);
    if (!activeProfile || !activeProfile.analyzedAt) {
       alert("스타일 분석이 필요합니다.");
       navigate('/app/style');
       return false;
    }
    
    if (!canGenerate) {
       alert("이용 한도를 초과했습니다. 플랜을 업그레이드 해주세요.");
       navigate('/pricing');
       return false;
    }
    
    setIsGenerating(true);
    // FIX: Use crypto.randomUUID()
    const tempId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString(); 
    
    const tempItem: GeneratedContent = {
      id: tempId,
      originalTopic: topic,
      contentType: type,
      content: "", 
      createdAt: Date.now(),
      profileId: activeProfileId
    };
    
    // Optimistic update
    setHistory(prev => [tempItem, ...prev]);

    try {
      let finalContent = "";
      await generateContent(
        activeProfile, 
        sources.filter(s => s.metadata?.profileId === activeProfileId), 
        topic, 
        type, 
        (chunk) => {
          finalContent += chunk;
          setHistory(prev => prev.map(item => item.id === tempId ? { ...item, content: finalContent } : item));
        }
      );
      await addHistoryToDB(user.id, { ...tempItem, content: finalContent });
      incrementUsage(); 
      return true; // Success
    } catch (error) {
      console.error(error);
      setHistory(prev => prev.filter(item => item.id !== tempId));
      alert("생성 중 오류가 발생했습니다.");
      return false; // Failed
    } finally {
      setIsGenerating(false);
    }
  };

  // NEW: Handle Active Learning & State Sync
  const handleLearnStyle = async (content: string, topic: string, profileId: string) => {
    if (!user) return;
    try {
      // 1. DB Update & Get New Source
      const newSource = await learnStyleFromContent(user.id, profileId, content, topic);
      
      // 2. State Update (Immediate UI Reflection)
      setSources(prev => [newSource, ...prev]);
      
      alert("성공적으로 학습되었습니다. '스타일 DNA' 분석을 다시 수행하면 반영됩니다.");
    } catch (e) {
      console.error(e);
      alert("학습 중 오류가 발생했습니다.");
    }
  };

  const handleNavigateToGenerator = (topic: string) => {
     setGeneratorInitialTopic(topic);
     navigate('/app/generate');
  };

  const handleProfileChange = (id: string) => {
    setActiveProfileId(id);
    if (user?.id) localStorage.setItem(`last_active_profile_${user.id}`, id);
  };

  const handleAddProfile = async () => {
    if (!user?.id) return;
    if (!canAddProfile) {
       alert("프로필 생성 한도에 도달했습니다. 팀 플랜으로 업그레이드 하세요.");
       return;
    }
    const name = prompt("새로운 페르소나 이름 (예: 업무용, 개인 SNS용)");
    if (name) {
      try {
        const newProfile = await createProfileInDB(user.id, name);
        setProfiles([...profiles, newProfile]);
        setActiveProfileId(newProfile.id || null);
        navigate('/app/style');
      } catch (e) {
        console.error(e);
        alert("프로필 생성 실패");
      }
    }
  };

  const handleUpdateProfileName = async (id: string, name: string) => {
    if (!user?.id) return;
    const profile = profiles.find(p => p.id === id);
    if (!profile) return;
    const updated = { ...profile, name };
    try {
      await saveProfileToDB(user.id, updated);
      setProfiles(prev => prev.map(p => p.id === id ? updated : p));
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!user?.id) return;
    if (!confirm("정말로 이 프로필을 삭제하시겠습니까?")) return;
    try {
      await deleteProfileFromDB(user.id, id);
      const newProfiles = profiles.filter(p => p.id !== id);
      setProfiles(newProfiles);
      if (activeProfileId === id) {
        setActiveProfileId(newProfiles[0]?.id || null);
      }
    } catch (e) {
      console.error(e);
      alert("삭제 실패");
    }
  };

  const handleAddSource = async (source: SourceMaterial) => {
    if (!user?.id) return;
    try {
      await addSourceToDB(user.id, source);
      setSources(prev => [source, ...prev]);
    } catch (e) {
      console.error(e);
      alert("소스 추가 실패");
    }
  };

  const handleUpdateSource = async (source: SourceMaterial) => {
    if (!user?.id) return;
    try {
      await updateSourceInDB(user.id, source);
      setSources(prev => prev.map(s => s.id === source.id ? source : s));
    } catch (e) {
      console.error(e);
      alert("소스 업데이트 실패");
    }
  };

  const handleDeleteSources = async (ids: string[]) => {
    if (!user?.id) return;
    try {
      await deleteSourcesFromDB(user.id, ids);
      setSources(prev => prev.filter(s => !ids.includes(s.id)));
    } catch (e) {
      console.error(e);
      alert("소스 삭제 실패");
    }
  };

  const handleAnalyzeStyle = async () => {
    if (!user || !activeProfileId) return;
    const profile = profiles.find(p => p.id === activeProfileId);
    if (!profile) return;

    // Filter sources for this specific profile
    const profileSources = sources.filter(s => s.metadata?.profileId === activeProfileId);
    if (profileSources.length === 0) {
       alert("이 프로필에 할당된 소스가 없습니다. 소스를 추가해주세요.");
       navigate('/app/sources');
       return;
    }

    setIsGenerating(true); 
    try {
      const result = await analyzeStyle(profileSources);
      const updatedProfile = { ...profile, ...result };
      await saveProfileToDB(user.id, updatedProfile);
      
      setProfiles(prev => prev.map(p => p.id === activeProfileId ? updatedProfile : p));
      alert("스타일 분석이 완료되었습니다!");
    } catch (error: any) {
      console.error(error);
      alert(`분석 실패: ${error.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  // Nav Links with IDs for Tutorial
  const navLinks = [
    { id: 'nav-dashboard', path: '/app', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>, label: '대시보드' },
    { id: 'nav-generate', path: '/app/generate', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>, label: '에디터' },
    { id: 'nav-sources', path: '/app/sources', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>, label: '지식 베이스' },
    { id: 'nav-style', path: '/app/style', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12h5"/><path d="M17 12h5"/><path d="M9 12h6"/></svg>, label: '스타일 DNA' },
    { id: 'nav-history', path: '/app/history', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>, label: '히스토리' },
    { id: 'nav-longform', path: '/app/longform', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>, label: '긴 글 작가' },
  ];

  if (isLoadingData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
           <div className="w-12 h-12 border-4 border-slate-100 border-t-brand-sage rounded-full animate-spin"></div>
           <p className="text-slate-400 text-sm font-medium animate-pulse">SEO-i 로딩 중...</p>
        </div>
      </div>
    );
  }

  const activeProfile = profiles.find(p => p.id === activeProfileId) || null;

  return (
    <div className="flex h-screen bg-white text-brand-black overflow-hidden selection:bg-brand-sage/30">
      
      {/* --- SIDEBAR (Global Anchor) --- */}
      <aside className="w-20 lg:w-64 bg-slate-50 border-r border-slate-200 flex flex-col justify-between shrink-0 transition-all duration-300 z-20 hover:w-64 group/sidebar">
        
        {/* Top: Logo & Persona Selector */}
        <div className="p-4">
           {/* Consolidated Single Logo Layout */}
           <div className="mb-8 flex items-center justify-center lg:justify-start gap-1 overflow-hidden">
              {/* Logo Image with CSS Crop Transition */}
              <div className="h-8 overflow-hidden w-8 lg:w-32 group-hover/sidebar:w-32 transition-all duration-300 ease-in-out shrink-0 relative">
                 <AppLogo variant="full" className="h-8 w-auto max-w-none absolute left-0 top-0 object-left object-contain" />
              </div>
              
              {/* Studio Text */}
              <span className="text-[10px] font-normal text-slate-400 mt-1 opacity-0 lg:opacity-100 group-hover/sidebar:opacity-100 transition-opacity duration-300 whitespace-nowrap">
                 Studio
              </span>
           </div>

           {/* Persona Switcher (Minified vs Expanded) */}
           <div id="tutorial-persona-section" className="mb-2">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 opacity-0 lg:opacity-100 group-hover/sidebar:opacity-100 transition-opacity whitespace-nowrap px-2">
                 Persona
              </div>
              
              <div className="space-y-1">
                 {profiles.map(profile => (
                    <button
                       key={profile.id}
                       onClick={() => handleProfileChange(profile.id!)}
                       className={`w-full flex items-center gap-3 p-2 rounded-xl transition-all ${activeProfileId === profile.id ? 'bg-white shadow-sm ring-1 ring-slate-200' : 'hover:bg-slate-200/50'}`}
                    >
                       <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-xs transition-colors ${activeProfileId === profile.id ? 'bg-brand-black text-white' : 'bg-slate-200 text-slate-500'}`}>
                          {(profile.name || '?').charAt(0)}
                       </div>
                       <span className={`text-sm font-medium truncate opacity-0 lg:opacity-100 group-hover/sidebar:opacity-100 transition-opacity duration-200 ${activeProfileId === profile.id ? 'text-brand-black' : 'text-slate-500'}`}>
                          {profile.name || 'Unknown'}
                       </span>
                       {activeProfileId === profile.id && (
                          <div className="w-1.5 h-1.5 rounded-full bg-brand-sage ml-auto opacity-0 lg:opacity-100 group-hover/sidebar:opacity-100"></div>
                       )}
                    </button>
                 ))}
                 
                 {/* Add Persona Button */}
                 <button 
                    onClick={handleAddProfile}
                    className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-200/50 text-slate-400 hover:text-slate-600 transition-all group"
                 >
                    <div className="w-8 h-8 rounded-full border border-slate-300 border-dashed flex items-center justify-center shrink-0 text-slate-400 group-hover:border-slate-400 transition-colors">
                       <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    </div>
                    <span className="text-xs font-bold opacity-0 lg:opacity-100 group-hover/sidebar:opacity-100 transition-opacity duration-200">New Persona</span>
                 </button>
              </div>
           </div>
        </div>

        {/* Middle: Navigation */}
        <div className="flex-1 px-4 py-2 overflow-y-auto overflow-x-hidden custom-scrollbar">
           <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 opacity-0 lg:opacity-100 group-hover/sidebar:opacity-100 transition-opacity whitespace-nowrap px-2 mt-4">
              Menu
           </div>
           <nav className="space-y-1">
              {navLinks.map((link) => (
                 <Link 
                    key={link.path}
                    id={link.id} // Added ID for tutorial targeting
                    to={link.path}
                    className={`flex items-center gap-3 p-2 rounded-xl transition-all ${location.pathname === link.path ? 'bg-brand-black text-white shadow-md' : 'text-slate-500 hover:bg-slate-100 hover:text-brand-black'}`}
                 >
                    <div className="w-8 h-8 flex items-center justify-center shrink-0">
                       {link.icon}
                    </div>
                    <span className="text-sm font-bold opacity-0 lg:opacity-100 group-hover/sidebar:opacity-100 transition-opacity duration-200 whitespace-nowrap">
                       {link.label}
                    </span>
                 </Link>
              ))}
           </nav>
        </div>

        {/* Bottom: Profile & Settings */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/50">
           
           <BillingNotification />

           <button 
              onClick={() => setShowProfile(true)}
              className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white hover:shadow-sm transition-all"
           >
              <div className="w-8 h-8 rounded-full bg-brand-sage text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                 {user?.email?.charAt(0).toUpperCase()}
              </div>
              <div className="text-left overflow-hidden opacity-0 lg:opacity-100 group-hover/sidebar:opacity-100 transition-opacity duration-200">
                 <div className="text-xs font-bold text-brand-black truncate w-32">{user?.email?.split('@')[0]}</div>
                 <div className="text-[10px] text-slate-500 truncate">{subscription.tier} Plan</div>
              </div>
           </button>
           
           <div className="mt-2 flex gap-1 justify-center lg:justify-start opacity-0 lg:opacity-100 group-hover/sidebar:opacity-100 transition-opacity duration-200">
              <button 
                 onClick={() => setShowTutorial(true)}
                 className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-white rounded-lg transition-colors" 
                 title="Tutorial"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </button>
              <button 
                 onClick={() => setShowFeedback(true)}
                 className="p-1.5 text-slate-400 hover:text-brand-black hover:bg-white rounded-lg transition-colors" 
                 title="Feedback"
              >
                 <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              </button>
              {subscription.tier === 'ADMIN' && (
                 <button 
                    onClick={() => navigate('/admin')}
                    className="p-1.5 text-purple-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors" 
                    title="Admin"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                 </button>
              )}
           </div>
        </div>
      </aside>

      {/* --- MAIN CONTENT AREA --- */}
      <main className="flex-1 min-w-0 bg-[#F8F9FA] relative">
         <Routes>
            <Route path="/" element={
               <DashboardHome 
                  activeProfile={activeProfile}
                  recentSources={sources}
                  recentHistory={history}
               />
            } />
            <Route path="sources" element={
               <div className="h-full p-6">
                  <KnowledgeBase 
                     sources={sources} 
                     profiles={profiles}
                     activeProfileId={activeProfileId}
                     onAddSource={handleAddSource} 
                     onUpdateSource={handleUpdateSource} 
                     onDeleteSources={handleDeleteSources} 
                  />
               </div>
            } />
            <Route path="style" element={
               <div className="h-full p-6">
                  <StyleAnalysis 
                     profiles={profiles} 
                     activeProfileId={activeProfileId}
                     onSelectProfile={handleProfileChange}
                     onAddProfile={handleAddProfile}
                     onUpdateProfileName={handleUpdateProfileName}
                     onDeleteProfile={handleDeleteProfile}
                     isAnalyzing={isGenerating} 
                     onAnalyze={handleAnalyzeStyle}
                     hasSources={sources.some(s => s.metadata?.profileId === activeProfileId)}
                     canAddProfile={canAddProfile}
                  />
               </div>
            } />
            <Route path="generate" element={
               <div className="h-full p-6">
                  <ContentGenerator 
                     profile={activeProfile} 
                     profiles={profiles}
                     onGenerate={handleGenerateContent} 
                     isGenerating={isGenerating} 
                     history={history}
                     onUpdateContent={handleUpdateContent}
                     onDeleteContent={handleDeleteContent}
                     initialTopic={generatorInitialTopic}
                     onLearnStyle={handleLearnStyle}
                  />
               </div>
            } />
            <Route path="history" element={
               <div className="h-full p-6">
                  <HistoryPage 
                     history={history} 
                     profiles={profiles}
                     onUpdateContent={handleUpdateContent}
                     onDeleteContent={handleDeleteContent}
                     onLearnStyle={handleLearnStyle}
                  />
               </div>
            } />
            <Route path="longform" element={
               <div className="h-full p-6">
                  <LongFormGenerator 
                     profiles={profiles}
                     sources={sources}
                     activeProfileId={activeProfileId}
                  />
               </div>
            } />
         </Routes>
      </main>

      {/* Overlays */}
      <ProfileSettings isOpen={showProfile} onClose={() => setShowProfile(false)} />
      <TutorialOverlay isOpen={showTutorial} onClose={() => setShowTutorial(false)} />
      <FeedbackModal isOpen={showFeedback} onClose={() => setShowFeedback(false)} />
    </div>
  );
};

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <SubscriptionProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/pricing" element={<PublicPricingPage />} />
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/blog/:id" element={<BlogPostPage />} />
            <Route path="/blog/new" element={<ProtectedRoute><BlogEditorPage /></ProtectedRoute>} />
            <Route path="/blog/edit/:id" element={<ProtectedRoute><BlogEditorPage /></ProtectedRoute>} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/app/*" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />
            <Route path="/upgrade-success" element={<ProtectedRoute><UpgradeSuccessPage /></ProtectedRoute>} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </SubscriptionProvider>
      </AuthProvider>
    </Router>
  );
}
