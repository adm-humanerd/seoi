
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, ContentType } from './types.ts';
import { KnowledgeBase } from './components/KnowledgeBase.tsx';
import { StyleAnalysis } from './components/StyleAnalysis.tsx';
import { ContentGenerator } from './components/ContentGenerator.tsx';
import { HistoryPage } from './components/HistoryPage.tsx';
import { analyzeStyle, generateContent } from './services/geminiService.ts';
import { 
  fetchSources, addSourceToDB, updateSourceInDB, deleteSourcesFromDB,
  fetchProfiles, createProfileInDB, saveProfileToDB, deleteProfileFromDB, // Updated imports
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
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { UpgradeSuccessPage } from './pages/UpgradeSuccessPage.tsx';
import { AppLogo } from './components/AppLogo.tsx';
import { BillingNotification } from './components/BillingNotification.tsx';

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
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  useEffect(() => {
    initPaddleService();
  }, []);

  // --- Data Fetching from DB ---
  useEffect(() => {
    const loadData = async () => {
      if (!user) return;
      setIsLoadingData(true);
      
      try {
        // --- Data Retention Policy Check ---
        const RETENTION_MS = 21 * 24 * 60 * 60 * 1000;
        const timeSinceStart = Date.now() - subscription.trialStartDate;
        
        if (subscription.status === 'EXPIRED' && timeSinceStart > RETENTION_MS && !subscription.dataWiped) {
          console.log("Data retention period expired. Wiping user sources & profile...");
          try {
            await wipeUserData(user.id);
            markDataAsWiped(); // Update subscription context state
            
            showToast("체험 종료 후 7일이 경과하여 소스 파일과 프로필 데이터가 초기화되었습니다.");
            
            // Only load history, clear other data in UI
            const dbHistory = await fetchHistory(user.id);
            setHistory(dbHistory);
            setSources([]);
            setProfiles([]);
            setActiveProfileId(null);
            setIsLoadingData(false);
            return; // Stop here, don't load sources/profile
          } catch (e) {
            console.error("Auto-wipe failed:", e);
          }
        }
        // -----------------------------------

        // 1. Load Sources
        const dbSources = await fetchSources(user.id);
        setSources(dbSources);
        
        // Calculate last style update
        const latest = dbSources
          .filter(s => s.category === 'STYLE')
          .reduce((max, s) => Math.max(max, s.lastModified || s.dateAdded), 0);
        setLastStyleUpdate(latest);

        // 2. Load Profiles (Multi-Profile)
        const dbProfiles = await fetchProfiles(user.id);
        setProfiles(dbProfiles);
        
        // Set Active Profile
        if (dbProfiles.length > 0) {
          // Restore last used or default to first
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
  }, [user, subscription.status]); 

  // Check tutorial status on mount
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

  // --- Handlers using DB Service ---

  const handleAddSource = async (source: SourceMaterial) => {
    if (!user) return;
    
    // Optimistic UI Update
    setSources(prev => [source, ...prev]);
    if (source.category === 'STYLE') {
      setLastStyleUpdate(Date.now());
      showToast("새로운 스타일 소스가 추가되었습니다. 분석을 업데이트해주세요.");
    }

    try {
      await addSourceToDB(user.id, source);
    } catch (error) {
      console.error("Failed to add source to DB", error);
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
      console.error("Failed to update source in DB", error);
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
      console.error("Failed to delete sources from DB", error);
      showToast("삭제에 실패했습니다.");
    }
  };

  // --- Profile Management Handlers ---

  const handleAddProfile = async () => {
    if (!user) return;
    if (!canAddProfile) {
      if (confirm("프로필 추가 한도에 도달했습니다. 더 많은 페르소나를 관리하려면 요금제를 업그레이드하세요.")) {
        navigate('/pricing');
      }
      return;
    }
    
    // Prompt for name
    const name = window.prompt("새 프로필 이름을 입력하세요 (예: 인스타그램 부계정):");
    if (!name || !name.trim()) return;

    try {
      const newProfile = await createProfileInDB(user.id, name.trim());
      setProfiles(prev => [...prev, newProfile]);
      setActiveProfileId(newProfile.id || null); // Switch to new profile
      showToast(`'${name}' 프로필이 생성되었습니다.`);
    } catch (error) {
      console.error("Failed to create profile", error);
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
      console.error("Failed to update profile name", error);
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!user) return;
    if (!confirm("정말로 이 프로필을 삭제하시겠습니까? 분석된 스타일 데이터가 사라집니다.")) return;

    try {
      await deleteProfileFromDB(user.id, id);
      setProfiles(prev => prev.filter(p => p.id !== id));
      
      // If deleted active profile, switch to another
      if (activeProfileId === id) {
        const remaining = profiles.filter(p => p.id !== id);
        setActiveProfileId(remaining.length > 0 ? remaining[0].id || null : null);
      }
      showToast("프로필이 삭제되었습니다.");
    } catch (error) {
      console.error("Failed to delete profile", error);
      showToast("삭제에 실패했습니다.");
    }
  };

  const handleSelectProfile = (id: string) => {
    setActiveProfileId(id);
    if (user) {
      localStorage.setItem(`last_active_profile_${user.id}`, id);
    }
  };

  const handleAnalyzeStyle = async () => {
    if (!user || !activeProfileId) {
      alert("프로필을 선택해주세요.");
      return;
    }

    const styleSources = sources.filter(s => s.category === 'STYLE');
    if (styleSources.length === 0) {
      alert("분석할 '말투 학습용(Style)' 소스가 없습니다.");
      return;
    }

    setIsAnalyzing(true);
    try {
      // 1. Analyze
      const analyzedData = await analyzeStyle(sources);
      
      // 2. Merge with current active profile
      const activeProfile = profiles.find(p => p.id === activeProfileId);
      if (!activeProfile) throw new Error("Active profile not found");

      const updatedProfile: DigitalTwinProfile = {
        ...activeProfile,
        ...analyzedData,
        analyzedAt: Date.now()
      };

      // 3. Save to DB
      await saveProfileToDB(user.id, updatedProfile);
      
      // 4. Update State
      setProfiles(prev => prev.map(p => p.id === activeProfileId ? updatedProfile : p));
      
      showToast("스타일 분석 완료!");
    } catch (error: any) {
      alert(error.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Get Current Active Profile Object
  const activeProfile = profiles.find(p => p.id === activeProfileId) || null;
  const isProfileOutdated = activeProfile ? (lastStyleUpdate > (activeProfile.analyzedAt || 0)) : false;

  const handleGenerateContent = async (topic: string, type: ContentType) => {
    if (!user || !activeProfile) {
      alert("먼저 스타일 분석을 진행해주세요.");
      return;
    }

    if (!activeProfile.analyzedAt) {
       alert("선택된 프로필의 스타일 분석이 필요합니다. [분석 실행] 버튼을 눌러주세요.");
       return;
    }

    if (!canGenerate) {
      if (confirm("사용 한도를 초과했거나 체험 기간이 만료되었습니다. 업그레이드 페이지로 이동하시겠습니까?")) {
         navigate('/pricing');
      }
      return;
    }

    setIsGenerating(true);
    const tempId = Date.now().toString(); 

    const tempItem: GeneratedContent = {
      id: tempId,
      originalTopic: topic,
      contentType: type,
      content: "",
      createdAt: Date.now()
    };
    
    setHistory(prev => [tempItem, ...prev]);

    try {
      let finalContent = "";
      
      await generateContent(
        activeProfile, 
        sources, 
        topic, 
        type, 
        (chunk) => {
          finalContent += chunk;
          setHistory(prev => prev.map(item => {
            if (item.id === tempId) {
              return { ...item, content: finalContent };
            }
            return item;
          }));
        }
      );
      
      const completedItem = { ...tempItem, content: finalContent };
      await addHistoryToDB(user.id, completedItem);
      incrementUsage(); 
      
    } catch (error) {
      console.error(error);
      alert("생성 실패");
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

  const hasSources = sources.filter(s => s.category === 'STYLE').length > 0;

  // Render Helpers
  const renderSources = (viewMode: 'widget' | 'full' = 'full') => (
    <KnowledgeBase 
      sources={sources} 
      onAddSource={handleAddSource} 
      onUpdateSource={handleUpdateSource}
      onDeleteSources={handleDeleteSources}
      viewMode={viewMode}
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
      onGenerate={handleGenerateContent}
      isGenerating={isGenerating}
      history={history}
      onUpdateContent={handleUpdateContent}
      onDeleteContent={handleDeleteContent}
      viewMode={viewMode}
    />
  );

  const renderHistory = () => (
    <HistoryPage
      history={history}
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
        className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group relative
          ${active 
            ? 'bg-brand-black text-white shadow-md' 
            : 'text-slate-600 hover:bg-slate-100 hover:text-brand-black'
          }
          ${isSidebarCollapsed ? 'justify-center' : ''}
        `}
        title={isSidebarCollapsed ? label : undefined}
      >
        <div className="flex-shrink-0">{icon}</div>
        {!isSidebarCollapsed && <span className="font-medium whitespace-nowrap overflow-hidden transition-all duration-300">{label}</span>}
        
        {/* Tooltip for collapsed state */}
        {isSidebarCollapsed && (
          <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-50 transition-opacity">
            {label}
          </div>
        )}
      </Link>
    );
  };

  // Helper to get color for persona avatar
  const getAvatarColor = (name: string) => {
    const colors = ['bg-blue-500', 'bg-purple-500', 'bg-pink-500', 'bg-orange-500', 'bg-teal-500', 'bg-indigo-500'];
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
  
  // Logic to determine Trial Bar Color (Green -> Orange -> Red)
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
    <div className="flex h-screen bg-brand-light font-sans text-brand-black overflow-hidden relative">
       {/* Sidebar */}
       <aside 
          className={`bg-white border-r border-slate-200 flex-shrink-0 flex flex-col z-20 transition-all duration-300 relative group
            ${isSidebarCollapsed ? 'w-20' : 'w-64'}
          `}
       >
          {/* Toggle Button */}
          <button 
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className={`absolute -right-3 top-5 z-50 w-6 h-6 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-brand-sage hover:border-brand-sage shadow-sm transition-all duration-300 transform ${isSidebarCollapsed ? 'rotate-180' : ''}`}
            title={isSidebarCollapsed ? "메뉴 펼치기" : "메뉴 접기"}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>

          <div className={`h-16 flex items-center border-b border-slate-200 ${isSidebarCollapsed ? 'justify-center' : 'justify-start px-6'}`}>
             <div className="flex items-center justify-center">
                {isSidebarCollapsed ? (
                  <AppLogo variant="icon" className="w-8 h-8" />
                ) : (
                  <AppLogo variant="full" className="h-7 w-auto" />
                )}
             </div>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto overflow-x-hidden">
             <SidebarLink 
               to="/app" 
               label="Studio" 
               icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>}
             />

             <SidebarLink 
               to="/app/sources" 
               label="Sources" 
               icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>}
             />

             <SidebarLink 
               to="/app/style" 
               label="Style DNA" 
               icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>}
             />

             <SidebarLink 
               to="/app/history" 
               label="History" 
               icon={<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>}
             />

             {/* Separator */}
             <div className="py-2">
                <div className="h-px bg-slate-100 mx-2"></div>
             </div>

             {/* Persona Management Section in Sidebar */}
             <div id="tutorial-persona-section">
                {!isSidebarCollapsed && (
                  <div className="px-3 pb-2 text-xs font-bold text-slate-400 uppercase tracking-wider flex justify-between items-center">
                     <span>Personas</span>
                     <span className="bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded text-[10px]">{profiles.length}</span>
                  </div>
                )}
                
                <div className="space-y-1">
                   {profiles.map(profile => {
                      const isActive = activeProfileId === profile.id;
                      const avatarColor = getAvatarColor(profile.name || 'P');
                      const initials = (profile.name || 'P').substring(0, 1).toUpperCase();
                      const isAnalyzed = !!profile.analyzedAt;

                      return (
                         <button
                           key={profile.id}
                           onClick={() => handleSelectProfile(profile.id || '')}
                           className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all group relative
                              ${isActive 
                                 ? 'bg-brand-black text-white shadow-md' 
                                 : 'text-slate-600 hover:bg-slate-50'
                              }
                              ${isSidebarCollapsed ? 'justify-center' : ''}
                           `}
                           title={isSidebarCollapsed ? profile.name : undefined}
                         >
                           <div className="relative">
                               <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-bold border-2 transition-all ${isActive ? 'bg-white text-brand-black border-transparent' : `${avatarColor} text-white border-white`}`}>
                                  {initials}
                               </div>
                               {/* Status Badge */}
                               <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${isAnalyzed ? 'bg-green-500' : 'bg-slate-300'}`} title={isAnalyzed ? "스타일 분석 완료" : "분석 필요"}></div>
                           </div>
                           
                           {!isSidebarCollapsed && (
                              <div className="flex-1 text-left overflow-hidden">
                                  <div className={`text-sm font-bold truncate ${isActive ? 'text-white' : 'text-slate-700'}`}>{profile.name}</div>
                                  <div className={`text-[10px] truncate ${isActive ? 'text-slate-300' : 'text-slate-400'}`}>
                                    {isAnalyzed ? 'Analysis Ready' : 'Needs Analysis'}
                                  </div>
                              </div>
                           )}

                           {/* Active Indicator Pulse */}
                           {isActive && !isSidebarCollapsed && (
                              <span className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse absolute right-2 top-1/2 -translate-y-1/2"></span>
                           )}

                            {/* Tooltip for collapsed state */}
                           {isSidebarCollapsed && (
                              <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 bg-slate-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-50 transition-opacity">
                                 {profile.name} {isActive && '(Active)'}
                              </div>
                           )}
                         </button>
                      );
                   })}

                   {/* Add Persona Button */}
                   <button
                     onClick={handleAddProfile}
                     disabled={!canAddProfile}
                     className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all group relative border border-dashed border-slate-300 hover:border-brand-sage hover:bg-brand-sage/5 text-slate-500 hover:text-brand-sage mt-2
                        ${isSidebarCollapsed ? 'justify-center' : ''}
                        ${!canAddProfile && 'opacity-50 cursor-not-allowed'}
                     `}
                     title={!canAddProfile ? "프로필 추가 한도 초과" : "새 페르소나 추가"}
                   >
                      <div className="w-6 h-6 flex items-center justify-center">
                         <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      </div>
                      {!isSidebarCollapsed && <span className="text-xs font-bold">New Persona</span>}
                   </button>
                </div>
             </div>
          </nav>

          <div className="p-4 border-t border-slate-200">
             {/* Simple Usage Bar for Sidebar - Hidden when collapsed */}
             {!isSidebarCollapsed && (
                <div className="mb-4 animate-[fadeIn_0.3s_ease-out]">
                  
                  {/* Trial Indicator */}
                  {subscription.status === 'TRIAL' && (
                    <div className={`mb-3 p-2 rounded-lg border ${trialBgColor} ${trialBorderColor}`}>
                      <div className="flex justify-between items-center mb-1">
                         <span className={`text-[10px] font-bold uppercase ${trialTextColor}`}>Free Trial</span>
                         <span className={`text-[10px] font-bold ${isTrialCritical ? 'text-orange-600' : 'text-brand-black'}`}>{daysRemaining}일 남음</span>
                      </div>
                      <div className="w-full bg-white rounded-full h-1.5 overflow-hidden border border-slate-100">
                         <div 
                           className={`h-full rounded-full ${trialBarColor} transition-all duration-500`} 
                           style={{ width: `${Math.max(0, Math.min(100, (daysRemaining || 0) / 14 * 100))}%` }}
                         ></div>
                      </div>
                      {isTrialCritical && (
                         <p className="text-[10px] font-bold text-orange-600 mt-1 text-center">결제 필요</p>
                      )}
                    </div>
                  )}

                  {subscription.status === 'EXPIRED' && (
                    <div className="mb-3 p-2 bg-red-50 rounded-lg border border-red-200 text-center animate-pulse">
                       <p className="text-xs font-extrabold text-red-600">⚠ 체험 만료</p>
                       <p className="text-[10px] font-medium text-red-500 mt-1">
                         {graceDaysRemaining !== null ? `${graceDaysRemaining}일 후 데이터 삭제` : '데이터 삭제 예정'}
                       </p>
                    </div>
                  )}

                  <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1 uppercase">
                      <span>Usage</span>
                      <span>{subscription.tier === 'ADMIN' ? '∞' : (subscription.usageLimit === 9999 ? '∞' : `${subscription.usageCount}/${subscription.usageLimit}`)}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${subscription.usageCount >= subscription.usageLimit && subscription.tier !== 'ADMIN' ? 'bg-brand-red' : 'bg-brand-sage'}`} 
                        style={{ width: `${subscription.tier === 'ADMIN' ? 0 : Math.min(100, (subscription.usageCount / (subscription.usageLimit || 1)) * 100)}%` }}
                      ></div>
                  </div>
                </div>
             )}
             
             <div className="flex flex-col gap-2">
               <Link to="/pricing" className={`w-full flex items-center gap-2 px-3 py-2 border border-slate-200 text-slate-600 text-xs font-bold rounded hover:bg-slate-50 transition-colors ${isSidebarCollapsed ? 'justify-center border-0 bg-slate-100' : ''}`} title="Upgrade">
                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                  {!isSidebarCollapsed && <span>{subscription.status === 'EXPIRED' ? 'Upgrade Now' : 'Upgrade'}</span>}
               </Link>
             </div>
          </div>
       </aside>

       {/* Main Content */}
       <main className="flex-1 flex flex-col min-w-0 bg-brand-light relative z-0">
          
          {/* Notification Banner Inserted Here */}
          <BillingNotification />

          <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 flex-shrink-0 z-10 shadow-sm">
             <div className="flex items-center gap-2">
               <h1 className="text-lg font-bold text-brand-black">Project: {activeProfile?.name || 'Default Persona'}</h1>
               {activeProfile && (
                 <span className="text-[10px] px-2 py-0.5 bg-brand-sage/10 text-brand-sage rounded font-bold border border-brand-sage/20 uppercase tracking-wide">
                   Active Persona
                 </span>
               )}
             </div>
             
             <div className="flex items-center gap-3">
                {subscription.status === 'TRIAL' && (
                  <button 
                    onClick={() => navigate('/pricing')}
                    className={`hidden sm:flex text-xs text-white px-3 py-1.5 rounded-full font-bold hover:opacity-90 transition-colors shadow-lg shadow-brand-sage/20 items-center gap-1 ${isTrialCritical ? 'bg-orange-500 animate-pulse' : 'bg-brand-black'}`}
                  >
                    <span>⚡ D-{daysRemaining} Trial</span>
                  </button>
                )}

                {/* Tutorial Restart Button */}
                <button
                  onClick={handleRestartTutorial}
                  className="w-9 h-9 flex items-center justify-center rounded-full text-slate-400 hover:text-brand-sage hover:bg-brand-sage/10 transition-colors"
                  title="튜토리얼 다시보기"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </button>

                <button 
                  onClick={() => setShowProfile(true)}
                  className="w-9 h-9 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-sm border-2 border-white shadow-sm hover:scale-105 transition-transform"
                >
                  {user?.email?.charAt(0).toUpperCase()}
                </button>
             </div>
          </header>

          <div className="flex-1 overflow-hidden p-4 md:p-6 transition-all">
             <Routes>
                {/* 1. Main Dashboard View (Widget Mode) */}
                <Route path="/" element={
                   <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-full">
                      {/* Left Column: Stacked Sources & Style */}
                      <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-6 h-full overflow-hidden">
                         <div className="flex-[3] min-h-0">
                           {renderSources('widget')}
                         </div>
                         <div className="flex-[2] min-h-[300px]">
                           {renderStyle('widget')}
                         </div>
                      </div>

                      {/* Right Column: Generator */}
                      <div className="md:col-span-7 lg:col-span-8 h-full overflow-hidden">
                         {renderGenerator('widget')}
                      </div>
                   </div>
                } />

                {/* 2. Full Page Sources */}
                <Route path="/sources" element={
                   <div className="h-full">
                      {renderSources('full')}
                   </div>
                } />

                {/* 3. Full Page Style */}
                <Route path="/style" element={
                   <div className="h-full">
                      {renderStyle('full')}
                   </div>
                } />

                {/* 4. Full Page History (Generated Content) */}
                <Route path="/history" element={
                   <div className="h-full">
                      {renderHistory()}
                   </div>
                } />
             </Routes>
          </div>
       </main>

       {/* Floating Toast */}
       {toast.show && (
         <div className="fixed bottom-6 right-6 bg-brand-black text-white px-4 py-3 rounded-lg shadow-2xl flex items-center gap-3 animate-[slideIn_0.3s_ease-out] z-50">
           <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-sage"><polyline points="20 6 9 17 4 12"/></svg>
           <span className="text-sm font-medium">{toast.message}</span>
         </div>
       )}

       <TutorialOverlay isOpen={showTutorial} onClose={handleCloseTutorial} />
       <ProfileSettings isOpen={showProfile} onClose={() => setShowProfile(false)} />
    </div>
  );
};

// --- Protected Route Wrapper ---
const ProtectedRoute = ({ children }: { children: React.ReactElement }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
     return (
        <div className="flex h-screen items-center justify-center bg-brand-light">
           <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-brand-sage"></div>
        </div>
     );
  }

  if (!user) {
    // Redirect to login but save the current location to redirect back after login
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

// --- Main App Component ---
const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <SubscriptionProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/pricing" element={<PublicPricingPage />} />
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/blog/:id" element={<BlogPostPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/login" element={<LoginPage />} />
            
            {/* Protected / Admin Routes */}
            <Route path="/blog/new" element={
              <ProtectedRoute>
                <BlogEditorPage />
              </ProtectedRoute>
            } />
            <Route path="/blog/edit/:id" element={
              <ProtectedRoute>
                <BlogEditorPage />
              </ProtectedRoute>
            } />
             <Route path="/upgrade-success" element={
               <ProtectedRoute>
                 <UpgradeSuccessPage />
               </ProtectedRoute>
             } />

            {/* Main App Dashboard Routes (Everything under /app) */}
            <Route path="/app/*" element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            } />

            {/* 404 Fallback */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </SubscriptionProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;
