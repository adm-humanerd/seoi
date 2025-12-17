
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
  generateBlogSection,
  generateBlogThumbnail
} from '../services/geminiService.ts';
import { 
  fetchSourceContents,
  addHistoryToDB,
  triggerContentWebhook,
  fetchHistoryItem,
  updateHistoryInDB
} from '../services/databaseService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { apiBaseUrl, supabaseAnonKey } from '../services/supabaseClient.ts';
import { markdownToHtml, editorStyles } from '../utils/editorUtils.ts';
import { createSlashCommandExtension } from './editor/SlashCommand.tsx';
import { uploadBlogImage } from '../services/blogService.ts';
import { getLongFormCompletionEmailTemplate } from '../utils/emailTemplates.ts';

// Tiptap Imports
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import LinkExtension from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';

interface LongFormGeneratorProps {
  profiles: DigitalTwinProfile[];
  sources: SourceMaterial[];
  activeProfileId: string | null;
  onContentCreated?: (item: GeneratedContent) => void;
}

export const LongFormGenerator: React.FC<LongFormGeneratorProps> = ({ profiles, sources, activeProfileId, onContentCreated }) => {
  const { user, session } = useAuth();
  const { subscription } = useSubscription();
  const { notify } = useNotification();
  const navigate = useNavigate();
  
  const [state, setState] = useState<LongFormState>({
    step: 'TOPIC',
    topic: '',
    outline: [],
    generatedSections: {},
    progress: 0,
    finalContent: ''
  });

  const [experienceInput, setExperienceInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentAction, setCurrentAction] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  const activeProfile = profiles.find(p => p.id === activeProfileId);
  const isAceMode = ['PRO', 'TEAM', 'BUSINESS', 'ENTERPRISE', 'ADMIN'].includes(subscription.tier);

  // Slash Command Image Upload Handler
  const onSlashImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && resultEditor) {
      try {
         const url = await uploadBlogImage(file);
         if (url) {
           const alt = window.prompt("이미지의 대체 텍스트(Alt Text)를 입력하세요:", "") || "";
           (resultEditor.chain().focus() as any).setImage({ src: url, alt }).run();
         }
      } catch (error) {
         notify('error', "이미지 업로드에 실패했습니다.");
      }
    }
    e.target.value = '';
  };

  // Result Editor Setup
  const resultEditor = useEditor({
    extensions: [
      StarterKit,
      ImageExtension.configure({ inline: true }),
      LinkExtension.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "내용을 불러오는 중..." }),
      createSlashCommandExtension('hidden-slash-image-input-longform'),
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none min-h-[600px] outline-none',
      },
    },
  });

  // Sync content to editor when COMPLETED
  useEffect(() => {
    if (state.step === 'COMPLETED' && state.finalContent && resultEditor && resultEditor.isEmpty) {
        resultEditor.commands.setContent(state.finalContent);
    }
  }, [state.step, state.finalContent, resultEditor]);

  // Helper: Send Email Notification from Client (Robustness fix)
  const sendCompletionEmail = async (topic: string, resultId: string) => {
    if (!user?.email || !activeProfile) return;
    
    // Use session token if available, otherwise fallback to Anon Key
    const token = session?.access_token || supabaseAnonKey;

    try {
      const link = `${window.location.origin}/app/history`;
      const htmlBody = getLongFormCompletionEmailTemplate(topic, activeProfile.name || 'AI Editor', link);
      
      await fetch(`${apiBaseUrl}/v1/send-email`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          to: user.email,
          subject: `[SEO-i] 📝 작가님의 글이 완성되었습니다: ${topic}`,
          html: htmlBody
        })
      });
      console.log("Completion email request sent.");
    } catch (e) {
      console.warn("Failed to send email notification from client:", e);
    }
  };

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
    const totalChapters = state.outline.length;

    try {
      for (let i = 0; i < totalChapters; i++) {
        const item = state.outline[i];
        
        // PROGRESS LOGIC: Start from 10% and distribute remaining 80% across chapters
        const currentProgress = 10 + Math.round((i / totalChapters) * 80);
        
        setCurrentAction(`챕터 작성 중 (${i + 1}/${totalChapters}): ${item.title}`);
        setState(prev => ({ ...prev, progress: currentProgress }));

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

      // Metadata & Thumbnail Generation
      setCurrentAction("마무리 정리 중 (제목, 요약, 썸네일)...");
      setState(prev => ({ ...prev, progress: 95 }));
      
      const [meta, thumbnail] = await Promise.all([
          generateBlogMetadata(completedContent, activeProfile!),
          generateBlogThumbnail(state.topic, "")
      ]);
      
      // Assemble HTML
      let finalHtml = "";
      if (thumbnail) finalHtml += `<img src="${thumbnail}" alt="${state.topic}" class="rounded-xl shadow-lg mb-8 w-full object-cover max-h-[400px]" /><br/>`;
      
      finalHtml += `<h1>${meta.title || state.topic}</h1>`;
      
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
        
        // Email Notification (Client Side Trigger)
        sendCompletionEmail(state.topic, newId);
      }

      // Transition to Editor with Content
      setState(prev => ({ 
          ...prev, 
          step: 'COMPLETED', 
          resultId: newId, 
          progress: 100, 
          finalContent: finalHtml 
      }));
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
        headers: { 
          'Content-Type': 'application/json',
          // Note: generate-long-form function might also need auth header if configured to verify JWT
          // It's safer to include it.
          'Authorization': `Bearer ${session?.access_token || supabaseAnonKey}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
         throw new Error(`Server Error: ${res.status}`);
      }
      
      const data = await res.json();
      
      // Fetch the generated content to show in editor
      setCurrentAction('결과를 불러오고 있습니다...');
      const historyItem = await fetchHistoryItem(data.id);
      
      // Generate Thumbnail client-side (Hybrid approach)
      setCurrentAction('썸네일을 생성하고 있습니다...');
      const thumbnail = await generateBlogThumbnail(state.topic, "");
      
      let finalContent = historyItem?.content || '';
      if (thumbnail) {
         // Insert thumbnail at top
         const imgTag = `<img src="${thumbnail}" alt="${state.topic}" class="rounded-xl shadow-lg mb-8 w-full object-cover max-h-[400px]" /><br/>`;
         finalContent = imgTag + finalContent;
         
         // Update DB with thumbnail included
         if (historyItem) {
             await updateHistoryInDB(user.id, { id: historyItem.id, content: finalContent } as GeneratedContent);
         }
      }
      
      // Email Notification (Client Side Trigger for Reliability)
      sendCompletionEmail(state.topic, data.id);
      
      setState(prev => ({ 
          ...prev, 
          step: 'COMPLETED', 
          resultId: data.id, 
          progress: 100, 
          finalContent: finalContent
      }));
      
      notify('success', '글 작성이 완료되었습니다.');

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

  const handleSaveResult = async () => {
     if (state.resultId && resultEditor && user) {
        setIsSaving(true);
        try {
            const content = resultEditor.getHTML();
            await updateHistoryInDB(user.id, { id: state.resultId, content } as GeneratedContent);
            notify('success', '저장되었습니다.');
        } catch (e) {
            notify('error', '저장에 실패했습니다.');
        } finally {
            setIsSaving(false);
        }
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
      <style>{editorStyles}</style>
      
      {/* Hidden Input for Image Upload via Slash Command */}
      <input 
        type="file" 
        id="hidden-slash-image-input-longform" 
        className="hidden" 
        accept="image/*"
        onChange={onSlashImageUpload}
      />
      
      {/* Header */}
      {state.step !== 'GENERATING' && state.step !== 'COMPLETED' && (
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center shrink-0">
          <div>
            <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
              <span className="text-2xl">✍️</span> 긴 글 쓰기
            </h2>
          </div>
        </div>
      )}

      {/* COMPLETED / EDITOR VIEW */}
      {state.step === 'COMPLETED' && (
         <div className="flex flex-col h-full bg-white animate-[fadeIn_0.5s_ease-out]">
            {/* Editor Toolbar */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white/95 backdrop-blur-sm z-20 sticky top-0">
               <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                     <span className="w-2 h-2 rounded-full bg-green-500"></span>
                     작성 완료
                  </div>
                  <h3 className="text-lg font-bold text-brand-black truncate max-w-md">{state.topic}</h3>
               </div>
               <div className="flex gap-2">
                  <button 
                     onClick={handleReturnHome}
                     className="px-4 py-2 border border-slate-200 text-slate-600 font-bold rounded-xl text-xs hover:bg-slate-50 transition-all"
                  >
                     닫기
                  </button>
                  <button 
                     onClick={handleSaveResult}
                     disabled={isSaving}
                     className="px-5 py-2 bg-brand-black text-white font-bold rounded-xl text-xs hover:bg-slate-800 transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
                  >
                     {isSaving ? '저장 중...' : '저장하기'}
                  </button>
               </div>
            </div>
            {/* Editor Area */}
            <div className="flex-1 overflow-y-auto custom-scrollbar relative">
               <div className="max-w-3xl mx-auto px-8 py-10">
                  <EditorContent editor={resultEditor} />
               </div>
            </div>
         </div>
      )}

      <div className={`flex-1 overflow-y-auto bg-white relative ${state.step === 'COMPLETED' ? 'hidden' : ''}`}>
        
        {/* STEP 1: TOPIC */}
        {state.step === 'TOPIC' && (
          <div className="max-w-2xl mx-auto mt-10 space-y-6 animate-[fadeIn_0.5s_ease-out] p-6">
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
          <div className="max-w-3xl mx-auto space-y-6 animate-[slideIn_0.3s_ease-out] p-6 pb-24">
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

            {/* STICKY FOOTER ACTION BAR */}
            <div className="sticky bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm border-t border-slate-100 p-4 -mx-6 -mb-6 flex gap-4 z-20 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] mt-8">
              <button 
                onClick={() => setState(prev => ({ ...prev, step: 'TOPIC' }))}
                className="flex-1 py-3 border border-slate-300 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-colors"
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
                         <strong>Tip:</strong> 서버 응답이 지연되면 브라우저에서 직접 생성을 이어갑니다. 창을 닫지 말고 잠시만 기다려주세요. 작업이 완료되면 이메일로도 알림을 보내드립니다.
                      </p>
                   </div>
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
    