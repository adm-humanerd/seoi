
import React, { useState, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, ContentType, SurveyType } from './types/index.ts';
import { 
  fetchSources, addSourceToDB, updateSourceInDB, deleteSourcesFromDB,
  fetchProfiles, createProfileInDB, saveProfileToDB, deleteProfileFromDB,
  fetchHistory, addHistoryToDB, updateHistoryInDB, deleteHistoryFromDB,
  wipeUserData, learnStyleFromContent, triggerContentWebhook,
  fetchSourceContents, syncMissingSizes
} from './services/databaseService.ts';
import { analyzeStyle, generateContent } from './services/geminiService.ts';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { SubscriptionProvider, useSubscription } from './contexts/SubscriptionContext.tsx';
import { NotificationProvider, useNotification } from './contexts/NotificationContext.tsx';
import { ConfirmProvider, useConfirm } from './contexts/ConfirmContext.tsx';
import { initializePaddle as initPaddleService } from './services/paddleService.ts';

// Layout Components (Eager Load)
import { Sidebar } from './components/Sidebar.tsx';
import { BottomNav } from './components/BottomNav.tsx';
import { ProfileSettings } from './components/ProfileSettings.tsx';
import { TutorialOverlay } from './components/TutorialOverlay.tsx';
import { FeedbackModal } from './components/FeedbackModal.tsx';
import ScrollToTop from './components/ScrollToTop.tsx';

// Public Pages (Eager Load for SEO/Speed)
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx'; // Moved to pages/

// Lazy Load Heavy Components & App Pages
const KnowledgeBase = lazy(() => import('./components/KnowledgeBase.tsx').then(module => ({ default: module.KnowledgeBase })));
const StyleAnalysis = lazy(() => import('./components/StyleAnalysis.tsx').then(module => ({ default: module.StyleAnalysis })));
const ContentGenerator = lazy(() => import('./components/ContentGenerator.tsx').then(module => ({ default: module.ContentGenerator })));
// Moved Pages
const HistoryPage = lazy(() => import('./pages/HistoryPage.tsx').then(module => ({ default: module.HistoryPage })));
const OsmuPage = lazy(() => import('./pages/OsmuPage.tsx').then(module => ({ default: module.OsmuPage })));
// Corrected Path (Previously components/ContentPlannerPage.tsx)
const ContentPlannerPage = lazy(() => import('./pages/ContentPlannerPage.tsx').then(module => ({ default: module.ContentPlannerPage })));

const ConnectPage = lazy(() => import('./pages/ConnectPage.tsx').then(module => ({ default: module.ConnectPage })));
const DeveloperDocsPage = lazy(() => import('./pages/DeveloperDocsPage.tsx').then(module => ({ default: module.DeveloperDocsPage })));
const ChangelogPage = lazy(() => import('./pages/ChangelogPage.tsx').then(module => ({ default: module.ChangelogPage })));
const DesignKitPage = lazy(() => import('./pages/DesignKitPage.tsx').then(module => ({ default: module.DesignKitPage })));
const FeaturesPage = lazy(() => import('./pages/FeaturesPage.tsx').then(module => ({ default: module.FeaturesPage })));
const PublicPricingPage = lazy(() => import('./pages/PublicPricingPage.tsx').then(module => ({ default: module.PublicPricingPage })));
const BlogPage = lazy(() => import('./pages/BlogPage.tsx').then(module => ({ default: module.BlogPage })));
const BlogPostPage = lazy(() => import('./pages/BlogPostPage.tsx').then(module => ({ default: module.BlogPostPage })));
const BlogEditorPage = lazy(() => import('./pages/BlogEditorPage.tsx').then(module => ({ default: module.BlogEditorPage })));
const AboutPage = lazy(() => import('./pages/AboutPage.tsx').then(module => ({ default: module.AboutPage })));
const TermsPage = lazy(() => import('./pages/TermsPage.tsx').then(module => ({ default: module.TermsPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage.tsx').then(module => ({ default: module.PrivacyPage })));
const ContactPage = lazy(() => import('./pages/ContactPage.tsx').then(module => ({ default: module.ContactPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.tsx').then(module => ({ default: module.NotFoundPage })));
const UpgradeSuccessPage = lazy(() => import('./pages/UpgradeSuccessPage.tsx').then(module => ({ default: module.UpgradeSuccessPage })));
const AdminPage = lazy(() => import('./pages/AdminPage.tsx').then(module => ({ default: module.AdminPage })));
const DashboardHome = lazy(() => import('./pages/DashboardHome.tsx').then(module => ({ default: module.DashboardHome })));

// Loading Spinner
const PageLoader = () => (
  <div className="h-full flex items-center justify-center min-h-[50vh]">
    <div className="w-8 h-8 border-4 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
  </div>
);

// Icons
const MenuIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>;

function AppContent() {
  const { user, loading: authLoading } = useAuth();
  const { subscription, canGenerate, canAddProfile, incrementUsage } = useSubscription();
  const { notify } = useNotification();
  const { confirm } = useConfirm();
  
  // Data State
  const [profiles, setProfiles] = useState<DigitalTwinProfile[]>([]);
  const [isProfilesLoading, setIsProfilesLoading] = useState(true);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [sources, setSources] = useState<SourceMaterial[]>([]);
  const [history, setHistory] = useState<GeneratedContent[]>([]);
  
  // UI State
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [activeSurveyType, setActiveSurveyType] = useState<SurveyType>('GENERAL');
  
  // Onboarding Logic State
  const [loginCount, setLoginCount] = useState<number>(0);
  
  // Operation State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  // Console Branding (SEO-i Logo)
  useEffect(() => {
    const logo = `
   _____  ______  ____       _ 
  / ____|/ __ \\ \\/ / /      (_)
 | (___ | |  | |  | |____    _ 
  \\___ \\| |  | |  | |____|  | |
  ____) | |__| |  | |____   | |
 |_____/ \\____/ \\_\\_\\____|  |_|
    `;

    console.log(
      `%c${logo}%c\n\n:: SEO-i Content Studio :: (v1.4.0)\n\n%c ▶ Server Status: https://status.seo-i.com \n%c ▶ System Mode:   ACE (Agentic Workflow Active)`,
      'color: #97A07C; font-weight: bold; font-family: monospace;',
      'color: #333; font-weight: bold; font-size: 12px;',
      'color: #0070f3; font-weight: bold;',
      'color: #666; font-weight: bold;'
    );
  }, []);

  // Responsive Handler (Debounced to prevent white screen)
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      const mobile = width < 1024;
      
      // Update state only if changed to avoid unnecessary re-renders
      setIsMobile(prevMobile => {
        if (prevMobile !== mobile) {
          setIsSidebarOpen(!mobile); // Auto-close on mobile, open on desktop
          return mobile;
        }
        return prevMobile;
      });
    };

    // Initial call
    handleResize();

    let timeoutId: any;
    const debouncedResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(handleResize, 100); // 100ms debounce
    };

    window.addEventListener('resize', debouncedResize);
    return () => {
      window.removeEventListener('resize', debouncedResize);
      clearTimeout(timeoutId);
    };
  }, []);

  // FEEDBACK TRIGGER & ONBOARDING LOGIC
  useEffect(() => {
    if (!user) return;

    // 1. Onboarding Login Counter
    const storedCount = parseInt(localStorage.getItem(`login_count_${user.id}`) || '0');
    // Session flag to prevent incrementing on refresh
    const sessionFlag = sessionStorage.getItem(`session_logged_${user.id}`);
    
    let currentCount = storedCount;

    if (!sessionFlag) {
       currentCount = storedCount + 1;
       localStorage.setItem(`login_count_${user.id}`, currentCount.toString());
       sessionStorage.setItem(`session_logged_${user.id}`, 'true');
       
       // Show Tutorial on First Login
       if (currentCount === 1) {
          setIsTutorialOpen(true);
       }
    }
    setLoginCount(currentCount);

    // 2. Feedback Triggers based on Usage
    // EARLY: Usage >= 5
    if (subscription.usageCount >= 5) {
       const doneEarly = localStorage.getItem(`feedback_done_${user.id}_EARLY`);
       if (!doneEarly) {
          setActiveSurveyType('EARLY');
          setIsFeedbackOpen(true);
          return;
       }
    }

    // POWER: Usage >= 20
    if (subscription.usageCount >= 20) {
       const donePower = localStorage.getItem(`feedback_done_${user.id}_POWER`);
       if (!donePower) {
          setActiveSurveyType('POWER');
          setIsFeedbackOpen(true);
          return;
       }
    }
  }, [subscription.usageCount, user]);

  // Determine Guidance Level (2-5 logins)
  const showGuidance = loginCount >= 2 && loginCount <= 5;

  // Initialize Data
  useEffect(() => {
    if (user) {
      setIsProfilesLoading(true);
      fetchProfiles(user.id)
        .then(pData => {
          setProfiles(pData);
          if (pData.length > 0 && !activeProfileId) {
             const savedId = localStorage.getItem(`last_profile_${user.id}`);
             if (savedId && pData.find(p => p.id === savedId)) {
               setActiveProfileId(savedId);
             } else {
               setActiveProfileId(pData[0].id!);
             }
          }
        })
        .catch(err => console.error("Profile Fetch Error:", err))
        .finally(() => setIsProfilesLoading(false));

      fetchSources(user.id).then(async (sData) => {
        setSources(sData);
        try {
           const updatedSources = await syncMissingSizes(user.id, sData);
           if (updatedSources) {
              setSources(updatedSources);
           }
        } catch (syncErr) {
           console.warn("Size sync skipped:", syncErr);
        }
      }).catch(err => console.error("Sources Fetch Error:", err));

      fetchHistory(user.id).then(hData => {
        setHistory(hData);
      }).catch(err => console.error("History Fetch Error:", err));

      initPaddleService();
    } else {
      setProfiles([]);
      setSources([]);
      setHistory([]);
      setIsProfilesLoading(false);
    }
  }, [user]);

  // Persist Active Profile
  useEffect(() => {
    if (user && activeProfileId) {
      localStorage.setItem(`last_profile_${user.id}`, activeProfileId);
    }
  }, [activeProfileId, user]);

  // Handlers
  const handleAddSource = async (newSource: SourceMaterial) => {
    if (!user) return;
    setSources(prev => [newSource, ...prev]);
    await addSourceToDB(user.id, newSource);
    notify('success', '소스가 추가되었습니다.');
  };

  const handleUpdateSource = async (updatedSource: SourceMaterial) => {
    if (!user) return;
    setSources(prev => prev.map(s => s.id === updatedSource.id ? updatedSource : s));
    await updateSourceInDB(user.id, updatedSource);
    notify('success', '소스가 수정되었습니다.');
  };

  const handleDeleteSources = async (ids: string[]) => {
    if (!user) return;
    setSources(prev => prev.filter(s => !ids.includes(s.id)));
    await deleteSourcesFromDB(user.id, ids);
    notify('success', '소스가 삭제되었습니다.');
  };

  const handleAddProfile = async () => {
    if (!user) return;
    if (!canAddProfile) {
       notify('error', '현재 플랜에서는 더 이상 프로필을 추가할 수 없습니다.');
       return;
    }
    
    const limit = subscription.maxProfiles;
    if (profiles.length >= limit) {
       notify('warning', `현재 플랜의 프로필 생성 한도(${limit}개)에 도달했습니다. 업그레이드가 필요합니다.`);
       navigate('/pricing');
       return;
    }

    const name = prompt("새 페르소나의 이름을 입력하세요 (예: 업무용, 블로그용)");
    if (!name) return;

    try {
      const newProfile = await createProfileInDB(user.id, name);
      setProfiles(prev => [...prev, newProfile]);
      setActiveProfileId(newProfile.id!);
      notify('success', `새 페르소나 '${name}'이(가) 생성되었습니다.`);
      navigate('/app/sources'); // Guide to add sources
    } catch (e) {
      console.error(e);
      notify('error', '프로필 생성 실패');
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!user) return;
    
    const shouldDelete = await confirm({
      title: '페르소나 삭제',
      message: '정말로 이 페르소나를 삭제할까요?\n분석된 스타일과 설정이 모두 사라지며 복구할 수 없습니다.',
      confirmLabel: '삭제',
      variant: 'danger'
    });

    if (!shouldDelete) return;
    
    try {
      await deleteProfileFromDB(user.id, id);
      setProfiles(prev => prev.filter(p => p.id !== id));
      if (activeProfileId === id) {
        setActiveProfileId(null);
      }
      notify('success', '페르소나가 삭제되었습니다.');
    } catch (e) {
      console.error(e);
      notify('error', '삭제 중 오류가 발생했습니다.');
    }
  };

  const handleUpdateProfileName = async (id: string, newName: string) => {
    if (!user) return;
    const profile = profiles.find(p => p.id === id);
    if (profile) {
      const updated = { ...profile, name: newName };
      setProfiles(prev => prev.map(p => p.id === id ? updated : p));
      await saveProfileToDB(user.id, updated);
      notify('success', '이름이 변경되었습니다.');
    }
  };

  const handleAnalyze = async () => {
    if (!user || !activeProfileId) return;
    
    const profileSources = sources.filter(s => s.category === 'STYLE' && s.metadata?.profileId === activeProfileId);
    
    if (profileSources.length === 0) {
      notify('warning', "분석할 '스타일 학습용' 소스가 없습니다. 지식 베이스에서 소스를 추가해주세요.");
      navigate('/app/sources');
      return;
    }

    setIsAnalyzing(true);
    try {
      const sourceIds = profileSources.map(s => s.id);
      const fullSources = await fetchSourceContents(sourceIds);

      const analysisResult = await analyzeStyle(fullSources, subscription.tier);
      
      const currentProfile = profiles.find(p => p.id === activeProfileId);
      if (currentProfile) {
        const updatedProfile = { 
           ...currentProfile, 
           ...analysisResult,
           // Preserve existing name if user has already named it
           name: currentProfile.name || analysisResult.name, 
           id: activeProfileId,
           analyzedAt: Date.now() // Explicitly set analyzedAt to mark as complete
        };
        
        setProfiles(prev => prev.map(p => p.id === activeProfileId ? updatedProfile : p));
        await saveProfileToDB(user.id, updatedProfile);
      }
    } catch (error) {
      console.error(error);
      notify('error', '분석 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerateContent = async (
    topic: string, 
    type: ContentType, 
    specificSourceIds?: string[], 
    experienceContext?: string,
    isAceMode?: boolean,
    onProgress?: (step: string) => void
  ): Promise<boolean> => {
    if (!user || !activeProfileId) return false;
    
    if (!canGenerate) {
       notify('error', '생성 한도에 도달했거나 구독이 만료되었습니다.');
       navigate('/pricing');
       return false;
    }

    const activeProfile = profiles.find(p => p.id === activeProfileId);
    if (!activeProfile) return false;

    setIsGenerating(true);
    
    const tempId = Date.now().toString();
    const initialItem: GeneratedContent = {
      id: tempId,
      originalTopic: topic,
      contentType: type,
      content: '', 
      createdAt: Date.now(),
      profileId: activeProfileId
    };
    
    setHistory(prev => [initialItem, ...prev]);

    let fullContent = "";
    try {
      let contextSources: SourceMaterial[] = [];
      
      if (specificSourceIds && specificSourceIds.length > 0) {
         contextSources = await fetchSourceContents(specificSourceIds);
      } else {
         const candidateSources = sources.filter(s => s.category === 'KNOWLEDGE' && s.metadata?.profileId === activeProfileId);
         if (candidateSources.length > 0) {
             const limitedCandidates = candidateSources.slice(0, 10); 
             const ids = limitedCandidates.map(s => s.id);
             contextSources = await fetchSourceContents(ids);
             
             if (candidateSources.length > 10) {
                notify('info', `최근 소스 10개만 참조하여 생성합니다. (전체 ${candidateSources.length}개)`);
             }
         }
      }

      await generateContent(
        activeProfile, 
        contextSources, 
        topic, 
        type, 
        (chunk) => {
          fullContent += chunk;
          setHistory(prev => prev.map(item => 
            item.id === tempId ? { ...item, content: fullContent } : item
          ));
        },
        specificSourceIds,
        experienceContext,
        false, 
        isAceMode,
        onProgress
      );

      const finalId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
      const newItem = { ...initialItem, id: finalId, content: fullContent };
      
      setHistory(prev => prev.map(item => item.id === tempId ? newItem : item));
      
      await addHistoryToDB(user.id, newItem);
      triggerContentWebhook(user.id, newItem);

      incrementUsage();
      notify('success', '콘텐츠 생성이 완료되었습니다.');
      return true;

    } catch (error) {
      console.error(error);
      notify('error', '콘텐츠 생성 실패. 다시 시도해주세요.');
      setHistory(prev => prev.filter(item => item.id !== tempId));
      return false;
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateContent = async (updatedContent: GeneratedContent) => {
    if (!user) return;
    setHistory(prev => prev.map(item => item.id === updatedContent.id ? updatedContent : item));
    await updateHistoryInDB(user.id, updatedContent);
  };

  const handleDeleteContent = async (id: string) => {
    if (!user) return;
    setHistory(prev => prev.filter(item => item.id !== id));
    await deleteHistoryFromDB(user.id, id);
    notify('success', '삭제되었습니다.');
  };

  const handleLearnStyle = async (content: string, topic: string, profileId: string): Promise<boolean> => {
    if (!user) return false;
    
    const shouldLearn = await confirm({
      title: '스타일 학습',
      message: '이 글의 문체를 현재 페르소나의 스타일 DNA에 추가 학습시킬까요?',
      confirmLabel: '학습하기',
      variant: 'success'
    });

    if (!shouldLearn) return false;

    try {
       const newSource = await learnStyleFromContent(user.id, profileId, content, topic);
       setSources(prev => [newSource, ...prev]);
       notify('success', '스타일이 학습되었습니다! (지식 베이스에 추가됨)');
       return true;
    } catch (e) {
       notify('error', '학습 저장 실패');
       return false;
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-light">
        <div className="flex flex-col items-center gap-4">
           <div className="w-12 h-12 border-4 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
           <p className="text-brand-black font-bold animate-pulse">SEO-i Loading...</p>
        </div>
      </div>
    );
  }

  const isPublicPage = location.pathname === '/' || 
                       location.pathname === '/login' || 
                       location.pathname === '/pricing' ||
                       location.pathname === '/features' ||
                       location.pathname === '/about' ||
                       location.pathname === '/contact' ||
                       location.pathname === '/changelog' ||
                       location.pathname === '/terms' ||
                       location.pathname === '/privacy' ||
                       location.pathname === '/upgrade-success' ||
                       location.pathname === '/docs' || // Connect Docs
                       location.pathname.startsWith('/blog');

  return (
    <>
      <ScrollToTop />
      <div className={`flex bg-brand-light ${isPublicPage ? 'min-h-screen' : 'h-screen overflow-hidden'}`}>
        {!isPublicPage && user && (
          <>
            {/* Desktop Sidebar */}
            <div className={`hidden lg:block h-full shadow-xl z-30 relative transition-all ${isSidebarOpen ? 'w-64' : 'w-20'}`}>
              <Sidebar 
                user={user}
                subscription={subscription}
                profiles={profiles}
                activeProfileId={activeProfileId}
                onProfileChange={setActiveProfileId}
                onAddProfile={handleAddProfile}
                onDeleteProfile={handleDeleteProfile}
                onUpdateProfileName={handleUpdateProfileName}
                onShowProfile={() => setIsProfileModalOpen(true)}
                onShowTutorial={() => setIsTutorialOpen(true)}
                onShowFeedback={() => setIsFeedbackOpen(true)}
                onNavigateAdmin={() => navigate('/admin')}
                navLinks={[
                  { id: 'nav-home', path: '/app', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>, label: '홈' },
                  { id: 'nav-sources', path: '/app/sources', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>, label: '지식 베이스' },
                  { id: 'nav-style', path: '/app/style', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.2 7.8l-7.7 7.7a3.4 3.4 0 01-4.9-4.9l7.7-7.7a5.4 5.4 0 017.7 7.7l-7.7 7.7a7.4 7.4 0 01-10.5-10.5L12 3"/></svg>, label: '스타일 DNA' },
                  { id: 'nav-generate', path: '/app/generate', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>, label: '에디터' },
                  { id: 'nav-planner', path: '/app/planner', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>, label: '기획소' },
                  { id: 'nav-osmu', path: '/app/osmu', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/><path d="m21 2-2 2 4 4"/></svg>, label: 'OSMU 변환' },
                  { id: 'nav-history', path: '/app/history', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>, label: '히스토리' },
                  // Admin only link
                  ...( subscription.tier === 'ADMIN' ? [{ id: 'nav-kit', path: '/app/design-kit', icon: <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>, label: 'Design Kit' }] : [])
                ]}
              />
            </div>
            
            {/* Mobile Bottom Nav */}
            {isMobile && (
               <BottomNav onShowProfile={() => setIsProfileModalOpen(true)} />
            )}
          </>
        )}

        <div className={`flex-1 flex flex-col min-w-0 relative ${isPublicPage ? '' : 'overflow-hidden'}`}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/pricing" element={<PublicPricingPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/changelog" element={<ChangelogPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/blog" element={<BlogPage />} />
              <Route path="/blog/:id" element={<BlogPostPage />} />
              <Route path="/blog/edit/:id" element={<BlogEditorPage />} />
              <Route path="/blog/new" element={<BlogEditorPage />} />
              <Route path="/docs" element={<DeveloperDocsPage />} />
              <Route path="/upgrade-success" element={<UpgradeSuccessPage />} />

              {/* App Routes (Protected) */}
              <Route path="/app" element={
                 user ? <DashboardHome 
                    activeProfile={profiles.find(p => p.id === activeProfileId) || null}
                    recentSources={sources}
                    recentHistory={history}
                    onProfileChange={setActiveProfileId}
                    onAddProfile={handleAddProfile}
                    isMobile={isMobile}
                    profiles={profiles}
                    isProfilesLoading={isProfilesLoading}
                 /> : <Navigate to="/login" />
              } />
              
              <Route path="/app/sources" element={
                 user ? <KnowledgeBase 
                    sources={sources}
                    profiles={profiles}
                    onAddSource={handleAddSource}
                    onUpdateSource={handleUpdateSource}
                    onDeleteSources={handleDeleteSources}
                    activeProfileId={activeProfileId}
                    isMobile={isMobile}
                    showGuidance={showGuidance}
                 /> : <Navigate to="/login" />
              } />

              <Route path="/app/style" element={
                 user ? <StyleAnalysis 
                    profiles={profiles}
                    activeProfileId={activeProfileId}
                    onSelectProfile={setActiveProfileId}
                    onAddProfile={handleAddProfile}
                    onUpdateProfileName={handleUpdateProfileName}
                    onDeleteProfile={handleDeleteProfile}
                    isAnalyzing={isAnalyzing}
                    onAnalyze={handleAnalyze}
                    hasSources={sources.some(s => s.category === 'STYLE' && s.metadata?.profileId === activeProfileId)}
                 /> : <Navigate to="/login" />
              } />

              <Route path="/app/generate" element={
                 user ? <ContentGenerator 
                    profile={profiles.find(p => p.id === activeProfileId) || null}
                    profiles={profiles}
                    sources={sources}
                    onGenerate={handleGenerateContent}
                    isGenerating={isGenerating}
                    history={history}
                    onUpdateContent={handleUpdateContent}
                    onDeleteContent={handleDeleteContent}
                    initialTopic=""
                    onLearnStyle={handleLearnStyle}
                    isMobile={isMobile}
                    showGuidance={showGuidance}
                 /> : <Navigate to="/login" />
              } />

              <Route path="/app/history" element={
                 user ? <HistoryPage 
                    history={history}
                    profiles={profiles}
                    activeProfileId={activeProfileId}
                    onUpdateContent={handleUpdateContent}
                    onDeleteContent={handleDeleteContent}
                    onLearnStyle={handleLearnStyle}
                    isMobile={isMobile}
                 /> : <Navigate to="/login" />
              } />

              <Route path="/app/planner" element={
                 user ? <ContentPlannerPage 
                    activeProfile={profiles.find(p => p.id === activeProfileId) || null}
                    sources={sources}
                    onGenerate={handleGenerateContent}
                    isMobile={isMobile}
                 /> : <Navigate to="/login" />
              } />

              <Route path="/app/osmu" element={
                 user ? <OsmuPage 
                    activeProfile={profiles.find(p => p.id === activeProfileId) || null}
                    sources={sources}
                    onGenerate={handleGenerateContent}
                    isGenerating={isGenerating}
                    isMobile={isMobile}
                 /> : <Navigate to="/login" />
              } />

              <Route path="/app/connect" element={
                 user ? <ConnectPage /> : <Navigate to="/login" />
              } />

              <Route path="/app/design-kit" element={
                 user ? <DesignKitPage /> : <Navigate to="/login" />
              } />

              <Route path="/admin" element={
                 user ? <AdminPage /> : <Navigate to="/login" />
              } />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>

          {/* Global Modals */}
          <ProfileSettings isOpen={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} />
          <TutorialOverlay isOpen={isTutorialOpen} onClose={() => setIsTutorialOpen(false)} onRequestOpenSidebar={() => setIsSidebarOpen(true)} />
          <FeedbackModal isOpen={isFeedbackOpen} onClose={() => setIsFeedbackOpen(false)} surveyType={activeSurveyType} />
        </div>
      </div>
    </>
  );
}

// Auth Wrapper for Routes
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin h-8 w-8 border-4 border-brand-sage rounded-full border-t-transparent"></div></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

// Main App with Router
const App: React.FC = () => {
  useEffect(() => {
    const clarityId = (import.meta as any).env?.VITE_CLARITY_ID;
    if (!clarityId) return;
    // Dynamically import Clarity so bundlers only include it when used
    import('@microsoft/clarity')
      .then((mod: any) => {
        const starter = mod.start || mod.default?.start || mod.clarity?.start;
        if (typeof starter === 'function') {
          try { starter(clarityId); } catch (e) { console.warn('Clarity start failed', e); }
        } else if (typeof mod === 'function') {
          try { mod(clarityId); } catch (e) { console.warn('Clarity start failed', e); }
        } else {
          console.warn('Clarity module loaded but start function not found');
        }
      })
      .catch((err: any) => console.warn('Failed to load Clarity', err));
  }, []);
  return (
    <Router>
      <AuthProvider>
        <SubscriptionProvider>
          <NotificationProvider>
            <ConfirmProvider>
              <AppContent />
            </ConfirmProvider>
          </NotificationProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
  );
