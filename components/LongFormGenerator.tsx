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
  generateBlogSection, 
  generateBlogMetadata, 
  generateBlogThumbnail 
} from '../services/geminiService.ts';
import { 
  addHistoryToDB, 
  triggerContentWebhook, 
  fetchSourceContents 
} from '../services/databaseService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { uploadBlogImage, uploadBase64Image } from '../services/blogService.ts';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';
import { createSlashCommandExtension } from './editor/SlashCommand.tsx';

// Tiptap Imports
import { useEditor, EditorContent, ReactRenderer } from '@tiptap/react';
// @ts-ignore
import { BubbleMenu, FloatingMenu } from '@tiptap/react';
import { Extension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import LinkExtension from '@tiptap/extension-link';
import Suggestion from '@tiptap/suggestion';
import tippy from 'tippy.js';

interface LongFormGeneratorProps {
  profiles: DigitalTwinProfile[];
  sources: SourceMaterial[];
  activeProfileId: string | null;
  onContentCreated?: (item: GeneratedContent) => void;
}

const OSMU_OPTIONS = [
  { id: ContentType.INSTAGRAM, label: '인스타그램', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg> },
  { id: ContentType.LINKEDIN, label: '링크드인', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg> },
  { id: ContentType.X_THREAD, label: 'X (Twitter)', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/></svg> },
  { id: ContentType.YOUTUBE_SCRIPT, label: '유튜브 스크립트', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg> }
];

export const LongFormGenerator: React.FC<LongFormGeneratorProps> = ({ profiles, sources, activeProfileId, onContentCreated }) => {
  const { user } = useAuth();
  const { incrementUsage, subscription } = useSubscription();
  const navigate = useNavigate();
  
  const [state, setState] = useState<LongFormState>({
    step: 'TOPIC',
    topic: '',
    outline: [],
    generatedSections: {},
    progress: 0
  });

  // Experience Injection State
  const [experienceInput, setExperienceInput] = useState('');
  const [showExperienceInput, setShowExperienceInput] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [currentProcessingSection, setCurrentProcessingSection] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // Save & OSMU Modal State
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [savedContentId, setSavedContentId] = useState<string | null>(null);
  const [showOutdatedWarning, setShowOutdatedWarning] = useState(true);

  const activeProfile = profiles.find(p => p.id === activeProfileId);

  // --- Logic: ACE Mode Determination ---
  // Personal (and Free) -> Standard Mode
  // Pro, Business, Team, Admin, Enterprise -> ACE Mode
  const isAceMode = ['PRO', 'TEAM', 'BUSINESS', 'ENTERPRISE', 'ADMIN'].includes(subscription.tier);

  // --- Logic: Check Analysis Status ---
  const isProfileAnalyzed = !!activeProfile?.analyzedAt;

  const isProfileOutdated = useMemo(() => {
    if (!activeProfile || !activeProfile.analyzedAt) return false;
    
    // Check STYLE sources for this profile
    const profileStyleSources = sources.filter(s => 
      s.category === 'STYLE' && 
      s.metadata?.profileId === activeProfile.id
    );

    if (profileStyleSources.length === 0) return false;

    // Find the latest addition date
    const lastSourceTime = Math.max(...profileStyleSources.map(s => s.dateAdded));
    
    // If a source was added AFTER the last analysis (with 10s buffer)
    return lastSourceTime > (activeProfile.analyzedAt + 10000);
  }, [activeProfile, sources]);

  // Handle Image Upload for Editor
  const handleImageUpload = useCallback(async (file: File) => {
    setIsUploading(true);
    try {
      const url = await uploadBlogImage(file);
      return url;
    } catch (error) {
      alert("이미지 업로드에 실패했습니다.");
      return null;
    } finally {
      setIsUploading(false);
    }
  }, []);

  // Tiptap Editor Configuration
  const editor = useEditor({
    extensions: [
      StarterKit,
      ImageExtension.configure({
        inline: true,
        allowBase64: true,
      }),
      LinkExtension.configure({
        openOnClick: false,
      }),
      Placeholder.configure({
        placeholder: "내용을 입력하세요... ('/'를 입력하여 메뉴 열기)",
      }),
      createSlashCommandExtension('hidden-slash-image-input-lf'),
    ],
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none',
      },
      handleDrop: (view, event, slice, moved) => {
        if (moved) {
          return false; // Allow internal drag and drop
        }
        if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
          const file = event.dataTransfer.files[0];
          if (file.type.startsWith('image/')) {
            event.preventDefault();
            handleImageUpload(file).then(url => {
              if (url) {
                const alt = window.prompt("이미지의 대체 텍스트(Alt Text)를 입력하세요:", "") || "";
                const { schema } = view.state;
                const node = schema.nodes.image.create({ src: url, alt });
                const transaction = view.state.tr.replaceSelectionWith(node);
                view.dispatch(transaction);
              }
            });
            return true;
          }
        }
        return false;
      },
    },
  });

  // Populate Editor when step changes to REVIEW
  useEffect(() => {
    if (state.step === 'REVIEW' && editor) {
      // Construct content with structural HTML
      let contentHtml = '';
      
      if (state.thumbnailUrl) {
        contentHtml += `<img src="${state.thumbnailUrl}" alt="${state.topic}" /><br/>`;
      }
      
      contentHtml += `<h1>${state.finalTitle || 'Untitled Post'}</h1>`;
      
      if (state.summary) {
        contentHtml += `<blockquote><strong>📝 핵심 요약</strong><br/>${markdownToHtml(state.summary)}</blockquote>`;
      }
      
      if (state.finalIntro) {
        contentHtml += `${markdownToHtml(state.finalIntro)}<hr/>`;
      }
      
      state.outline.forEach(item => {
        contentHtml += `<h2>${item.title}</h2>`;
        // Clean up duplicate headers if they sneak in
        let sectionBody = state.generatedSections[item.id] || '';
        const titleRegex = new RegExp(`^#+\\s*${item.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
        // Remove strictly matching headers at start
        sectionBody = sectionBody.replace(titleRegex, '').trim();
        
        contentHtml += markdownToHtml(sectionBody);
        contentHtml += `<br/>`;
      });
      
      contentHtml += `<hr/><h3>결론</h3>${markdownToHtml(state.finalOutro || '')}`;

      editor.commands.setContent(contentHtml);
    }
  }, [state.step, editor, state.finalTitle, state.thumbnailUrl, state.summary, state.finalIntro, state.generatedSections, state.outline, state.finalOutro, state.topic]);

  // Helper to trigger hidden file input from slash command
  const onSlashImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && editor) {
      handleImageUpload(file).then(url => {
        if (url) {
          const alt = window.prompt("이미지의 대체 텍스트(Alt Text)를 입력하세요:", "") || "";
          (editor.chain().focus() as any).setImage({ src: url, alt }).run();
        }
      });
    }
    // Reset input
    e.target.value = '';
  };

  const setLink = useCallback(() => {
    const previousUrl = editor?.getAttributes('link').href;
    const url = window.prompt('URL', previousUrl);
    if (url === null) return;
    if (url === '') {
      (editor?.chain().focus().extendMarkRange('link') as any).unsetLink().run();
      return;
    }
    (editor?.chain().focus().extendMarkRange('link') as any).setLink({ href: url }).run();
  }, [editor]);


  // STEP 1: Generate Outline
  const handleGenerateOutline = async () => {
    if (!state.topic.trim() || !activeProfile) return;
    setIsProcessing(true);
    try {
      const outline = await generateBlogOutline(state.topic, activeProfile, experienceInput.trim() || undefined);
      setState(prev => ({ ...prev, step: 'OUTLINE', outline }));
    } catch (e) {
      alert("목차 생성에 실패했습니다. 다시 시도해주세요.");
      console.error(e);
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
    // FIX: Use crypto.randomUUID()
    const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
    setState(prev => ({
      ...prev,
      outline: [...prev.outline, { id: newId, title: "새로운 챕터", description: "내용을 입력하세요..." }]
    }));
  };

  // STEP 2: Generate Content (Loop)
  const handleStartGeneration = async () => {
    setState(prev => ({ ...prev, step: 'GENERATING', progress: 0 }));
    let completedText = "";
    const generatedSections: Record<string, string> = {};

    // --- LAZY LOAD: Fetch Full Content for Knowledge Sources ---
    setCurrentProcessingSection("지식 베이스 불러오는 중...");
    
    // Identify relevant sources (e.g. matching active profile or all knowledge sources)
    const relevantSources = sources.filter(s => 
       s.category === 'KNOWLEDGE' && 
       s.metadata?.profileId === activeProfileId
    );
    
    const sourceIds = relevantSources.map(s => s.id);
    let fullSources: SourceMaterial[] = [];
    
    if (sourceIds.length > 0) {
       try {
          fullSources = await fetchSourceContents(sourceIds);
       } catch (err) {
          console.error("Failed to load source contents", err);
          // Proceed without sources if fail
       }
    }
    // -------------------------------------------------------------

    for (let i = 0; i < state.outline.length; i++) {
      const item = state.outline[i];
      setCurrentProcessingSection(item.title);
      
      try {
        const sectionContent = await generateBlogSection(
          state.topic,
          item,
          activeProfile!,
          completedText.slice(-2000), // Context: last 2000 chars
          fullSources, // Use the fetched FULL sources with content
          i === 0, // isFirstSection flag
          experienceInput.trim() || undefined,
          isAceMode // PASS AUTOMATICALLY DETERMINED MODE
        );
        generatedSections[item.id] = sectionContent;
        completedText += `\n\n## ${item.title}\n\n${sectionContent}`;
        
        setState(prev => ({ 
          ...prev, 
          generatedSections,
          progress: ((i + 1) / state.outline.length) * 80 
        }));
      } catch (e) {
        console.error(`Error generating section ${item.title}`, e);
        // Continue to next section even if one fails
      }
    }

    // Finalize: Intro/Outro/Title
    setCurrentProcessingSection("마무리 중 (서론, 결론, 제목)...");
    try {
      const meta = await generateBlogMetadata(completedText, activeProfile!);
      setState(prev => ({
        ...prev,
        finalTitle: meta.title,
        finalIntro: meta.intro,
        finalOutro: meta.outro,
        summary: meta.summary,
        progress: 90
      }));

      // Generate Thumbnail
      setCurrentProcessingSection("썸네일 생성 중...");
      let thumb = await generateBlogThumbnail(state.topic, meta.summary);
      
      // Auto-upload if thumbnail is base64 (which it usually is from Gemini)
      if (thumb && thumb.startsWith('data:')) {
         setCurrentProcessingSection("썸네일 클라우드 저장 중...");
         try {
            thumb = await uploadBase64Image(thumb);
         } catch (err) {
            console.error("Thumbnail upload failed, keeping base64", err);
         }
      }
      
      setState(prev => ({
        ...prev,
        thumbnailUrl: thumb || undefined,
        step: 'REVIEW',
        progress: 100
      }));
    } catch (e) {
      console.error("Metadata generation failed", e);
      setState(prev => ({ ...prev, step: 'REVIEW', progress: 100 }));
    } finally {
      setIsProcessing(false);
      setCurrentProcessingSection(null);
    }
  };

  // STEP 3: Save & Trigger Modal
  const handleSaveAndEdit = async () => {
    if (!user || !editor) return;

    const finalContent = editor.getHTML();

    // FIX: Use crypto.randomUUID()
    const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();

    const historyItem: GeneratedContent = {
      id: newId,
      originalTopic: state.topic,
      contentType: ContentType.BLOG,
      content: finalContent, // Saving HTML
      createdAt: Date.now(),
      profileId: activeProfileId || undefined // Associate profile
    };
    
    await addHistoryToDB(user.id, historyItem);
    
    // *** TRIGGER WEBHOOK ***
    triggerContentWebhook(user.id, historyItem);

    incrementUsage();
    
    // Notify Parent (App.tsx)
    if (onContentCreated) {
      onContentCreated(historyItem);
    }
    
    setSavedContentId(newId);
    setShowSaveModal(true); // Show Modal
  };

  // OSMU Navigation (UPDATED: Navigate to /app/osmu)
  const handleOsmu = (targetType: ContentType) => {
    if (!editor) return;
    const contentText = editor.getText();
    
    // Pass content to OSMU Studio
    navigate('/app/osmu', { state: { sourceContent: contentText, targetType: targetType } });
  };

  const handleNavigateToHistory = () => {
    navigate('/app/history');
  };

  if (!activeProfile) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center bg-white rounded-xl shadow-sm border border-slate-200">
        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4 text-slate-400">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </div>
        <h3 className="text-xl font-bold text-brand-black mb-2">페르소나가 필요합니다</h3>
        <p className="text-slate-500 mb-6">Long-Form Writer를 사용하려면 먼저 스타일 분석이 완료된 프로필을 선택해주세요.</p>
        <button onClick={() => navigate('/app/style')} className="px-6 py-2 bg-brand-black text-white rounded-full font-bold">스타일 설정하기</button>
      </div>
    );
  }

  // --- BLOCKING UI: Analysis Required ---
  if (!isProfileAnalyzed) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center bg-slate-50/50 rounded-xl">
        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg border border-slate-200 mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-brand-sage"><path d="M20.2 7.8l-7.7 7.7a3.4 3.4 0 01-4.9-4.9l7.7-7.7a5.4 5.4 0 017.7 7.7l-7.7 7.7a7.4 7.4 0 01-10.5-10.5L12 3"/></svg>
        </div>
        <h2 className="text-2xl font-extrabold text-brand-black mb-3">스타일 DNA 분석이 필요합니다</h2>
        <p className="text-slate-500 max-w-md mb-8 leading-relaxed">
          AI가 긴 글을 작성하려면 당신의 문체와 패턴을 학습해야 합니다.<br/>
          지식 베이스에 데이터를 추가하고 분석을 실행해주세요.
        </p>
        <Link to="/app/style" className="px-8 py-4 bg-brand-black text-white font-bold rounded-full hover:bg-slate-800 transition-all shadow-xl hover:-translate-y-1 flex items-center gap-2">
          <span>DNA 분석하러 가기</span>
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden relative">
      
      {/* Inject Styles */}
      <style>{editorStyles}</style>

      {/* Hidden Input for Image Upload */}
      <input 
        type="file" 
        id="hidden-slash-image-input-lf" 
        className="hidden" 
        accept="image/*"
        onChange={onSlashImageUpload}
      />

      {/* Outdated Warning Banner */}
      {isProfileOutdated && showOutdatedWarning && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-orange-50 border border-orange-200 rounded-full px-4 py-2 flex items-center gap-3 shadow-sm animate-[slideIn_0.3s_ease-out]">
             <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></div>
             <span className="text-xs font-bold text-orange-800">새로운 학습 데이터가 감지되었습니다.</span>
             <Link to="/app/style" className="text-xs font-bold text-orange-600 hover:text-orange-900 underline">재분석 하기</Link>
             <button onClick={() => setShowOutdatedWarning(false)} className="text-orange-400 hover:text-orange-600 ml-1">✕</button>
          </div>
      )}

      {/* Header / Stepper */}
      <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-brand-black flex items-center gap-2">
            <span className="text-2xl">✍️</span> 긴 글 작가 (Long-Form)
          </h2>
          <p className="text-xs text-slate-500 mt-1">AI와 함께 호흡하며 완성하는 심층 블로그 작성기</p>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
          <span className={state.step === 'TOPIC' ? 'text-brand-sage' : ''}>1. 기획</span>
          <span>→</span>
          <span className={state.step === 'OUTLINE' ? 'text-brand-sage' : ''}>2. 목차</span>
          <span>→</span>
          <span className={state.step === 'GENERATING' ? 'text-brand-sage' : ''}>3. 집필</span>
          <span>→</span>
          <span className={state.step === 'REVIEW' ? 'text-brand-sage' : ''}>4. 편집 및 완성</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-white">
        
        {/* STEP 1: TOPIC */}
        {state.step === 'TOPIC' && (
          <div className="max-w-2xl mx-auto mt-10 space-y-6">
            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold text-brand-black mb-2">어떤 글을 쓰고 싶으신가요?</h3>
              <p className="text-slate-500">주제를 입력하면 AI가 최적의 목차를 제안합니다.</p>
            </div>
            
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">주제 (Topic)</label>
              <input 
                type="text" 
                value={state.topic} 
                onChange={(e) => setState(prev => ({ ...prev, topic: e.target.value }))}
                placeholder="예: 퍼스널 브랜딩을 위한 글쓰기 전략 5가지"
                className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-sage focus:border-transparent outline-none text-lg"
              />
            </div>

            {/* Experience Injection (Story Anchor) Accordion */}
            <div className={`w-full transition-all duration-300 ease-in-out overflow-hidden ${state.topic.trim().length > 0 || showExperienceInput ? 'max-h-40 opacity-100' : 'max-h-0 opacity-0'}`}>
               <div className="flex flex-col items-center">
                  {!showExperienceInput ? (
                     <button 
                        onClick={() => setShowExperienceInput(true)}
                        className="text-xs font-bold text-slate-400 hover:text-brand-sage transition-colors flex items-center gap-1 border border-slate-200 px-4 py-2 rounded-full bg-white/50 backdrop-blur-sm"
                     >
                        <span>✨</span> 내 경험/에피소드 섞기 (Story Anchor)
                     </button>
                  ) : (
                     <div className="w-full animate-[fadeIn_0.3s_ease-out]">
                        <div className="relative">
                           <input
                              type="text"
                              value={experienceInput}
                              onChange={(e) => setExperienceInput(e.target.value)}
                              placeholder="예: 어제 미팅에서 팀장님이 했던 말, 아침 출근길 겪은 일..."
                              className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:ring-1 focus:ring-brand-sage focus:border-brand-sage outline-none placeholder:text-slate-400 shadow-sm"
                              autoFocus
                           />
                           <button 
                              onClick={() => { setShowExperienceInput(false); setExperienceInput(''); }}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 p-1"
                           >
                              ✕
                           </button>
                        </div>
                        <p className="text-[10px] text-brand-sage text-center mt-2 font-bold opacity-80">
                           ✨ AI가 지루한 서론을 생략하고 이 이야기로 글을 시작합니다.
                        </p>
                     </div>
                  )}
               </div>
            </div>

            <div className="bg-brand-sage/5 p-4 rounded-xl border border-brand-sage/20 flex items-center gap-3">
               <div className="w-10 h-10 rounded-full bg-brand-sage text-white flex items-center justify-center font-bold text-sm">DNA</div>
               <div>
                  <div className="text-xs font-bold text-brand-sage uppercase">Writing As</div>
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
                   <span className="animate-spin w-5 h-5 border-2 border-white/30 border-t-white rounded-full"></span>
                   목차 제안받는 중...
                 </>
               ) : '목차 제안받기 →'}
            </button>
          </div>
        )}

        {/* STEP 2: OUTLINE */}
        {state.step === 'OUTLINE' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex justify-between items-end mb-4">
               <div>
                  <h3 className="text-xl font-bold text-brand-black">목차 구성 (Outline)</h3>
                  <p className="text-sm text-slate-500">AI가 제안한 목차입니다. 내용을 수정하거나 순서를 변경하세요.</p>
               </div>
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
                      placeholder="챕터 제목"
                    />
                    <textarea 
                      value={item.description}
                      onChange={(e) => updateOutlineItem(index, 'description', e.target.value)}
                      className="w-full bg-transparent text-sm text-slate-600 outline-none resize-none h-12 placeholder:text-slate-300"
                      placeholder="이 챕터에서 다룰 핵심 내용..."
                    />
                  </div>
                  <button onClick={() => removeOutlineItem(index)} className="text-slate-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-4 pt-6">
              <button 
                onClick={() => setState(prev => ({ ...prev, step: 'TOPIC' }))}
                className="flex-1 py-3 border border-slate-300 text-slate-600 font-bold rounded-xl hover:bg-slate-50"
              >
                뒤로
              </button>
              <button 
                onClick={handleStartGeneration}
                className="flex-[2] py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 shadow-lg"
              >
                글쓰기 시작하기
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: GENERATING */}
        {state.step === 'GENERATING' && (
          <div className="max-w-2xl mx-auto mt-20 text-center space-y-8">
             <div className="relative w-24 h-24 mx-auto">
                <svg className="animate-spin w-full h-full text-brand-sage/20" viewBox="0 0 24 24">
                   <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                   <path className="opacity-75 text-brand-sage" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <div className="absolute inset-0 flex items-center justify-center font-bold text-brand-sage text-sm">
                   {Math.round(state.progress)}%
                </div>
             </div>
             
             <div>
                <h3 className="text-2xl font-bold text-brand-black mb-2">글을 작성하고 있습니다...</h3>
                <p className="text-slate-500 animate-pulse">{currentProcessingSection || "준비 중..."}</p>
                {/* Engine Indicator */}
                <div className="text-xs font-bold mt-2 flex items-center justify-center gap-2">
                   <span className={`w-2 h-2 rounded-full ${isAceMode ? 'bg-purple-500' : 'bg-blue-500'}`}></span>
                   <span className={`${isAceMode ? 'text-purple-600' : 'text-blue-600'}`}>
                      Running Engine: {isAceMode ? 'ACE Mode (Gemini 3.0 Pro)' : 'Standard Mode (Gemini 2.5 Flash)'}
                   </span>
                </div>
             </div>

             <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden max-w-sm mx-auto">
                <div className="h-full bg-brand-sage transition-all duration-500" style={{ width: `${state.progress}%` }}></div>
             </div>
             
             <div className="text-xs text-slate-400 bg-slate-50 p-4 rounded-lg inline-block text-left">
                <p>✓ 목차 분석 완료</p>
                <p>✓ 페르소나 스타일 로딩</p>
                <p>👉 섹션별 본문 생성 중 (순차 진행)</p>
                <p className="opacity-50">☐ 서론 및 결론 작성</p>
                <p className="opacity-50">☐ 썸네일 생성 및 업로드</p>
             </div>
          </div>
        )}

        {/* STEP 4: REVIEW & EDIT (With Tiptap) */}
        {state.step === 'REVIEW' && editor && (
           <div className="max-w-6xl mx-auto flex gap-8 h-full">
              {/* Tiptap Editor */}
              <div className="flex-1 bg-white border border-slate-200 rounded-xl shadow-lg p-8 overflow-y-auto custom-scrollbar relative min-h-[500px]">
                 
                 {/* Bubble Menu: Expanded Notion Style */}
                 <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex items-center gap-1 bg-white border border-slate-200 shadow-xl rounded-lg p-1">
                    
                    {/* 1. Block Type Switchers */}
                    <button
                      onClick={() => (editor.chain().focus() as any).setParagraph().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-medium text-xs min-w-[32px] ${editor.isActive('paragraph') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                      title="Text"
                    >
                      Text
                    </button>
                    <button
                      onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 2 }).run()}
                      className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 2 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                      title="Heading 2"
                    >
                      H2
                    </button>
                    <button
                      onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 3 }).run()}
                      className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 3 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                      title="Heading 3"
                    >
                      H3
                    </button>

                    <div className="w-px h-4 bg-slate-200 mx-1" />

                    {/* 2. Formatting Tools */}
                    <button
                      onClick={() => (editor.chain().focus() as any).toggleBold().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('bold') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                      title="Bold"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>
                    </button>
                    <button
                      onClick={() => (editor.chain().focus() as any).toggleItalic().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('italic') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                      title="Italic"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>
                    </button>
                    <button
                      onClick={() => (editor.chain().focus() as any).toggleStrike().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('strike') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                      title="Strike"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M16 6c-.9-1.3-2.3-2-3.8-2-2.3 0-4.3 1.8-4.3 4s1.8 3.8 4 3.8"/><path d="M8 18c.9 1.3 2.3 2 3.8 2 2.3 0 4.3-1.8 4.3-4s-1.8-3.8-4-3.8"/></svg>
                    </button>
                    <button
                      onClick={() => (editor.chain().focus() as any).toggleCode().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('code') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                      title="Code"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                    </button>

                    <div className="w-px h-4 bg-slate-200 mx-1" />

                    {/* 3. Special */}
                    <button
                      onClick={setLink}
                      className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('link') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                      title="Link"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                    </button>
                    <button
                      onClick={() => (editor.chain().focus() as any).toggleBlockquote().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('blockquote') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                      title="Quote"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/></svg>
                    </button>

                 </BubbleMenu>

                 {/* Floating Menu */}
                 <FloatingMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex gap-1 bg-white border border-slate-200 shadow-lg rounded-lg p-1">
                    <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 2 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}>H2</button>
                    <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 3 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}>H3</button>
                    <button onClick={() => (editor.chain().focus() as any).toggleBulletList().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600`}>• List</button>
                 </FloatingMenu>

                 <EditorContent editor={editor} />
              </div>

              {/* Sidebar Actions */}
              <div className="w-64 flex-shrink-0 space-y-4">
                 <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 sticky top-4">
                    <h4 className="font-bold text-brand-black mb-2">작성 완료!</h4>
                    <p className="text-xs text-slate-500 mb-4">
                       내용을 자유롭게 수정하고 저장하세요.<br/>
                       '/'를 눌러 다양한 기능을 사용할 수 있습니다.
                    </p>
                    <button 
                       onClick={handleSaveAndEdit}
                       className="w-full py-3 bg-brand-black text-white font-bold rounded-lg hover:bg-slate-800 shadow-lg mb-2"
                    >
                       저장하기
                    </button>
                    <button 
                       onClick={() => setState({ step: 'TOPIC', topic: '', outline: [], generatedSections: {}, progress: 0 })}
                       className="w-full py-2 bg-white border border-slate-300 text-slate-600 font-bold rounded-lg hover:bg-slate-50"
                    >
                       새로 만들기
                    </button>
                 </div>
              </div>
           </div>
        )}
      </div>

      {/* Save Success & OSMU Modal */}
      {showSaveModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4">
           {/* Backdrop with click handler */}
           <div 
             className="absolute inset-0 bg-brand-black/20 backdrop-blur-sm animate-[fadeIn_0.3s_ease-out]"
             onClick={() => setShowSaveModal(false)}
           ></div>
           
           {/* Modal Content */}
           <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 p-8 max-w-lg w-full text-center z-10 animate-[scaleIn_0.2s_ease-out]">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6 text-2xl animate-[bounce_0.5s]">
                 🎉
              </div>
              <h3 className="text-2xl font-extrabold text-brand-black mb-2">저장 완료!</h3>
              <p className="text-slate-500 mb-8">
                 히스토리에 안전하게 저장되었습니다.<br/>
                 이 글을 다른 채널용으로 바로 변환하시겠습니까? (OSMU)
              </p>
              
              <div className="grid grid-cols-2 gap-4 mb-6">
                 {OSMU_OPTIONS.map((opt) => (
                    <button 
                       key={opt.id}
                       onClick={() => handleOsmu(opt.id)}
                       className="flex items-center justify-center gap-2 p-3 rounded-xl border border-slate-200 hover:border-brand-sage hover:bg-brand-sage/5 hover:text-brand-black text-slate-600 transition-all font-bold text-sm"
                    >
                       {opt.icon}
                       {opt.label}
                    </button>
                 ))}
              </div>

              <div className="flex gap-3">
                 <button 
                    onClick={handleNavigateToHistory}
                    className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors"
                 >
                    히스토리로 이동
                 </button>
                 <button 
                    onClick={() => { setShowSaveModal(false); setState({ step: 'TOPIC', topic: '', outline: [], generatedSections: {}, progress: 0 }); }}
                    className="flex-1 py-3 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-colors"
                 >
                    새 글 쓰기
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};