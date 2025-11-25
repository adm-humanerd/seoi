import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { SourceMaterial, DigitalTwinProfile, GeneratedContent, ContentType } from './types.ts';
import { KnowledgeBase } from './components/KnowledgeBase.tsx';
import { StyleAnalysis } from './components/StyleAnalysis.tsx';
import { ContentGenerator } from './components/ContentGenerator.tsx';
import { analyzeStyle, generateContent } from './services/geminiService.ts';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { SubscriptionProvider, useSubscription } from './contexts/SubscriptionContext.tsx';
import { initializePaddle as initPaddleService } from './services/paddleService.ts';
import { LoginPage } from './components/LoginPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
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

// Dashboard Component (Protected Route)
const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { canGenerate, incrementUsage, upgradeToPlan, subscription } = useSubscription();
  const navigate = useNavigate();

  // --- State ---
  const [sources, setSources] = useState<SourceMaterial[]>([]);
  const [profile, setProfile] = useState<DigitalTwinProfile | null>(null);
  const [history, setHistory] = useState<GeneratedContent[]>([]);
  const [lastStyleUpdate, setLastStyleUpdate] = useState<number>(0);
  const [toast, setToast] = useState<{ show: boolean; message: string }>({ show: false, message: '' });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // UI State
  const [showProfile, setShowProfile] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);

  useEffect(() => {
    initPaddleService();
  }, []);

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

  const handleAddSource = (source: SourceMaterial) => {
    setSources(prev => [source, ...prev]);
    if (source.category === 'STYLE') {
      setLastStyleUpdate(Date.now());
      showToast("새로운 스타일 소스가 추가되었습니다. 분석을 업데이트해주세요.");
    }
  };

  const handleUpdateSource = (updatedSource: SourceMaterial) => {
    setSources(prev => prev.map(s => s.id === updatedSource.id ? updatedSource : s));
    if (updatedSource.category === 'STYLE') {
      setLastStyleUpdate(Date.now());
    }
  };

  const handleDeleteSources = (ids: string[]) => {
    const deletedSources = sources.filter(i => ids.includes(i.id));
    setSources(prev => prev.filter(item => !ids.includes(item.id)));
    
    // If any deleted source was a STYLE source, trigger update indication
    if (deletedSources.some(s => s.category === 'STYLE')) {
      setLastStyleUpdate(Date.now());
    }
  };

  const handleAnalyzeStyle = async () => {
    const styleSources = sources.filter(s => s.category === 'STYLE');
    if (styleSources.length === 0) {
      alert("분석할 '말투 학습용(Style)' 소스가 없습니다.");
      return;
    }
    setIsAnalyzing(true);
    try {
      const newProfile = await analyzeStyle(sources);
      setProfile(newProfile);
      showToast("스타일 분석 완료!");
    } catch (error: any) {
      alert(error.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerateContent = async (topic: string, type: ContentType) => {
    if (!profile) {
      alert("먼저 스타일 분석을 진행해주세요.");
      return;
    }

    if (!canGenerate) {
      if (confirm("사용 한도를 초과했거나 체험 기간이 만료되었습니다. 업그레이드 페이지로 이동하시겠습니까?")) {
         navigate('/pricing');
      }
      return;
    }

    setIsGenerating(true);
    try {
      const resultText = await generateContent(profile, sources, topic, type);
      const newItem: GeneratedContent = {
        id: Date.now().toString(),
        originalTopic: topic,
        contentType: type,
        content: resultText,
        createdAt: Date.now()
      };
      setHistory(prev => [newItem, ...prev]);
      incrementUsage(); // Track usage
    } catch (error) {
      console.error(error);
      alert("생성 실패");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateContent = (updatedContent: GeneratedContent) => {
    setHistory(prev => prev.map(item => item.id === updatedContent.id ? updatedContent : item));
    showToast("콘텐츠가 수정되었습니다.");
  };

  const handleDeleteContent = (id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  const hasSources = sources.filter(s => s.category === 'STYLE').length > 0;
  const isProfileOutdated = profile ? (lastStyleUpdate > (profile.analyzedAt || 0)) : false;

  return (
    <div className="flex h-screen bg-brand-light font-sans text-brand-black overflow-hidden relative">
       {/* Sidebar */}
       <aside className="w-16 md:w-64 bg-white border-r border-slate-200 flex-shrink-0 flex flex-col z-20 transition-all duration-300">
          <div className="h-16 flex items-center justify-center md:justify-start md:px-6 border-b border-slate-200">
             <div className="w-8 h-8 bg-brand-black rounded-lg flex items-center justify-center text-white font-bold text-lg">S</div>
             <span className="ml-3 font-extrabold text-xl hidden md:block">SEO-i</span>
          </div>

          <nav className="flex-1 p-2 md:p-4 space-y-1">
             <button className="w-full flex items-center gap-3 px-3 py-2.5 bg-brand-black text-white rounded-lg shadow-md transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                <span className="font-medium hidden md:block">Studio</span>
             </button>
             <Link to="/blog" className="w-full flex items-center gap-3 px-3 py-2.5 text-slate-600 hover:bg-slate-100 rounded-lg transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
                <span className="font-medium hidden md:block">Blog</span>
             </Link>
          </nav>

          <div className="p-4 border-t border-slate-200">
             {/* Simple Usage Bar for Sidebar */}
             <div className="mb-4 hidden md:block">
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
             <Link to="/pricing" className="w-full flex items-center justify-center gap-2 px-3 py-2 border border-slate-200 text-slate-600 text-xs font-bold rounded hover:bg-slate-50 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                <span className="hidden md:block">Upgrade</span>
             </Link>
          </div>
       </aside>

       {/* Main Content */}
       <main className="flex-1 flex flex-col min-w-0 bg-brand-light relative z-0">
          <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 flex-shrink-0 z-10 shadow-sm">
             <div className="flex items-center gap-2">
               <h1 className="text-lg font-bold text-brand-black">Project: My Persona</h1>
               <span className="text-xs px-2 py-0.5 bg-brand-sage/10 text-brand-sage rounded font-medium border border-brand-sage/20">v1.0</span>
             </div>
             
             <div className="flex items-center gap-3">
                {subscription.tier === 'FREE' && (
                  <button 
                    onClick={() => upgradeToPlan('PRO')}
                    className="hidden sm:flex text-xs bg-brand-black text-white px-3 py-1.5 rounded-full font-bold hover:bg-slate-800 transition-colors shadow-lg shadow-brand-sage/20 items-center gap-1"
                  >
                    <span>⚡ Upgrade to Pro</span>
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

          <div className="flex-1 overflow-hidden p-4 md:p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
             {/* Left Panel: Sources (4 cols) */}
             <div className="md:col-span-4 lg:col-span-3 h-full overflow-hidden flex flex-col gap-6">
                <KnowledgeBase 
                  sources={sources} 
                  onAddSource={handleAddSource} 
                  onUpdateSource={handleUpdateSource}
                  onDeleteSources={handleDeleteSources}
                />
             </div>

             {/* Center Panel: Generator (5 cols) */}
             <div className="md:col-span-8 lg:col-span-6 h-full overflow-hidden">
                <ContentGenerator 
                  profile={profile}
                  onGenerate={handleGenerateContent}
                  isGenerating={isGenerating}
                  history={history}
                  onUpdateContent={handleUpdateContent}
                  onDeleteContent={handleDeleteContent}
                />
             </div>

             {/* Right Panel: Style Analysis (3 cols) - Hidden on smaller screens or moved */}
             <div className="md:col-span-12 lg:col-span-3 h-full overflow-hidden">
                <StyleAnalysis 
                  profile={profile} 
                  isAnalyzing={isAnalyzing} 
                  onAnalyze={handleAnalyzeStyle}
                  hasSources={hasSources}
                  isOutdated={isProfileOutdated}
                />
             </div>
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

// Protected Route Wrapper
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return <div className="h-screen w-full flex items-center justify-center bg-brand-light">Loading...</div>;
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
            <Route path="/pricing" element={<PublicPricingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/blog/new" element={<ProtectedRoute><BlogEditorPage /></ProtectedRoute>} />
            <Route path="/blog/edit/:id" element={<ProtectedRoute><BlogEditorPage /></ProtectedRoute>} />
            <Route path="/blog/:id" element={<BlogPostPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/app" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/upgrade-success" element={<ProtectedRoute><UpgradeSuccessPage /></ProtectedRoute>} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </SubscriptionProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;