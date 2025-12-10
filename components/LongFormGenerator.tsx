
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  DigitalTwinProfile, 
  SourceMaterial, 
  OutlineItem, 
  LongFormState,
  GeneratedContent,
  ContentType
} from '../types.ts';
import { 
  generateBlogOutline, 
  generateBlogMetadata, 
  generateBlogSection
} from '../services/geminiService.ts';
import { 
  fetchSourceContents,
  addHistoryToDB,
  triggerContentWebhook
} from '../services/databaseService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { apiBaseUrl } from '../services/supabaseClient.ts';
import { markdownToHtml } from '../utils/editorUtils.ts';

// Tiptap Imports (Keep these if you plan to use editor features later, currently mostly logic focused)
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

interface LongFormGeneratorProps {
  profiles: DigitalTwinProfile[];
  sources: SourceMaterial[];
  activeProfileId: string | null;
  onContentCreated?: (item: GeneratedContent) => void;
}

export const LongFormGenerator: React.FC<LongFormGeneratorProps> = ({ profiles, sources, activeProfileId, onContentCreated }) => {
  const { user } = useAuth();
  const { subscription } = useSubscription();
  const { notify } = useNotification();
  const navigate = useNavigate();
  
  const [state, setState] = useState<LongFormState>({
    step: 'TOPIC',
    topic: '',
    outline: [],
    generatedSections: {},
    progress: 0
  });

  const [experienceInput, setExperienceInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentAction, setCurrentAction] = useState<string>('');

  const activeProfile = profiles.find(p => p.id === activeProfileId);
  const isAceMode = ['PRO', 'TEAM', 'BUSINESS', 'ENTERPRISE', 'ADMIN'].includes(subscription.tier);

  // STEP 1: Generate Outline (Client Side)
  const handleGenerateOutline = async () => {
    if (!state.topic.trim() || !activeProfile) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setCurrentAction('목차를 구성하고 있습니다...');
    try {
      const outline = await generateBlogOutline(state.topic, activeProfile, experienceInput.trim() || undefined);
      setState(prev => ({ ...prev, step: 'OUTLINE', outline }));
    } catch (e) {
      alert("목차를 만들지 못했어요. 다시 시도해주세요.");
    } finally {
      setIsProcessing(false);
    }
  };

  const updateOutlineItem = (index: number, field: keyof OutlineItem, value: string) => {
    const newOutline = [...state.outline];
    newOutline[index] = { ...newOutline[index], [field]: value };
    setState(prev => ({ ...prev, outline: newOutline }));
  };

  const removeOutlineItem = (index: number) => {
    const newOutline = state.outline.filter((_, i) => i !== index);
    setState(prev => ({ ...prev, outline: newOutline }));
  };

  const addOutlineItem = () => {
    const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
    setState(prev => ({
      ...prev,
      outline: [...prev.outline, { id: newId, title: "새 챕터", description: "내용을 입력하세요..." }]
    }));
  };

  // CLIENT SIDE FALLBACK GENERATION
  const generateClientSide = async (fullSources: SourceMaterial[]) => {
    let completedContent = "";
    const totalSteps = state.outline.length + 1; // Chapters + Metadata

    try {
      for (let i = 0; i < state.outline.length; i++) {
        const item = state.outline[i];
        setCurrentAction(`챕터 작성 중 (${i + 1}/${state.outline.length}): ${item.title}`);
        setState(prev => ({ ...prev, progress: Math.round(((i) / totalSteps) * 100) }));

        // Generate Section
        const sectionText = await generateBlogSection(
            state.topic,
            item,
            activeProfile!,
            completedContent.slice(-1000), // Context window
            fullSources,
            i === 0,
            experienceInput,
            isAceMode
        );

        completedContent += `\n\n## ${item.title}\n\n${sectionText}`;
      }

      // Metadata Generation
      setCurrentAction("마무리 정리 중 (제목, 요약 생성)...");
      setState(prev => ({ ...prev, progress: 95 }));
      
      const meta = await generateBlogMetadata(completedContent, activeProfile!);
      
      // Assemble HTML
      let finalHtml = `<h1>${meta.title || state.topic}</h1>`;
      if (meta.summary) finalHtml += `<blockquote><strong>📝 요약</strong><br/>${meta.summary}</blockquote>`;
      if (meta.intro) finalHtml += `<p>${meta.intro}</p><hr/>`;
      finalHtml += markdownToHtml(completedContent);
      if (meta.outro) finalHtml += `<hr/><h3>결론</h3><p>${meta.outro}</p>`;

      // Save
      const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
      const newItem: GeneratedContent = {
          id: newId,
          originalTopic: state.topic,
          contentType: ContentType.BLOG,
          content: finalHtml,
          createdAt: Date.now(),
          profileId: activeProfile!.id
      };

      if (user) {
        await addHistoryToDB(user.id, newItem);
        triggerContentWebhook(user.id, newItem);
      }

      setState(prev => ({ ...prev, step: 'COMPLETED', resultId: newId, progress: 100 }));
      notify('success', '글 작성이 완료되었습니다.');

    } catch (e: any) {
      console.error(e);
      setErrorMsg("작성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
      setState(prev => ({ ...prev, step: 'ERROR' }));
    }
  };

  // STEP 2: Execute Generation (Server First -> Client Fallback)
  const handleStartGeneration = async () => {
    if (!user || !activeProfile) return;

    // Transition to Generating Step immediately
    setState(prev => ({ ...prev, step: 'GENERATING', progress: 5 }));
    setIsProcessing(true);
    setErrorMsg(null);
    setCurrentAction('지식 베이스를 확인하고 있습니다...');
    
    // Identify relevant sources
    const relevantSources = sources.filter(s => 
       s.category === 'KNOWLEDGE' && 
       s.metadata?.profileId === activeProfileId
    );
    const sourceIds = relevantSources.map(s => s.id);
    let fullSources: SourceMaterial[] = [];
    if (sourceIds.length > 0) {
        fullSources = await fetchSourceContents(sourceIds);
    }

    // Try Server Side First
    try {
      const payload = {
        userId: user.id,
        userEmail: user.email,
        profile: activeProfile,
        outline: state.outline,
        topic: state.topic,
        experienceContext: experienceInput,
        isAceMode: isAceMode,
        sources: fullSources,
        apiKey: process.env.API_KEY 
      };

      setCurrentAction('서버에 작업을 요청합니다...');
      
      const res = await fetch(`${apiBaseUrl}/v1/generate-long-form`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
         // Force throw to trigger catch block for fallback
         throw new Error(`Server Error: ${res.status}`);
      }
      
      const data = await res.json();
      notify('success', '글 작성이 완료되었습니다.');
      setState(prev => ({ ...prev, step: 'COMPLETED', resultId: data.id, progress: 100 }));

    } catch (e: any) {
      console.warn("Server generation failed, switching to client-side fallback:", e);
      setCurrentAction('서버 응답 지연. 브라우저에서 직접 생성을 시작합니다...');
      // Fallback to Client Side Generation
      await generateClientSide(fullSources);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReturnHome = () => {
    navigate('/app');
  };

  const handleOpenResult = () => {
    if (state.resultId) {
       navigate('/app/history');
    }
  };

  const handleRetry = () => {
     setState(prev => ({ ...prev, step: 'OUTLINE' }));
     setErrorMsg(null);
  };

  if (!activeProfile) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center bg-white rounded-xl shadow-sm border border-slate-200">
        <h3 className="text-xl font-bold text-brand-black mb-2">페르소나가 필요해요</h3>
        <button onClick={() => navigate('/app/style')} className="px-6 py-2 bg-brand-black text-white rounded-full font-bold">스타일 설정하기</button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden relative">
      
      {/* Header */}
      {state.step !== 'GENERATING' && (
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center shrink-0">
          <div>
            <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
              <span className="text-2xl">✍️</span> 긴 글 쓰기
            </h2>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6 bg-white relative">
        
        {/* STEP 1: TOPIC */}
        {state.step === 'TOPIC' && (
          <div className="max-w-2xl mx-auto mt-10 space-y-6 animate-[fadeIn_0.5s_ease-out]">
            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold text-brand-black mb-2">어떤 글을 써볼까요?</h3>
              <p className="text-slate-500">주제를 입력하면 AI가 목차를 제안해드려요.</p>
            </div>
            
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">주제</label>
              <input 
                type="text" 
                value={state.topic} 
                onChange={(e) => setState(prev => ({ ...prev, topic: e.target.value }))}
                placeholder="예: 2025년 마케팅 트렌드 분석"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-sage focus:border-transparent outline-none text-lg"
              />
            </div>

            <div className="bg-brand-sage/5 p-4 rounded-xl border border-brand-sage/20 flex items-center gap-3">
               <div className="w-10 h-10 rounded-full bg-brand-sage text-white flex items-center justify-center font-bold text-sm">DNA</div>
               <div>
                  <div className="text-xs font-bold text-brand-sage uppercase">작성자</div>
                  <div className="font-bold text-brand-black">{activeProfile.name}</div>
               </div>
            </div>

            <button 
              onClick={handleGenerateOutline} 
              disabled={isProcessing || !state.topic}
              className="w-full py-4 bg-brand-black text-white text-lg font-bold rounded-xl hover:bg-slate-800 disabled:opacity-50 shadow-lg flex justify-center items-center gap-2"
            >
               {isProcessing ? (
                 <>
                   <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                   생각 중...
                 </>
               ) : '목차 제안받기'}
            </button>
          </div>
        )}

        {/* STEP 2: OUTLINE */}
        {state.step === 'OUTLINE' && (
          <div className="max-w-3xl mx-auto space-y-6 animate-[slideIn_0.3s_ease-out]">
            <div className="flex justify-between items-end mb-4">
               <h3 className="text-xl font-bold text-brand-black">목차 구성</h3>
               <button onClick={addOutlineItem} className="text-xs font-bold text-brand-sage hover:underline">+ 챕터 추가</button>
            </div>

            <div className="space-y-3">
              {state.outline.map((item, index) => (
                <div key={item.id} className="flex gap-3 items-start bg-slate-50 p-4 rounded-xl border border-slate-200 group">
                  <div className="w-6 h-6 bg-slate-200 rounded-full flex items-center justify-center text-xs font-bold text-slate-500 mt-1 flex-shrink-0">
                    {index + 1}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input 
                      type="text" 
                      value={item.title} 
                      onChange={(e) => updateOutlineItem(index, 'title', e.target.value)}
                      className="w-full bg-transparent font-bold text-brand-black outline-none border-b border-transparent focus:border-brand-sage placeholder:text-slate-300"
                    />
                    <textarea 
                      value={item.description}
                      onChange={(e) => updateOutlineItem(index, 'description', e.target.value)}
                      className="w-full bg-transparent text-sm text-slate-600 outline-none resize-none h-12 placeholder:text-slate-300"
                    />
                  </div>
                  <button onClick={() => removeOutlineItem(index)} className="text-slate-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-4 pt-6">
              <button 
                onClick={() => setState(prev => ({ ...prev, step: 'TOPIC' }))}
                className="flex-1 py-3 border border-slate-300 text-slate-600 font-bold rounded-xl"
              >
                이전
              </button>
              <button 
                onClick={handleStartGeneration}
                disabled={isProcessing}
                className="flex-[2] py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 shadow-lg flex flex-col items-center justify-center leading-tight transition-all active:scale-95 disabled:opacity-50"
              >
                <span>글쓰기 시작</span>
                <span className="text-[10px] opacity-70 font-normal">약 1~2분 소요됩니다</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: GENERATING (WAITING ROOM) */}
        {state.step === 'GENERATING' && (
          <div className="h-full flex flex-col items-center justify-center p-6 animate-[fadeIn_0.5s_ease-out]">
             <div className="max-w-md w-full text-center space-y-10 -mt-10"> {/* Negative margin to optical center */}
                
                {/* 1. Visual Indicator */}
                <div className="relative mx-auto w-32 h-32">
                   {/* Outer Ring */}
                   <div className="absolute inset-0 border-4 border-slate-100 rounded-full"></div>
                   {/* Spinning Ring */}
                   <div className="absolute inset-0 border-4 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
                   {/* Inner Icon Circle */}
                   <div className="absolute inset-2 bg-white rounded-full flex items-center justify-center shadow-sm">
                      <span className="text-4xl animate-pulse">✍️</span>
                   </div>
                   {/* Glow */}
                   <div className="absolute inset-0 bg-brand-sage/20 rounded-full blur-2xl animate-pulse -z-10"></div>
                </div>
                
                <div className="space-y-6">
                   {/* 2. Text Status */}
                   <div>
                      <h3 className="text-xl md:text-2xl font-extrabold text-brand-black mb-2 leading-snug break-keep">
                         {state.topic ? `'${state.topic.substring(0, 15)}${state.topic.length > 15 ? '...' : ''}'` : '글'}을 쓰고 있어요
                      </h3>
                      <p className="text-sm md:text-base text-brand-sage font-bold animate-pulse">
                         {currentAction || '작업을 준비하고 있습니다...'}
                      </p>
                   </div>
                   
                   {/* 3. Progress Bar */}
                   <div className="relative pt-2">
                      <div className="flex justify-between text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 px-1">
                         <span>Start</span>
                         <span>{state.progress}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden shadow-inner">
                         <div 
                            className="bg-gradient-to-r from-brand-sage to-emerald-500 h-full rounded-full transition-all duration-700 ease-out relative" 
                            style={{ width: `${state.progress}%` }}
                         >
                            <div className="absolute inset-0 bg-white/30 w-full h-full animate-[shimmer_1s_infinite] skew-x-12"></div>
                         </div>
                      </div>
                   </div>

                   {/* 4. Tip Box */}
                   <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left flex gap-3 shadow-sm">
                      <div className="text-lg">💡</div>
                      <p className="text-xs text-slate-500 leading-relaxed">
                         <strong>Tip:</strong> 서버 응답이 지연되면 브라우저에서 직접 생성을 이어갑니다. 창을 닫지 말고 잠시만 기다려주세요.
                      </p>
                   </div>
                </div>
             </div>
          </div>
        )}

        {/* STEP 4: COMPLETED */}
        {state.step === 'COMPLETED' && (
          <div className="h-full flex flex-col items-center justify-center p-6 animate-[scaleIn_0.3s_ease-out]">
             <div className="max-w-md w-full text-center space-y-8">
                <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto text-4xl shadow-lg mb-2 animate-[bounce_1s]">
                   🎉
                </div>
                
                <div>
                   <h3 className="text-3xl font-extrabold text-brand-black mb-4">완성되었습니다!</h3>
                   <p className="text-slate-600 text-lg leading-relaxed">
                      긴 글 초안이 히스토리에 저장되었습니다.<br/>
                      이제 에디터에서 내용을 확인하고 다듬어보세요.
                   </p>
                </div>

                <div className="flex justify-center gap-4 pt-4">
                   <button 
                      onClick={handleReturnHome}
                      className="px-8 py-3 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-all"
                   >
                      홈으로 가기
                   </button>
                   <button 
                      onClick={handleOpenResult}
                      className="px-8 py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg hover:-translate-y-0.5 flex items-center gap-2"
                   >
                      <span>결과 확인하기</span>
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                   </button>
                </div>
             </div>
          </div>
        )}

        {/* ERROR STATE */}
        {state.step === 'ERROR' && (
          <div className="h-full flex flex-col items-center justify-center p-6 animate-[fadeIn_0.5s_ease-out]">
             <div className="max-w-md w-full text-center space-y-8">
                <div className="w-24 h-24 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto text-4xl shadow-lg mb-2">
                   ⚠️
                </div>
                
                <div>
                   <h3 className="text-2xl font-extrabold text-brand-black mb-4">문제가 발생했어요</h3>
                   <p className="text-red-600 text-lg font-medium leading-relaxed bg-red-50 p-4 rounded-xl border border-red-100">
                      {errorMsg}
                   </p>
                </div>

                <button 
                   onClick={handleRetry}
                   className="px-8 py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-all shadow-lg"
                >
                   다시 시도하기
                </button>
             </div>
          </div>
        )}

      </div>
    </div>
  );
};
