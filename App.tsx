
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
  wipeUserData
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

// Dashboard Component (Protected Route)
const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { canGenerate, incrementUsage, upgradeToPlan, subscription, daysRemaining, graceDaysRemaining, markDataAsWiped, canAddProfile } = useSubscription();
  const navigate = useNavigate();
  const location = useLocation();

  // --- State ---
  const [sources, setSources] = useState<SourceMaterial[]>([]);
  
  // Multi-Profile State
  const [profiles, setProfiles] = useState<DigitalTwinProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);

  const [history, setHistory] = useState<GeneratedContent[]>([]);
  const [lastStyleUpdate, setLastStyleUpdate] = useState<number>(0);
  const [toast, setToast] = useState<{ show: boolean; message: string }>({ show: false, message: '' });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  
  // UI State
  const [showProfile, setShowProfile] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  
  // Sidebar State: Pinned (Fixed) vs Hover (Overlay)
  // Changed default to false (Collapsed by default)
  const [isPinned, setIsPinned] = useState(false); 
  const [isHovered, setIsHovered] = useState(false);
  
  // Derived State: Expanded if Pinned OR Hovered
  const isSidebarExpanded = isPinned || isHovered;
  // Legacy variable mapping for compatibility with existing render logic
  const isSidebarCollapsed = !isSidebarExpanded; 
  
  // Header Profile Renaming State
  const [isRenamingProfile, setIsRenamingProfile] = useState(false);
  const [tempProfileName, setTempProfileName] = useState('');

  useEffect(() => {
    initPaddleService();
  }, []);

  // --- Data Fetching from DB ---
  useEffect(() => {
    const loadData = async () => {
      // user.id가 없으면 실행하지 않음 (로그인 전)
      if (!user?.id) return;
      
      setIsLoadingData(true);
      
      try {
        // --- Data Retention Policy Check ---
        const RETENTION_MS = 21 * 24 * 60 * 60 * 1000;
        const timeSinceStart = Date.now() - subscription.trialStartDate;
        
        if (subscription.status === 'EXPIRED' && timeSinceStart > RETENTION_MS && !subscription.dataWiped) {
          try {
            await wipeUserData(user.id);
            markDataAsWiped(); 
            showToast("체험 종료 후 7일이 경과하여 소스 파일과 프로필 데이터가 초기화되었습니다.");
            
            const dbHistory = await fetchHistory(user.id);
            setHistory(dbHistory);
            setSources([]);
            setProfiles([]);
            setActiveProfileId(null);
            setIsLoadingData(false);
            return; 
          } catch (e) {
            console.error("Auto-wipe failed:", e);
          }
        }

        // 1. Load Sources
        const dbSources = await fetchSources(user.id);
        setSources(dbSources);
        
        const latest = dbSources
          .filter(s => s.category === 'STYLE')
          .reduce((max, s) => Math.max(max, s.lastModified || s.dateAdded), 0);
        setLastStyleUpdate(latest);

        // 2. Load Profiles
        const dbProfiles = await fetchProfiles(user.id);
        setProfiles(dbProfiles);
        
        if (dbProfiles.length > 0) {
          const lastUsedId = localStorage.getItem(`last_active_profile_${user.id}`);
          const targetProfile = dbProfiles.find(p => p.id === lastUsedId) || dbProfiles[0];
          setActiveProfileId(targetProfile.id || null);
        } else {
          setActiveProfileId(null);
        }

        // 3. Load History
        const dbHistory = await fetchHistory(user.id);
        setHistory(dbHistory);

      } catch (error) {
        console.error("Data loading failed:", error);
        showToast("데이터를 불러오는 중 오류가 발생했습니다.");
      } finally {
        setIsLoadingData(false);
      }
    };

    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, subscription.status]); // user 객체가 아닌 user.id만 감시하여 토큰 갱신 시 리로딩 방지

  useEffect(() => {
    const isCompleted = localStorage.getItem('tutorial_completed');
    if (!isCompleted) {
      setTimeout(() => setShowTutorial(true), 800);
    }
  }, []);

  const handleCloseTutorial = () => {
    setShowTutorial(false);
    localStorage.setItem('tutorial_completed', 'true');
  };

  const handleRestartTutorial = () => {
    setShowTutorial(true);
  };

  const showToast = (message: string) => {
    setToast({ show: true, message });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };

  // --- Handlers ---
  const handleAddSource = async (source: SourceMaterial) => {
    if (!user) return;
    
    // Explicitly enforce profile assignment if a profile is active
    const enhancedSource = {
        ...source,
        metadata: {
            ...source.metadata,
            profileId: activeProfileId // Can be null (Global) or ID (Private)
        }
    };

    setSources(prev => [enhancedSource, ...prev]);
    if (enhancedSource.category === 'STYLE') {
      setLastStyleUpdate(Date.now());
      showToast("새로운 스타일 소스가 추가되었습니다. 분석을 업데이트해주세요.");
    }
    try {
      await addSourceToDB(user.id, enhancedSource);
    } catch (error) {
      showToast("저장에 실패했습니다.");
    }
  };

  const handleUpdateSource = async (updatedSource: SourceMaterial) => {
    if (!user) return;
    setSources(prev => prev.map(s => s.id === updatedSource.id ? updatedSource : s));
    if (updatedSource.category === 'STYLE') {
      setLastStyleUpdate(Date.now());
    }
    try {
      await updateSourceInDB(user.id, updatedSource);
    } catch (error) {
      showToast("수정에 실패했습니다.");
    }
  };

  const handleDeleteSources = async (ids: string[]) => {
    if (!user) return;
    const deletedSources = sources.filter(i => ids.includes(i.id));
    setSources(prev => prev.filter(item => !ids.includes(item.id)));
    if (deletedSources.some(s => s.category === 'STYLE')) {
      setLastStyleUpdate(Date.now());
    }
    try {
      await deleteSourcesFromDB(user.id, ids);
    } catch (error) {
      showToast("삭제에 실패했습니다.");
    }
  };

  const handleAddProfile = async () => {
    if (!user) return;
    if (!canAddProfile) {
      if (confirm("프로필 추가 한도에 도달했습니다. 더 많은 페르소나를 관리하려면 요금제를 업그레이드하세요.")) {
        navigate('/pricing');
      }
      return;
    }
    const name = window.prompt("새 프로필 이름을 입력하세요 (예: 인스타그램 부계정):");
    if (!name || !name.trim()) return;

    try {
      const newProfile = await createProfileInDB(user.id, name.trim());
      setProfiles(prev => [...prev, newProfile]);
      setActiveProfileId(newProfile.id || null);
      showToast(`'${name}' 프로필이 생성되었습니다.`);
    } catch (error) {
      showToast("프로필 생성에 실패했습니다.");
    }
  };

  const handleUpdateProfileName = async (id: string, newName: string) => {
    if (!user) return;
    const target = profiles.find(p => p.id === id);
    if (!target) return;
    const updated = { ...target, name: newName };
    setProfiles(prev => prev.map(p => p.id === id ? updated : p));
    try {
      await saveProfileToDB(user.id, updated);
    } catch (error) {
      console.error(error);
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!user) return;
    if (!confirm("정말로 이 프로필을 삭제하시겠습니까? 분석된 스타일 데이터가 사라집니다.")) return;
    try {
      await deleteProfileFromDB(user.id, id);
      setProfiles(prev => prev.filter(p => p.id !== id));
      if (activeProfileId === id) {
        const remaining = profiles.filter(p => p.id !== id);
        setActiveProfileId(remaining.length > 0 ? remaining[0].id || null : null);
      }
      showToast("프로필이 삭제되었습니다.");
    } catch (error) {
      showToast("삭제에 실패했습니다.");
    }
  };

  const handleSelectProfile = (id: string) => {
    setActiveProfileId(id);
    if (user) {
      localStorage.setItem(`last_active_profile_${user.id}`, id);
    }
  };
  
  // Helper to get sources strictly for the active profile
  const getActiveSources = () => {
    // If no profile is active (Global view), technically we might show all, 
    // but for Generation/Analysis, we strictly need a profile. 
    // This function is primarily used by the Generator services.
    if (!activeProfileId) return sources; // Fallback (should be guarded by UI)
    
    // Strict Silo: Only return sources tagged with this profileId
    // AND exclude sources that belong to other profiles.
    return sources.filter(s => s.metadata?.profileId === activeProfileId);
  };

  const handleAnalyzeStyle = async () => {
    if (!user || !activeProfileId) {
      alert("프로필을 선택해주세요.");
      return;
    }
    // Filter sources strictly for active profile
    const relevantSources = getActiveSources().filter(s => s.category === 'STYLE');
    
    if (relevantSources.length === 0) {
      alert("현재 프로필에 추가된 '말투 학습용(Style)' 소스가 없습니다. 먼저 소스를 추가해주세요.");
      return;
    }
    setIsAnalyzing(true);
    try {
      const analyzedData = await analyzeStyle(relevantSources);
      const activeProfile = profiles.find(p => p.id === activeProfileId);
      if (!activeProfile) throw new Error("Active profile not found");

      const updatedProfile: DigitalTwinProfile = {
        ...activeProfile,
        ...analyzedData,
        analyzedAt: Date.now()
      };
      await saveProfileToDB(user.id, updatedProfile);
      setProfiles(prev => prev.map(p => p.id === activeProfileId ? updatedProfile : p));
      showToast("스타일 분석 완료!");
    } catch (error: any) {
      alert(error.message);
    } finally {
      setIsAnalyzing(false);
    }
  };
  
  // Header Renaming Logic
  const startHeaderRenaming = () => {
     if (activeProfile) {
        setTempProfileName(activeProfile.name || '');
        setIsRenamingProfile(true);
     }
  };
  
  const saveHeaderRenaming = async () => {
     if (activeProfile && tempProfileName.trim() && tempProfileName !== activeProfile.name) {
        await handleUpdateProfileName(activeProfile.id || '', tempProfileName.trim());
     }
     setIsRenamingProfile(false);
  };

  const activeProfile = profiles.find(p => p.id === activeProfileId) || null;
  const isProfileOutdated = activeProfile ? (lastStyleUpdate > (activeProfile.analyzedAt || 0)) : false;

  const handleGenerateContent = async (topic: string, type: ContentType) => {
    if (!user || !activeProfile) {
      alert("먼저 스타일 분석을 진행해주세요.");
      return;
    }
    if (!activeProfile.analyzedAt) {
       alert("선택된 프로필의 스타일 분석이 필요합니다. [분석 시작] 버튼을 눌러주세요.");
       return;
    }
    if (!canGenerate) {
      if (confirm("사용 한도를 초과했거나 체험 기간이 만료되었습니다. 업그레이드 페이지로 이동하시겠습니까?")) {
         navigate('/pricing');
      }
      return;
    }
    setIsGenerating(true);
    
    // 1. Create temporary item immediately for UI
    // FIX: Use crypto.randomUUID() to prevent DB schema mismatch if ID is UUID
    const tempId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString(); 
    
    const tempItem: GeneratedContent = {
      id: tempId,
      originalTopic: topic,
      contentType: type,
      content: "", // Empty content initially
      createdAt: Date.now(),
      profileId: activeProfileId || undefined 
    };
    
    // 2. Add to local state (Streaming UI will pick this up)
    setHistory(prev => [tempItem, ...prev]);

    try {
      let finalContent = "";
      
      // 3. Call generator with streaming callback
      await generateContent(
        activeProfile, 
        getActiveSources(), 
        topic, 
        type, 
        (chunk) => {
          finalContent += chunk;
          // Update the specific item in history with new chunk
          setHistory(prev => prev.map(item => {
            if (item.id === tempId) {
              return { ...item, content: finalContent };
            }
            return item;
          }));
        }
      );
      
      // 4. Save completed content to DB
      const completedItem = { ...tempItem, content: finalContent };
      await addHistoryToDB(user.id, completedItem);
      incrementUsage(); 
    } catch (error) {
      console.error(error);
      alert("생성 실패");
      // Remove temp item on error
      setHistory(prev => prev.filter(item => item.id !== tempId));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateContent = async (updatedContent: GeneratedContent) => {
    if (!user) return;
    setHistory(prev => prev.map(item => item.id === updatedContent.id ? updatedContent : item));
    showToast("콘텐츠가 수정되었습니다.");
    try {
      await updateHistoryInDB(user.id, updatedContent);
    } catch (error) {
      console.error("Failed to update history in DB", error);
    }
  };

  const handleDeleteContent = async (id: string) => {
    if (!user) return;
    setHistory(prev => prev.filter(item => item.id !== id));
    try {
      await deleteHistoryFromDB(user.id, id);
    } catch (error) {
      console.error("Failed to delete history from DB", error);
    }
  };
  
  // Check if current profile has relevant sources
  const relevantSources = getActiveSources();
  const hasSources = relevantSources.filter(s => s.category === 'STYLE').length > 0;

  // Filter History for Widget View (Dashboard)
  const activeProfileHistory = history.filter(h => 
    activeProfileId ? h.profileId === activeProfileId : true
  );

  // Render Helpers
  const renderSources = (viewMode: 'widget' | 'full' = 'full') => (
    <KnowledgeBase 
      sources={sources} // Pass full list, KnowledgeBase handles display filtering based on activeProfileId
      profiles={profiles} // Pass profiles for name mapping in global view
      onAddSource={handleAddSource} 
      onUpdateSource={handleUpdateSource}
      onDeleteSources={handleDeleteSources}
      viewMode={viewMode}
      activeProfileId={activeProfileId}
    />
  );

  const renderStyle = (viewMode: 'widget' | 'full' = 'full') => (
    <StyleAnalysis 
      profiles={profiles}
      activeProfileId={activeProfileId}
      onSelectProfile={handleSelectProfile}
      onAddProfile={handleAddProfile}
      onUpdateProfileName={handleUpdateProfileName}
      onDeleteProfile={handleDeleteProfile}
      isAnalyzing={isAnalyzing} 
      onAnalyze={handleAnalyzeStyle}
      hasSources={hasSources}
      isOutdated={isProfileOutdated}
      viewMode={viewMode}
      canAddProfile={canAddProfile}
    />
  );

  const renderGenerator = (viewMode: 'widget' | 'full' = 'full') => (
    <ContentGenerator 
      profile={activeProfile}
      profiles={profiles} // Added profiles prop to display profile badge in list
      onGenerate={handleGenerateContent}
      isGenerating={isGenerating}
      history={viewMode === 'widget' ? activeProfileHistory : history} // Widget gets filtered, Full gets all
      onUpdateContent={handleUpdateContent}
      onDeleteContent={handleDeleteContent}
      viewMode={viewMode}
    />
  );
  
  const renderLongForm = () => (
    <LongFormGenerator 
      profiles={profiles}
      sources={getActiveSources()} // Pass strictly filtered sources
      activeProfileId={activeProfileId}
    />
  );

  const renderHistory = () => (
    <HistoryPage
      history={history}
      profiles={profiles}
      onUpdateContent={handleUpdateContent}
      onDeleteContent={handleDeleteContent}
    />
  );

  const isActive = (path: string) => {
    if (path === '/app' && location.pathname === '/app') return true;
    if (path !== '/app' && location.pathname.startsWith(path)) return true;
    return false;
  };

  // Sidebar link helper
  const SidebarLink = ({ to, icon, label }: { to: string, icon: React.ReactNode, label: string }) => {
    const active = isActive(to);
    return (
      <Link 
        to={to} 
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all group relative duration-200
          ${active 
            ? 'bg-brand-black text-white font-bold shadow-md' 
            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
          }
          ${isSidebarCollapsed ? 'justify-center' : ''}
        `}
        title={isSidebarCollapsed ? label : undefined}
      >
        <div className={`flex-shrink-0 transition-colors ${active ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}`}>{icon}</div>
        {!isSidebarCollapsed && <span className="whitespace-nowrap overflow-hidden text-sm">{label}</span>}
      </Link>
    );
  };

  const getAvatarColor = (name: string) => {
    const colors = ['bg-emerald-500', 'bg-blue-500', 'bg-indigo-500', 'bg-violet-500', 'bg-purple-500', 'bg-fuchsia-500'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  if (isLoadingData) {
     return (
        <div className="flex h-screen items-center justify-center bg-brand-light">
           <div className="flex flex-col items-center gap-4">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-brand-sage"></div>
              <p className="text-slate-500 font-medium animate-pulse">데이터를 안전하게 불러오는 중...</p>
           </div>
        </div>
     );
  }
  
  const isTrialCritical = subscription.status === 'TRIAL' && daysRemaining !== null && daysRemaining <= 3;
  const isGraceCritical = subscription.status === 'EXPIRED';

  let trialBarColor = "bg-brand-sage";
  let trialBgColor = "bg-brand-sage/10";
  let trialBorderColor = "border-brand-sage/20";
  let trialTextColor = "text-brand-sage";

  if (isTrialCritical) {
    trialBarColor = "bg-orange-500";
    trialBgColor = "bg-orange-50";
    trialBorderColor = "border-orange-200";
    trialTextColor = "text-orange-600";
  } else if (isGraceCritical) {
    trialBarColor = "bg-red-500";
    trialBgColor = "bg-red-50";
    trialBorderColor = "border-red-200";
    trialTextColor = "text-red-600";
  }

  return (
    <div className="flex h-screen bg-[#F8F9FA] font-sans text-brand-black overflow-hidden relative">
       {/* Sidebar */}
       <aside 
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={`bg-white border-r border-slate-200 flex-shrink-0 flex flex-col z-20 transition-all duration-300 ease-in-out group
            ${isPinned ? 'relative' : 'absolute h-full shadow-2xl'}
            ${isSidebarExpanded ? 'w-[260px]' : 'w-[80px]'}
          `}
       >
          {/* Header Logo Area */}
          <div className={`h-20 flex items-center ${isSidebarCollapsed ? 'justify-center' : 'justify-between px-6'}`}>
             <div className="flex items-center justify-center">
                {isSidebarCollapsed ? (
                  <AppLogo variant="icon" className="w-8 h-8" />
                ) : (
                  <AppLogo variant="full" className="h-7 w-auto" />
                )}
             </div>
             
             {isSidebarExpanded && (
               <button 
                 onClick={() => setIsPinned(!isPinned)}
                 className={`w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-brand-black transition-colors ${isPinned ? 'text-brand-sage' : ''}`}
                 title={isPinned ? "사이드바 고정 해제" : "사이드바 고정"}
               >
                 {isPinned ? (
                   <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M19.824 12.336a9.96 9.96 0 0 0-1.896-5.83 10.038 10.038 0 0 0-1.686-1.78l-.348-.288a.333.333 0 0 1-.09-.372l.444-1.128a1.216 1.216 0 0 0-2.256-.9l-.444 1.104a.34.34 0 0 1-.36.216l-3.324-.348a1.185 1.185 0 0 0-1.02.432l-1.992 2.652a.332.332 0 0 1-.264.132h-3.48a1.218 1.218 0 0 0-.864 2.076l2.1 2.1a.338.338 0 0 1 0 .48l-2.1 2.1a1.218 1.218 0 0 0 .864 2.076h3.48a.342.342 0 0 1 .264.132l1.992 2.652a1.185 1.185 0 0 0 1.248.372l3.324-1.104a.338.338 0 0 1 .372.09l1.104.444a1.218 1.218 0 0 0 1.584-1.584l-.444-1.104a.34.34 0 0 1 .09-.372l.288-.348c.552-.66 1.02-1.392 1.392-2.172a10.006 10.006 0 0 0 .432-4.044z"></path></svg>
                 ) : (
                   <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/></svg>
                 )}
               </button>
             )}
          </div>

          <nav className="flex-1 px-4 space-y-6 overflow-y-auto overflow-x-hidden custom-scrollbar py-2">
             <div className="space-y-1">
                {!isSidebarCollapsed && <div className="px-3 mb-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Workspace</div>}
                <SidebarLink 
                   to="/app" 
                   label="대시보드" 
                   icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>}
                />
                <SidebarLink 
                   to="/app/long-form" 
                   label="긴 글 쓰기" 
                   icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>}
                />
                <SidebarLink 
                   to="/app/sources" 
                   label="지식 베이스" 
                   icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>}
                />
                <SidebarLink 
                   to="/app/history" 
                   label="히스토리" 
                   icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>}
                />
                {/* Admin Link */}
                {subscription.tier === 'ADMIN' && (
                  <SidebarLink 
                     to="/app/admin" 
                     label="관리자 피드백" 
                     icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>}
                  />
                )}
             </div>

             {/* Persona Section */}
             <div id="tutorial-persona-section" className="pt-4 border-t border-slate-100">
                {!isSidebarCollapsed && (
                  <div className="px-3 mb-3 flex justify-between items-center">
                     <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Personas</span>
                     <button onClick={handleAddProfile} disabled={!canAddProfile} className="text-slate-400 hover:text-brand-black p-1 hover:bg-slate-100 rounded transition-colors" title="페르소나 추가">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                     </button>
                  </div>
                )}
                
                <div className="space-y-2">
                   {profiles.map(profile => {
                      const isActive = activeProfileId === profile.id;
                      const avatarColor = getAvatarColor(profile.name || 'P');
                      const initials = (profile.name || 'P').substring(0, 1).toUpperCase();
                      const isAnalyzed = !!profile.analyzedAt;

                      return (
                         <button
                           key={profile.id}
                           onClick={() => handleSelectProfile(profile.id || '')}
                           className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-all group relative border border-transparent
                              ${isActive 
                                 ? 'bg-white shadow-md border-slate-100' 
                                 : 'hover:bg-slate-50'
                              }
                              ${isSidebarCollapsed ? 'justify-center p-2' : ''}
                           `}
                           title={isSidebarCollapsed ? profile.name : undefined}
                         >
                           <div className="relative flex-shrink-0">
                               <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-all shadow-sm ${isActive ? `${avatarColor} text-white` : 'bg-slate-100 text-slate-500'}`}>
                                  {initials}
                                </div>
                               {isAnalyzed && (
                                 <div className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white bg-green-500" title="Ready"></div>
                               )}
                           </div>
                           
                           {!isSidebarCollapsed && (
                              <div className="flex-1 text-left overflow-hidden">
                                  <div className={`text-xs font-bold truncate ${isActive ? 'text-brand-black' : 'text-slate-600'}`}>{profile.name}</div>
                                  <div className="text-[10px] truncate flex items-center gap-1 text-slate-400">
                                    {isAnalyzed ? <span className="text-green-600">● Ready</span> : '○ Setup'}
                                  </div>
                              </div>
                           )}

                           {isActive && !isSidebarCollapsed && (
                             <div className="w-1.5 h-1.5 rounded-full bg-brand-black"></div>
                           )}
                         </button>
                      );
                   })}
                   
                   {/* Compact Add Button for Collapsed Mode */}
                   {isSidebarCollapsed && canAddProfile && (
                      <button
                        onClick={handleAddProfile}
                        className="w-full flex justify-center p-2 mt-2 rounded-xl text-slate-400 hover:text-brand-sage hover:bg-brand-sage/10 transition-colors border border-dashed border-slate-300"
                        title="페르소나 추가"
                      >
                         <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      </button>
                   )}
                </div>
             </div>
          </nav>

          {/* Bottom Controls */}
          <div className="p-4 border-t border-slate-100 bg-white">
             {!isSidebarCollapsed && (
                <div className="mb-4">
                  {subscription.status === 'TRIAL' && (
                    <div className={`mb-3 p-3 rounded-xl border ${trialBgColor} ${trialBorderColor}`}>
                      <div className="flex justify-between items-center mb-2">
                         <span className={`text-[10px] font-extrabold uppercase ${trialTextColor}`}>Free Trial</span>
                         <span className={`text-[10px] font-bold ${isTrialCritical ? 'text-orange-600' : 'text-slate-600'}`}>{daysRemaining}일 남음</span>
                      </div>
                      <div className="w-full bg-white rounded-full h-1.5 overflow-hidden">
                         <div 
                           className={`h-full rounded-full ${trialBarColor} transition-all duration-500`} 
                           style={{ width: `${Math.max(0, Math.min(100, (daysRemaining || 0) / 14 * 100))}%` }}
                         ></div>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1.5 uppercase tracking-wide">
                      <span>Monthly Usage</span>
                      <span>{subscription.tier === 'ADMIN' ? '∞' : (subscription.usageLimit === 9999 ? '∞' : `${subscription.usageCount}/${subscription.usageLimit}`)}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${subscription.usageCount >= subscription.usageLimit && subscription.tier !== 'ADMIN' ? 'bg-brand-red' : 'bg-brand-black'}`} 
                        style={{ width: `${subscription.tier === 'ADMIN' ? 0 : Math.min(100, (subscription.usageCount / (subscription.usageLimit || 1)) * 100)}%` }}
                      ></div>
                  </div>
                </div>
             )}
             
             <button 
                onClick={() => setShowFeedback(true)}
                className={`w-full flex items-center gap-2 px-3 py-2.5 border border-slate-200 text-slate-600 text-xs font-bold rounded-xl hover:bg-slate-50 hover:text-brand-black transition-colors ${isSidebarCollapsed ? 'justify-center border-0 bg-slate-50 text-brand-black' : ''}`} 
                title="피드백 보내기"
             >
                <span className="text-base">💬</span>
                {!isSidebarCollapsed && <span>피드백 보내기</span>}
             </button>
          </div>
       </aside>

       {/* Main Content */}
       <main className={`flex-1 flex flex-col min-w-0 bg-[#F8F9FA] relative z-0 transition-all duration-300 ${isPinned ? '' : 'ml-[80px]'}`}>
          
          <BillingNotification />

          <header className="h-20 bg-transparent flex items-center justify-between px-6 md:px-8 flex-shrink-0 z-10 sticky top-0 backdrop-blur-sm">
             <div className="flex items-center gap-3">
               {/* EDITABLE HEADER PROFILE NAME */}
               {activeProfile ? (
                 <div 
                   onClick={startHeaderRenaming}
                   className="flex items-center gap-3 bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200 hover:border-slate-300 transition-all cursor-pointer group"
                   title="이름 변경"
                 >
                    <div className={`w-2.5 h-2.5 rounded-full ${activeProfile?.analyzedAt ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]' : 'bg-slate-300'}`}></div>
                    {isRenamingProfile ? (
                      <input 
                        type="text" 
                        value={tempProfileName}
                        onChange={(e) => setTempProfileName(e.target.value)}
                        onBlur={saveHeaderRenaming}
                        onKeyDown={(e) => e.key === 'Enter' && saveHeaderRenaming()}
                        className="bg-transparent text-sm font-bold text-brand-black outline-none w-32 border-b border-brand-black"
                        autoFocus
                      />
                    ) : (
                      <>
                         <span className="text-sm font-bold text-brand-black">{activeProfile.name}</span>
                         <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-300 group-hover:text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </>
                    )}
                 </div>
               ) : (
                 <div className="text-sm font-bold text-slate-400 bg-white px-4 py-2 rounded-full border border-slate-100">프로필을 선택하세요</div>
               )}
             </div>
             
             <div className="flex items-center gap-4">
                {/* Tutorial Restart */}
                <button
                  onClick={handleRestartTutorial}
                  className="w-10 h-10 flex items-center justify-center rounded-full text-slate-400 hover:text-brand-black hover:bg-white transition-all"
                  title="튜토리얼 다시보기"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </button>

                <button 
                  onClick={() => setShowProfile(true)}
                  className="flex items-center gap-2 pl-1 pr-3 py-1 bg-white rounded-full border border-slate-200 hover:border-slate-300 transition-all shadow-sm"
                >
                   <div className="w-8 h-8 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-xs">
                     {user?.email?.charAt(0).toUpperCase()}
                   </div>
                   <span className="text-xs font-bold text-slate-700 hidden md:block max-w-[100px] truncate">{user?.email?.split('@')[0]}</span>
                   <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-slate-400"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
             </div>
          </header>

          <div className="flex-1 overflow-hidden p-6 md:p-8 pt-0 transition-all">
             <Routes>
                {/* Widget Mode (Default) */}
                <Route path="/" element={
                   <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-full">
                      <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-6 h-full overflow-hidden">
                         <div className="flex-[3] min-h-0">
                           {renderSources('widget')}
                         </div>
                         <div className="flex-[2] min-h-[280px]">
                           {renderStyle('widget')}
                         </div>
                      </div>

                      <div className="md:col-span-7 lg:col-span-8 h-full overflow-hidden">
                         {renderGenerator('widget')}
                      </div>
                   </div>
                } />

                {/* Full Page Routes */}
                <Route path="/sources" element={<div className="h-full">{renderSources('full')}</div>} />
                <Route path="/style" element={<div className="h-full">{renderStyle('full')}</div>} />
                <Route path="/history" element={<div className="h-full">{renderHistory()}</div>} />
                <Route path="/long-form" element={<div className="h-full">{renderLongForm()}</div>} />
                <Route path="/admin" element={<div className="h-full"><AdminPage /></div>} />
             </Routes>
          </div>
       </main>

       {/* Toast */}
       {toast.show && (
         <div className="fixed bottom-8 right-8 bg-brand-black text-white px-5 py-4 rounded-xl shadow-2xl flex items-center gap-3 animate-[slideIn_0.3s_ease-out] z-50">
           <div className="w-6 h-6 bg-brand-sage rounded-full flex items-center justify-center text-brand-black">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
           </div>
           <span className="text-sm font-bold">{toast.message}</span>
         </div>
       )}

       <TutorialOverlay isOpen={showTutorial} onClose={handleCloseTutorial} />
       <FeedbackModal isOpen={showFeedback} onClose={() => setShowFeedback(false)} />
       <ProfileSettings isOpen={showProfile} onClose={() => setShowProfile(false)} />
    </div>
  );
};

const ProtectedRoute = ({ children }: { children?: React.ReactNode }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
     return (
        <div className="flex h-screen items-center justify-center bg-[#F8F9FA]">
           <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-brand-sage"></div>
        </div>
     );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <SubscriptionProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/pricing" element={<PublicPricingPage />} />
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/blog/new" element={<BlogEditorPage />} />
            <Route path="/blog/edit/:id" element={<BlogEditorPage />} />
            <Route path="/blog/:id" element={<BlogPostPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/upgrade-success" element={<UpgradeSuccessPage />} />
            
            <Route 
              path="/app/*" 
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              } 
            />
            
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </SubscriptionProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;
