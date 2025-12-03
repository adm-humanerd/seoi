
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
import { NotificationProvider, useNotification } from './contexts/NotificationContext.tsx';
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
import { AdminPage } from './pages/AdminPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { DashboardHome } from './pages/DashboardHome.tsx';

// Fix: Use React.ReactNode for children prop to avoid namespace issues
const ProtectedRoute = ({ children }: { children?: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="h-screen flex items-center justify-center bg-white"><div className="w-8 h-8 border-2 border-brand-sage rounded-full animate-spin"></div></div>;
  if (!user) return <Navigate to="/login" />;
  return <>{children}</>;
};

// --- MAIN WRAPPER ---
const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { canGenerate, incrementUsage, upgradeToPlan, subscription, daysRemaining, graceDaysRemaining, markDataAsWiped, canAddProfile } = useSubscription();
  const { notify } = useNotification();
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
  
  // Animation State
  const [isProfileSwitching, setIsProfileSwitching] = useState(false);
  
  // Cross-Component Communication
  const [generatorInitialTopic, setGeneratorInitialTopic] = useState('');

  // Handle incoming state from other pages (e.g., LongForm OSMU, Dashboard Use This)
  useEffect(() => {
    if (location.state && location.state.initialTopic) {
       setGeneratorInitialTopic(location.state.initialTopic);
       // Clear state to prevent persistence on reload (optional, but good practice)
       window.history.replaceState({}, document.title);
    } else if (location.pathname !== '/app/generate') {
       // Clear topic when navigating away
       setGeneratorInitialTopic('');
    }
  }, [location]);

  // Legacy Profile Re-analysis Prompt (Updated Logic)
  // Checks if the ACTIVE profile has legacy analysis data and prompts update exactly once.
  useEffect(() => {
    if (!activeProfileId || !user?.id || profiles.length === 0) return;

    const profile = profiles.find(p => p.id === activeProfileId);
    
    // 1. Must be already analyzed (Excludes new profiles)
    // 2. Must be missing the new 'traits' data (Legacy indicator)
    if (profile && profile.analyzedAt && !profile.deepAnalysis?.traits) {
       const storageKey = `seoi_reanalyze_prompt_${user.id}_${profile.id}`;
       const hasNotified = localStorage.getItem(storageKey);

       if (!hasNotified) {
          // Delay slightly to ensure UI is settled
          const timer = setTimeout(() => {
             notify(
               'info', 
               `📢 [업데이트] '${profile.name}'의 성향 분석 엔진이 업그레이드되었습니다. 정확한 그래프 확인을 위해 '스타일 DNA'에서 [재분석]을 진행해주세요.`, 
               10000
             );
             localStorage.setItem(storageKey, 'true');
          }, 1500);
          return () => clearTimeout(timer);
       }
    }
  }, [activeProfileId, profiles, user?.id, notify]);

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
        notify('error', "데이터를 불러오는 중 문제가 발생했습니다.");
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
      notify('error', "저장 실패");
    }
  };

  const handleDeleteContent = async (id: string) => {
    if (!user?.id) return;
    try {
      await deleteHistoryFromDB(user.id, id);
      setHistory(prev => prev.filter(h => h.id !== id));
      notify('success', "삭제되었습니다.");
    } catch (e) {
      console.error("Delete failed", e);
      notify('error', "삭제 실패");
    }
  };

  // IMPORTANT: Returns boolean indicating success
  // Added specificSourceIds and experienceContext optional parameters
  const handleGenerateContent = async (
    topic: string, 
    type: ContentType, 
    specificSourceIds?: string[], 
    experienceContext?: string
  ): Promise<boolean> => {
    if (!user || !activeProfileId) return false;
    const activeProfile = profiles.find(p => p.id === activeProfileId);
    if (!activeProfile || !activeProfile.analyzedAt) {
       notify('warning', "스타일 분석이 필요합니다. 먼저 '스타일 DNA' 메뉴에서 분석을 진행해주세요.", 5000);
       navigate('/app/style');
       return false;
    }
    
    if (!canGenerate) {
       notify('error', "이용 한도를 초과했습니다. 무제한 생성을 위해 플랜을 업그레이드 해주세요.", 6000);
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
        },
        specificSourceIds, // Pass specific IDs if any
        experienceContext // Pass experience/episode if any
      );
      await addHistoryToDB(user.id, { ...tempItem, content: finalContent });
      incrementUsage(); 
      return true; // Success
    } catch (error) {
      console.error(error);
      setHistory(prev => prev.filter(item => item.id !== tempId));
      notify('error', "콘텐츠 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
      return false; // Failed
    } finally {
      setIsGenerating(false);
    }
  };

  // NEW: Handle Active Learning & State Sync
  // Returns boolean indicating success to let child components update UI
  const handleLearnStyle = async (content: string, topic: string, profileId: string): Promise<boolean> => {
    if (!user) return false;
    try {
      // 1. DB Update & Get New Source
      const newSource = await learnStyleFromContent(user.id, profileId, content, topic);
      
      // 2. State Update (Immediate UI Reflection)
      setSources(prev => [newSource, ...prev]);
      
      notify('success', "성공적으로 학습되었습니다! '스타일 DNA' 분석을 다시 수행하면 반영됩니다.", 5000);
      return true;
    } catch (e) {
      console.error(e);
      notify('error', "학습 중 오류가 발생했습니다.");
      return false;
    }
  };

  const handleNavigateToGenerator = (topic: string) => {
     setGeneratorInitialTopic(topic);
     navigate('/app/generate');
  };

  const handleProfileChange = (id: string) => {
    setIsProfileSwitching(true);
    setActiveProfileId(id);
    if (user?.id) localStorage.setItem(`last_active_profile_${user.id}`, id);
    
    // Smooth transition
    setTimeout(() => setIsProfileSwitching(false), 300);
  };

  const handleAddProfile = async () => {
    if (!user?.id) return;
    
    // 1. Check if allowed based on tier limits (Personal: 1, Pro: 3, Business: 10)
    if (profiles.length >= subscription.maxProfiles) {
       // Custom Upgrade Trigger for Personal Tier
       if (subscription.tier === 'PERSONAL') {
          const confirmMsg = `🎯 Digital Twin 생성 제한

Personal 플랜은 1개의 Digital Twin만 생성 가능합니다.

Pro로 업그레이드하면:
✓ 3개의 Digital Twin 생성
✓ 클라이언트별 맞춤 문체
✓ 우선 지원 (24시간 이내)

현재 Personal: 19,900원/월
→ Pro: 39,000원/월 (+19,100원)

💡 하루 약 667원 추가로 3배 더 활용!

[확인]을 누르면 업그레이드 페이지로 이동합니다.`;
          
          if (confirm(confirmMsg)) {
             navigate('/pricing');
          }
       } else {
          // Generic limit message for Pro/Business/Other
          notify('warning', `현재 플랜의 프로필 한도(${subscription.maxProfiles}개)에 도달했습니다.`);
          if (subscription.tier !== 'BUSINESS' && subscription.tier !== 'ADMIN' && subscription.tier !== 'ENTERPRISE') {
             navigate('/pricing');
          } else if (subscription.tier === 'BUSINESS') {
             if(confirm("더 많은 프로필이 필요하신가요? Enterprise 플랜 문의하기")) {
                navigate('/contact');
             }
          }
       }
       return;
    }

    if (!canAddProfile) {
       notify('warning', "프로필 생성 한도에 도달했습니다. 상위 플랜으로 업그레이드 하세요.");
       return;
    }

    const name = prompt("새로운 페르소나 이름 (예: 업무용, 개인 SNS용)");
    if (name) {
      try {
        const newProfile = await createProfileInDB(user.id, name);
        setProfiles([...profiles, newProfile]);
        handleProfileChange(newProfile.id || '');
        notify('success', `새로운 프로필 '${name}'이 생성되었습니다.`);
        navigate('/app/style');
      } catch (e) {
        console.error(e);
        notify('error', "프로필 생성에 실패했습니다.");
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
      notify('error', "이름 수정 실패");
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!user?.id) return;
    if (!confirm("정말로 이 프로필을 삭제하시겠습니까?")) return;
    try {
      await deleteProfileFromDB(user.id, id);
      const newProfiles = profiles.filter(p => p.id !== id);
      setProfiles(newProfiles);
      // If deleted active profile, switch to another or none
      if (activeProfileId === id) {
        const nextProfileId = newProfiles.length > 0 ? newProfiles[0].id || null : null;
        if (nextProfileId) {
           handleProfileChange(nextProfileId);
        } else {
           setActiveProfileId(null);
        }
      }
      notify('success', "프로필이 삭제되었습니다.");
    } catch (e) {
      console.error(e);
      notify('error', "삭제 실패");
    }
  };

  const handleAddSource = async (source: SourceMaterial) => {
    if (!user?.id) return;
    try {
      await addSourceToDB(user.id, source);
      setSources(prev => [source, ...prev]);
      notify('success', "소스가 추가되었습니다.");
    } catch (e) {
      console.error(e);
      notify('error', "소스 추가 실패");
    }
  };

  const handleUpdateSource = async (source: SourceMaterial) => {
    if (!user?.id) return;
    try {
      await updateSourceInDB(user.id, source);
      setSources(prev => prev.map(s => s.id === source.id ? source : s));
      notify('success', "소스가 업데이트되었습니다.");
    } catch (e) {
      console.error(e);
      notify('error', "소스 업데이트 실패");
    }
  };

  const handleDeleteSources = async (ids: string[]) => {
    if (!user?.id) return;
    try {
      await deleteSourcesFromDB(user.id, ids);
      setSources(prev => prev.filter(s => !ids.includes(s.id)));
      notify('success', "소스가 삭제되었습니다.");
    } catch (e) {
      console.error(e);
      notify('error', "소스 삭제 실패");
    }
  };

  const handleAnalyzeStyle = async () => {
    if (!user || !activeProfileId) return;
    const profile = profiles.find(p => p.id === activeProfileId);
    if (!profile) return;

    // Filter sources for this specific profile
    const profileSources = sources.filter(s => s.metadata?.profileId === activeProfileId);
    if (profileSources.length === 0) {
       notify('warning', "이 프로필에 할당된 소스가 없습니다. 먼저 소스를 추가해주세요.", 5000);
       navigate('/app/sources');
       return;
    }

    setIsGenerating(true); 
    try {
      // Pass subscription.tier to enforce limits (Personal = Standard, Pro+ = Deep)
      const result = await analyzeStyle(profileSources, subscription.tier);
      const updatedProfile = { ...profile, ...result };
      await saveProfileToDB(user.id, updatedProfile);
      
      setProfiles(prev => prev.map(p => p.id === activeProfileId ? updatedProfile : p));
      notify('success', "스타일 분석이 완료되었습니다!");
    } catch (error: any) {
      console.error(error);
      notify('error', `분석 실패: ${error.message}`);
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
      
      {/* Sidebar Component */}
      <Sidebar 
        user={user}
        subscription={subscription}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onProfileChange={handleProfileChange}
        onAddProfile={handleAddProfile}
        onDeleteProfile={handleDeleteProfile} // Pass the handler
        onShowProfile={() => setShowProfile(true)}
        onShowTutorial={() => setShowTutorial(true)}
        onShowFeedback={() => setShowFeedback(true)}
        onNavigateAdmin={() => navigate('/admin')}
        navLinks={navLinks}
      />

      {/* --- MAIN CONTENT AREA --- */}
      <main className={`flex-1 min-w-0 bg-[#F8F9FA] relative transition-all duration-300 ${isProfileSwitching ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'}`}>
         {/* Use key to force re-mount on profile change for clean state */}
         <div className="h-full w-full" key={activeProfileId}>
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
                       sources={sources}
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
                       activeProfileId={activeProfileId}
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
         </div>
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
          <NotificationProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/pricing" element={<PublicPricingPage />} />
              <Route path="/contact" element={<ContactPage />} />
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
          </NotificationProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </Router>
  );
}
