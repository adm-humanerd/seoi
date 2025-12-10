
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, ContentType, SurveyType } from './types.ts';
import { KnowledgeBase } from './components/KnowledgeBase.tsx';
import { StyleAnalysis } from './components/StyleAnalysis.tsx';
import { ContentGenerator } from './components/ContentGenerator.tsx';
import { HistoryPage } from './components/HistoryPage.tsx';
import { LongFormGenerator } from './components/LongFormGenerator.tsx';
import { OsmuPage } from './components/OsmuPage.tsx';
import { ContentPlannerPage } from './pages/ContentPlannerPage.tsx';
import { ConnectPage } from './pages/ConnectPage.tsx';
import { DeveloperDocsPage } from './pages/DeveloperDocsPage.tsx';
import { ChangelogPage } from './pages/ChangelogPage.tsx';
import { analyzeStyle, generateContent } from './services/geminiService.ts';
import { 
  fetchSources, addSourceToDB, updateSourceInDB, deleteSourcesFromDB,
  fetchProfiles, createProfileInDB, saveProfileToDB, deleteProfileFromDB,
  fetchHistory, addHistoryToDB, updateHistoryInDB, deleteHistoryFromDB,
  wipeUserData, learnStyleFromContent, triggerContentWebhook,
  fetchSourceContents, syncMissingSizes
} from './services/databaseService.ts';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { SubscriptionProvider, useSubscription } from './contexts/SubscriptionContext.tsx';
import { NotificationProvider, useNotification } from './contexts/NotificationContext.tsx';
import { ConfirmProvider, useConfirm } from './contexts/ConfirmContext.tsx';
import { initializePaddle as initPaddleService } from './services/paddleService.ts';
import { LoginPage } from './components/LoginPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { FeaturesPage } from './pages/FeaturesPage.tsx';
import { PublicPricingPage } from './pages/PublicPricingPage.tsx';
import { BlogPage } from './pages/BlogPage.tsx';
import { BlogPostPage } from './pages/BlogPostPage.tsx';
import { BlogEditorPage } from './pages/BlogEditorPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { TermsPage } from './pages/TermsPage.tsx';
import { PrivacyPage } from './pages/PrivacyPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { UpgradeSuccessPage } from './pages/UpgradeSuccessPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { DashboardHome } from './pages/DashboardHome.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { ProfileSettings } from './components/ProfileSettings.tsx';
import { TutorialOverlay } from './components/TutorialOverlay.tsx';
import { FeedbackModal } from './components/FeedbackModal.tsx';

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

  // Responsive Handler
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      if (mobile) setIsSidebarOpen(false);
      else setIsSidebarOpen(true);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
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

export default function App() {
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
