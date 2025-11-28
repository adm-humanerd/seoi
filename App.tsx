import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { SubscriptionProvider, useSubscription } from './contexts/SubscriptionContext.tsx';

// Pages
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage } from './components/LoginPage.tsx';
import { BlogPage } from './pages/BlogPage.tsx';
import { BlogPostPage } from './pages/BlogPostPage.tsx';
import { BlogEditorPage } from './pages/BlogEditorPage.tsx';
import { PublicPricingPage } from './pages/PublicPricingPage.tsx';
import { TermsPage } from './pages/TermsPage.tsx';
import { PrivacyPage } from './pages/PrivacyPage.tsx';
import { FeaturesPage } from './pages/FeaturesPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { UpgradeSuccessPage } from './pages/UpgradeSuccessPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';

// Components
import { KnowledgeBase } from './components/KnowledgeBase.tsx';
import { StyleAnalysis } from './components/StyleAnalysis.tsx';
import { ContentGenerator } from './components/ContentGenerator.tsx';
import { ProfileSettings } from './components/ProfileSettings.tsx';
import { TutorialOverlay } from './components/TutorialOverlay.tsx';
import { BillingNotification } from './components/BillingNotification.tsx';
import { LongFormGenerator } from './components/LongFormGenerator.tsx';
import { HistoryPage } from './components/HistoryPage.tsx';
import { FeedbackModal } from './components/FeedbackModal.tsx';
import { AppLogo } from './components/AppLogo.tsx';

// Services & Types
import { 
  fetchSources, addSourceToDB, deleteSourcesFromDB,
  fetchProfiles, createProfileInDB, saveProfileToDB, deleteProfileFromDB,
  fetchHistory, addHistoryToDB, updateHistoryInDB, deleteHistoryFromDB
} from './services/databaseService.ts';
import { analyzeStyle, generateContent } from './services/geminiService.ts';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, ContentType } from './types.ts';

// --- Dashboard Layout Component ---
const DashboardLayout: React.FC = () => {
  const { user, signOut } = useAuth();
  const { subscription, canAddProfile } = useSubscription();
  const navigate = useNavigate();
  const location = useLocation();

  // State
  const [sources, setSources] = useState<SourceMaterial[]>([]);
  const [profiles, setProfiles] = useState<DigitalTwinProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [history, setHistory] = useState<GeneratedContent[]>([]);
  
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  
  const [showSettings, setShowSettings] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);

  // Load Data
  useEffect(() => {
    if (user?.id) {
      Promise.all([
        fetchSources(user.id),
        fetchProfiles(user.id),
        fetchHistory(user.id)
      ]).then(([srcs, profs, hist]) => {
        setSources(srcs);
        setProfiles(profs);
        setHistory(hist);
        
        if (profs.length > 0) {
          const savedActiveId = localStorage.getItem(`active_profile_${user.id}`);
          if (savedActiveId && profs.find(p => p.id === savedActiveId)) {
            setActiveProfileId(savedActiveId);
          } else {
            setActiveProfileId(profs[0].id || null);
          }
        }
      }).catch(err => console.error("Data load error:", err));
      
      // Tutorial Check
      const hasSeenTutorial = localStorage.getItem(`tutorial_seen_${user.id}`);
      if (!hasSeenTutorial) {
        setShowTutorial(true);
        localStorage.setItem(`tutorial_seen_${user.id}`, 'true');
      }
    }
  }, [user?.id]);

  // Handlers
  const handleAddSource = async (newSource: SourceMaterial) => {
    if (!user) return;
    try {
      await addSourceToDB(user.id, newSource);
      setSources(prev => [newSource, ...prev]);
    } catch (e) {
      console.error(e);
      alert("소스 추가 실패");
    }
  };

  const handleDeleteSource = async (id: string) => {
    if (!user) return;
    try {
      await deleteSourcesFromDB(user.id, [id]);
      setSources(prev => prev.filter(s => s.id !== id));
    } catch (e) {
      console.error(e);
      alert("소스 삭제 실패");
    }
  };

  const handleAddProfile = async () => {
    if (!user) return;
    if (!canAddProfile) {
      alert("현재 플랜의 프로필 생성 한도에 도달했습니다. 요금제를 업그레이드하세요.");
      return;
    }
    const name = prompt("새 페르소나 이름 (예: 업무용, 인스타용):");
    if (!name) return;

    try {
      const newProfile = await createProfileInDB(user.id, name);
      setProfiles(prev => [...prev, newProfile]);
      setActiveProfileId(newProfile.id || null);
    } catch (e) {
      console.error(e);
      alert("프로필 생성 실패");
    }
  };

  const handleAnalyze = async () => {
    if (!user || !activeProfileId) return;
    const profile = profiles.find(p => p.id === activeProfileId);
    if (!profile) return;

    if (sources.length === 0) {
      alert("분석할 소스가 없습니다. 지식 베이스에 자료를 추가해주세요.");
      return;
    }

    setIsAnalyzing(true);
    try {
      const result = await analyzeStyle(sources);
      const updatedProfile = { ...profile, ...result, analyzedAt: Date.now() };
      
      await saveProfileToDB(user.id, updatedProfile);
      setProfiles(prev => prev.map(p => p.id === activeProfileId ? updatedProfile : p));
    } catch (e: any) {
      console.error(e);
      alert(`분석 실패: ${e.message}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerate = async (topic: string, type: ContentType) => {
    if (!user || !activeProfileId) return;
    const profile = profiles.find(p => p.id === activeProfileId);
    if (!profile) {
      alert("프로필을 선택해주세요.");
      return;
    }

    if (!profile.analyzedAt) {
      alert("먼저 스타일 분석을 진행해주세요.");
      return;
    }

    setIsGenerating(true);
    
    const newId = crypto.randomUUID();
    const tempItem: GeneratedContent = {
       id: newId,
       originalTopic: topic,
       contentType: type,
       content: "",
       createdAt: Date.now(),
       profileId: activeProfileId
    };
    
    // Optimistic update for streaming
    setHistory(prev => [tempItem, ...prev]);

    try {
      let streamedContent = "";
      await generateContent(profile, sources, topic, type, (chunk) => {
         streamedContent += chunk;
         setHistory(prev => prev.map(item => item.id === newId ? { ...item, content: streamedContent } : item));
      });
      
      const finalItem = { ...tempItem, content: streamedContent };
      await addHistoryToDB(user.id, finalItem);
      // Final update to ensure consistency
      setHistory(prev => prev.map(item => item.id === newId ? finalItem : item));
      
    } catch (e: any) {
      console.error(e);
      alert(`생성 실패: ${e.message}`);
      setHistory(prev => prev.filter(item => item.id !== newId));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteContent = async (id: string) => {
    if (!user) return;
    try {
      await deleteHistoryFromDB(user.id, id);
      setHistory(prev => prev.filter(h => h.id !== id));
    } catch (e) {
       console.error(e);
    }
  };

  const handleUpdateContent = async (item: GeneratedContent) => {
     if (!user) return;
     try {
        await updateHistoryInDB(user.id, item);
        setHistory(prev => prev.map(h => h.id === item.id ? item : h));
     } catch (e) {
        console.error(e);
     }
  };

  const handleProfileSelect = (id: string) => {
    setActiveProfileId(id);
    localStorage.setItem(`active_profile_${user?.id}`, id);
  };
  
  const handleProfileDelete = async (id: string) => {
     if (!user) return;
     if (confirm("정말로 이 프로필을 삭제하시겠습니까?")) {
        try {
           await deleteProfileFromDB(user.id, id);
           setProfiles(prev => prev.filter(p => p.id !== id));
           if (activeProfileId === id) setActiveProfileId(null);
        } catch (e) {
           console.error(e);
        }
     }
  };

  return (
    <div className="flex h-screen bg-[#F0F2F5] text-brand-black font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-[260px] bg-white border-r border-slate-200 flex flex-col flex-shrink-0 z-20">
         <div className="p-5 flex items-center gap-2 border-b border-slate-100">
            <AppLogo className="h-6 w-auto" />
         </div>
         
         <div className="p-4 border-b border-slate-100">
            <div className="flex items-center justify-between mb-2">
               <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Persona</span>
               {canAddProfile && (
                 <button onClick={handleAddProfile} className="text-brand-sage hover:bg-brand-sage/10 p-1 rounded transition-colors" title="페르소나 추가">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                 </button>
               )}
            </div>
            <div className="space-y-1">
               {profiles.map(profile => (
                  <button
                     key={profile.id}
                     onClick={() => handleProfileSelect(profile.id!)}
                     className={`w-full text-left px-3 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all ${activeProfileId === profile.id ? 'bg-brand-black text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'}`}
                  >
                     <span className={`w-2 h-2 rounded-full ${profile.analyzedAt ? 'bg-brand-sage' : 'bg-slate-300'}`}></span>
                     <span className="truncate">{profile.name}</span>
                  </button>
               ))}
               {profiles.length === 0 && (
                  <button onClick={handleAddProfile} className="w-full text-left px-3 py-2 rounded-lg text-sm text-slate-400 border border-dashed border-slate-200 hover:border-brand-sage hover:text-brand-sage transition-all">
                     + 페르소나 만들기
                  </button>
               )}
            </div>
         </div>

         <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            <button onClick={() => navigate('/app')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold transition-colors ${location.pathname === '/app' ? 'bg-slate-100 text-brand-black' : 'text-slate-500 hover:bg-slate-50'}`}>
               <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
               대시보드
            </button>
            <button onClick={() => navigate('/app/long-form')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold transition-colors ${location.pathname === '/app/long-form' ? 'bg-slate-100 text-brand-black' : 'text-slate-500 hover:bg-slate-50'}`}>
               <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
               긴 글 작가
            </button>
            <button onClick={() => navigate('/app/history')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-bold transition-colors ${location.pathname === '/app/history' ? 'bg-slate-100 text-brand-black' : 'text-slate-500 hover:bg-slate-50'}`}>
               <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
               히스토리
            </button>
         </nav>

         <div className="p-4 border-t border-slate-200">
            <button onClick={() => setShowFeedback(true)} className="w-full flex items-center justify-center gap-2 mb-3 bg-brand-sage/10 text-brand-sage px-3 py-2 rounded-lg text-xs font-bold hover:bg-brand-sage hover:text-white transition-all">
               💌 피드백 보내기
            </button>
            <button onClick={() => setShowSettings(true)} className="flex items-center gap-3 w-full px-2 py-2 rounded-lg hover:bg-slate-100 transition-colors">
               <div className="w-8 h-8 rounded-full bg-brand-black text-white flex items-center justify-center font-bold text-xs">
                  {user?.email?.charAt(0).toUpperCase()}
               </div>
               <div className="flex-1 text-left overflow-hidden">
                  <div className="text-xs font-bold truncate text-brand-black">{user?.email}</div>
                  <div className="text-[10px] text-slate-500">{subscription.tier} Plan</div>
               </div>
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </button>
         </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
         <BillingNotification />
         
         <div className="flex-1 overflow-hidden p-6">
            <Routes>
               <Route path="/" element={
                   <div className="grid grid-cols-1 md:grid-cols-12 gap-6 h-full">
                      <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-6 h-full overflow-hidden">
                         <div className="flex-[2] min-h-0">
                           <KnowledgeBase 
                              sources={sources} 
                              onAddSource={handleAddSource} 
                              onDeleteSource={handleDeleteSource}
                              viewMode="widget"
                           />
                         </div>
                         <div id="tutorial-persona-section" className="flex-[3] min-h-[280px]">
                           <StyleAnalysis 
                              profiles={profiles}
                              activeProfileId={activeProfileId}
                              onSelectProfile={handleProfileSelect}
                              onAddProfile={handleAddProfile}
                              onUpdateProfileName={() => {}} 
                              onDeleteProfile={handleProfileDelete}
                              isAnalyzing={isAnalyzing}
                              onAnalyze={handleAnalyze}
                              hasSources={sources.length > 0}
                              viewMode="widget"
                           />
                         </div>
                      </div>

                      <div className="md:col-span-7 lg:col-span-8 h-full overflow-hidden">
                         <ContentGenerator 
                            profile={profiles.find(p => p.id === activeProfileId) || null}
                            profiles={profiles}
                            onGenerate={handleGenerate}
                            isGenerating={isGenerating}
                            history={history}
                            onUpdateContent={handleUpdateContent}
                            onDeleteContent={handleDeleteContent}
                            viewMode="widget"
                         />
                      </div>
                   </div>
               } />
               <Route path="/long-form" element={
                 <LongFormGenerator 
                    profiles={profiles} 
                    sources={sources}
                    activeProfileId={activeProfileId}
                 />
               } />
               <Route path="/history" element={
                 <HistoryPage 
                    history={history}
                    profiles={profiles}
                    onUpdateContent={handleUpdateContent}
                    onDeleteContent={handleDeleteContent}
                 />
               } />
            </Routes>
         </div>
      </main>

      {/* Overlays */}
      <ProfileSettings isOpen={showSettings} onClose={() => setShowSettings(false)} />
      <TutorialOverlay isOpen={showTutorial} onClose={() => setShowTutorial(false)} />
      <FeedbackModal isOpen={showFeedback} onClose={() => setShowFeedback(false)} />
    </div>
  );
};

// --- Protected Route Wrapper ---
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="h-screen flex items-center justify-center bg-white"><div className="animate-spin rounded-full h-8 w-8 border-t-2 border-brand-sage"></div></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

// --- Main App Component ---
function App() {
  return (
    <Router>
      <AuthProvider>
        <SubscriptionProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/pricing" element={<PublicPricingPage />} />
            <Route path="/features" element={<FeaturesPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            
            {/* Blog Public Routes */}
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/blog/:id" element={<BlogPostPage />} />

            {/* Admin / Protected Blog Routes */}
            <Route path="/blog/new" element={<ProtectedRoute><BlogEditorPage /></ProtectedRoute>} />
            <Route path="/blog/edit/:id" element={<ProtectedRoute><BlogEditorPage /></ProtectedRoute>} />
            
            {/* Admin Dashboard */}
            <Route path="/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />

            {/* Main App Dashboard */}
            <Route path="/app/*" element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            } />
            
            {/* Fallback */}
            <Route path="/upgrade-success" element={<UpgradeSuccessPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </SubscriptionProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;