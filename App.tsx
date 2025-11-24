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
import { ProfileSettings } from './components/ProfileSettings.tsx';
import { TutorialOverlay } from './components/TutorialOverlay.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { UpgradeSuccessPage } from './pages/UpgradeSuccessPage.tsx';

// Dashboard Component (Protected Route)
const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { canGenerate, incrementUsage, upgradeToPlan } = useSubscription();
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

  useEffect(() => {
    initPaddleService();
  }, []);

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
  };
  const handleDeleteContent = (id: string) => setHistory(prev => prev.filter(item => item.id !== id));
  
  const isOutdated = !!(profile && lastStyleUpdate > (profile.analyzedAt || 0));

  return (
    <div className="min-h-screen bg-brand-light text-brand-black p-4 font-sans flex flex-col relative">
      <TutorialOverlay />
      <ProfileSettings isOpen={showProfile} onClose={() => setShowProfile(false)} />
      
      {/* --- HEADER --- */}
      <header className="w-full max-w-[1920px] mx-auto mb-4 flex items-center justify-between border-b border-brand-sage/20 pb-4 px-2">
        <div className="flex flex-col gap-1">
          <Link to="/" className="text-3xl font-extrabold tracking-tighter text-brand-black select-none font-sans">
            SEO-i
          </Link>
          <p className="text-brand-black/60 text-xs font-medium tracking-wide">Digital Twin Content Studio</p>
        </div>
        
        <div className="flex items-center gap-4">
           {/* Pricing Link */}
           <Link 
             to="/pricing"
             className="text-sm font-bold text-slate-500 hover:text-brand-black transition-colors px-3 py-2 rounded-md hover:bg-brand-light"
           >
             요금제
           </Link>

           {/* Avatar Button */}
           <button 
             onClick={() => setShowProfile(true)}
             className="h-10 w-10 rounded-full bg-brand-sage text-brand-black flex items-center justify-center font-bold text-lg border-2 border-white shadow-md hover:scale-105 transition-transform"
             title="계정 설정"
           >
             {user?.email?.charAt(0).toUpperCase()}
           </button>
        </div>
      </header>

      {/* --- MAIN LAYOUT --- */}
      <main className="w-full max-w-[1920px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 h-[calc(100vh-140px)] min-h-[800px]">
        {/* Left: Tools */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-4 h-full overflow-hidden">
          <div id="knowledge-panel" className="flex-[55] min-h-0 overflow-hidden">
            <KnowledgeBase 
              sources={sources} 
              onAddSource={handleAddSource} 
              onUpdateSource={handleUpdateSource}
              onDeleteSources={handleDeleteSources}
            />
          </div>
          <div id="style-panel" className="flex-[45] min-h-0 overflow-hidden">
            <StyleAnalysis 
              profile={profile}
              isAnalyzing={isAnalyzing}
              onAnalyze={handleAnalyzeStyle}
              hasSources={sources.some(s => s.category === 'STYLE')}
              isOutdated={isOutdated}
            />
          </div>
        </div>

        {/* Right: Generator */}
        <div id="generator-panel" className="lg:col-span-8 xl:col-span-9 h-full overflow-hidden">
          <ContentGenerator 
            profile={profile}
            onGenerate={handleGenerateContent}
            isGenerating={isGenerating}
            history={history}
            onUpdateContent={handleUpdateContent}
            onDeleteContent={handleDeleteContent}
          />
        </div>
      </main>

      {/* Toast */}
      {toast.show && (
        <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-50 animate-[slideIn_0.3s_ease-out]">
          <div className="bg-brand-black text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 border border-brand-sage/20">
            <div className="bg-brand-sage rounded-full p-1">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <span className="text-sm font-medium">{toast.message}</span>
          </div>
        </div>
      )}
    </div>
  );
};

// Auth Wrapper for Routes
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin h-8 w-8 border-4 border-brand-sage rounded-full border-t-transparent"></div></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

// Main App with Router
const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <SubscriptionProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/pricing" element={<PublicPricingPage />} />
            
            {/* Blog Routes */}
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/blog/:id" element={<BlogPostPage />} />
            <Route 
              path="/blog/new" 
              element={
                <ProtectedRoute>
                  <BlogEditorPage />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/blog/edit/:id" 
              element={
                <ProtectedRoute>
                  <BlogEditorPage />
                </ProtectedRoute>
              } 
            />

            <Route path="/login" element={<LoginPage />} />
            <Route 
              path="/app" 
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/upgrade-success" 
              element={
                <ProtectedRoute>
                  <UpgradeSuccessPage />
                </ProtectedRoute>
              } 
            />
            {/* Catch-all for 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </SubscriptionProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;