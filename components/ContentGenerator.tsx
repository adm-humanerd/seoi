
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent, SourceMaterial, OutlineItem, LongFormState } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { uploadBlogImage } from '../services/blogService.ts';
import { editorStyles, markdownToHtml, getCleanTextFromHtml } from '../utils/editorUtils.ts';
import { createSlashCommandExtension } from './editor/SlashCommand.tsx';
import { addHistoryToDB, updateHistoryInDB, triggerContentWebhook, fetchSourceContents } from '../services/databaseService.ts';
import { 
  generateBlogOutline, 
  generateBlogSection, 
  generateBlogMetadata, 
  generateBlogThumbnail 
} from '../services/geminiService.ts';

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

interface ContentGeneratorProps {
  profile: DigitalTwinProfile | null;
  profiles?: DigitalTwinProfile[];
  sources?: SourceMaterial[];
  onGenerate: (topic: string, type: ContentType, specificSourceIds?: string[], experienceContext?: string, isAceMode?: boolean, onProgress?: (step: string) => void) => Promise<boolean>;
  isGenerating: boolean;
  history: GeneratedContent[];
  onUpdateContent: (content: GeneratedContent) => void;
  onDeleteContent: (id: string) => void;
  viewMode?: 'widget' | 'full'; 
  initialTopic?: string; 
  onLearnStyle: (content: string, topic: string, profileId: string) => Promise<boolean>;
  isMobile?: boolean;
  showGuidance?: boolean; 
}

const ICONS = {
  BLOG: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>,
  INSTA: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>,
  LINKEDIN: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>,
  X: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/></svg>,
  THREADS: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21a9 9 0 1 0 -9 -9c0 1.488 .36 2.891 1 4.127l-1 4.873l4.873 -1c1.236 .64 2.64 1 4.127 1z"/><path d="M9.5 9a3 3 0 1 1 5 0c0 1.25 -.5 2.5 -2.5 2.5s-2.5 -1.25 -2.5 -2.5a4 4 0 1 1 5 3.5c0 2 1 3 4 3"/></svg>,
  YOUTUBE: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>,
  SHORT: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M12 18h.01"/></svg>,
  PODCAST: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="8" y1="22" x2="16" y2="22"/></svg>,
  MAIL: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>,
  MEMO: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
};

const CONTENT_TYPES = [
  { id: ContentType.BLOG, label: '블로그', icon: ICONS.BLOG },
  { id: ContentType.MEMO, label: '메모/요약', icon: ICONS.MEMO },
  { id: ContentType.INSTAGRAM, label: '인스타그램', icon: ICONS.INSTA },
  { id: ContentType.LINKEDIN, label: '링크드인', icon: ICONS.LINKEDIN },
  { id: ContentType.X_TWITTER, label: 'X (트위터)', icon: ICONS.X },
  { id: ContentType.THREADS, label: 'Threads', icon: ICONS.THREADS },
  { id: ContentType.YOUTUBE_SCRIPT, label: '유튜브', icon: ICONS.YOUTUBE },
  { id: ContentType.SHORT_FORM_SCRIPT, label: '숏폼 대본', icon: ICONS.SHORT },
  { id: ContentType.PODCAST_SCRIPT, label: '팟캐스트', icon: ICONS.PODCAST },
  { id: ContentType.EMAIL, label: '메일', icon: ICONS.MAIL },
];

const calculateSimilarity = (text1: string, text2: string) => {
  const set1 = new Set(text1.toLowerCase().split(/\s+/));
  const set2 = new Set(text2.toLowerCase().split(/\s+/));
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  if (union.size === 0) return 1;
  return intersection.size / union.size;
};

export const ContentGenerator: React.FC<ContentGeneratorProps> = ({ 
  profile, 
  onGenerate, 
  isGenerating: parentIsGenerating, 
  history, 
  onUpdateContent,
  initialTopic = '',
  onLearnStyle,
  sources = [],
  isMobile = false,
  showGuidance = false
}) => {
  const { user } = useAuth();
  const { subscription, incrementUsage } = useSubscription();
  const { notify } = useNotification();
  const { confirm } = useConfirm();
  const navigate = useNavigate();
  
  // Core States
  const [topic, setTopic] = useState(initialTopic);
  const [selectedType, setSelectedType] = useState<ContentType>(ContentType.BLOG);
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
  const [showSourceAccordion, setShowSourceAccordion] = useState(false);
  const [isAceMode, setIsAceMode] = useState(false); 
  
  // Experience Injection State
  const [experienceInput, setExperienceInput] = useState('');
  const [showExperienceInput, setShowExperienceInput] = useState(false);

  // UI Flow: 'ZEN' (Input) -> 'UNFOLDING' (Transition) -> 'EDITOR' (Result)
  const [viewState, setViewState] = useState<'ZEN' | 'UNFOLDING' | 'EDITOR'>('ZEN');
  const [loadingStep, setLoadingStep] = useState<string>('');
  
  // --- LONG FORM STATE (Integrated) ---
  const [longFormState, setLongFormState] = useState<LongFormState>({
    step: 'TOPIC', // Use this to switch between 'OUTLINE' review and 'GENERATING'
    topic: '',
    outline: [],
    generatedSections: {},
    progress: 0,
    finalContent: ''
  });
  
  // Internal Generation State (for Long Form override)
  const [isInternalGenerating, setIsInternalGenerating] = useState(false);
  const isGenerating = parentIsGenerating || isInternalGenerating;

  // Editor State
  const [activeContentId, setActiveContentId] = useState<string | null>(null);
  const [characterCount, setCharacterCount] = useState(0); 
  
  // Active Learning State
  const [initialGeneration, setInitialGeneration] = useState<string>(''); 
  const [showLearningProposal, setShowLearningProposal] = useState(false);
  const [isLearning, setIsLearning] = useState(false);
  const [learnSuccess, setLearnSuccess] = useState(false); 
  const [isUploading, setIsUploading] = useState(false);
  
  // UI Interaction States
  const [isFocused, setIsFocused] = useState(false);
  const [showTypeSelector, setShowTypeSelector] = useState(false); 
  const [showRepurposeMenu, setShowRepurposeMenu] = useState(false); 
  const [showCopied, setShowCopied] = useState(false);
  const [showOutdatedWarning, setShowOutdatedWarning] = useState(true);
  
  // Refs
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // --- Logic: Check Analysis Status ---
  const isProfileAnalyzed = !!profile?.analyzedAt;

  const isProfileOutdated = useMemo(() => {
    if (!profile || !profile.analyzedAt) return false;
    
    // Check STYLE sources for this profile
    const profileStyleSources = sources.filter(s => 
      s.category === 'STYLE' && 
      s.metadata?.profileId === profile.id
    );

    if (profileStyleSources.length === 0) return false;

    // Find the latest addition date
    const lastSourceTime = Math.max(...profileStyleSources.map(s => s.dateAdded));
    
    // If a source was added AFTER the last analysis (with 10s buffer)
    return lastSourceTime > (profile.analyzedAt + 10000);
  }, [profile, sources]);

  const availableSources = useMemo(() => {
    return sources.filter(s => 
      s.category === 'KNOWLEDGE' && 
      (!profile?.id || s.metadata?.profileId === profile.id)
    );
  }, [sources, profile]);

  const toggleSourceSelection = (id: string) => {
    setSelectedSourceIds(prev => 
      prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id]
    );
  };

  const handleImageUpload = useCallback(async (file: File) => {
    setIsUploading(true);
    try {
      const url = await uploadBlogImage(file);
      return url;
    } catch (error) {
      notify('error', "이미지 업로드에 실패했습니다.");
      return null;
    } finally {
      setIsUploading(false);
    }
  }, [notify]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3, 4],
        },
      }),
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
      createSlashCommandExtension('hidden-slash-image-input-cg'),
    ],
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none',
      },
      handleDrop: (view, event, slice, moved) => {
        if (moved) {
          return false; 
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
    onUpdate: ({ editor }) => {
      setCharacterCount(editor.getText().length);
    },
  });

  useEffect(() => {
    if (editor) {
      editor.setEditable(!isGenerating);
    }
  }, [isGenerating, editor]);

  useEffect(() => {
    if (initialTopic) {
      setTopic(initialTopic);
      setViewState('ZEN');
      setIsFocused(true);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto';
          textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
          textareaRef.current.focus();
        }
      }, 50);
    }
  }, [initialTopic]);

  useEffect(() => {
    if (history.length > 0) {
      const latest = history[0];
      if (isGenerating && viewState === 'EDITOR' && editor) {
        const html = markdownToHtml(latest.content);
        if (editor.getHTML() !== html) {
           editor.commands.setContent(html);
        }
        setActiveContentId(latest.id);
        setInitialGeneration(latest.content); 
      } else if (viewState === 'EDITOR' && editor && !activeContentId && latest.id !== activeContentId) {
         const html = markdownToHtml(latest.content); 
         const isHtml = /<\/?[a-z][\s\S]*>/i.test(latest.content);
         editor.commands.setContent(isHtml ? latest.content : html);
         setActiveContentId(latest.id);
         setInitialGeneration(latest.content);
         
         setCharacterCount(editor.getText().length);
      }
    }
  }, [history, isGenerating, viewState, editor, activeContentId]);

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
    e.target.value = '';
  };

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('URL', previousUrl);
    if (url === null) return;
    if (url === '') {
      (editor.chain().focus().extendMarkRange('link') as any).unsetLink().run();
      return;
    }
    (editor.chain().focus().extendMarkRange('link') as any).setLink({ href: url }).run();
  }, [editor]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [topic]);

  const handleSaveContent = async () => {
    if (!user || !editor) return;
    
    const currentHtml = editor.getHTML();
    
    if (activeContentId) {
       const existingItem = history.find(h => h.id === activeContentId);
       if (existingItem) {
          const updatedItem = { ...existingItem, content: currentHtml };
          onUpdateContent(updatedItem);
          await updateHistoryInDB(user.id, updatedItem);
          await triggerContentWebhook(user.id, updatedItem, 'post.updated');
          notify('success', '내용을 수정했어요.');
       }
    } else {
       const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
       const newItem: GeneratedContent = {
          id: newId,
          originalTopic: topic || "제목 없는 초안",
          contentType: selectedType,
          content: currentHtml,
          createdAt: Date.now(),
          profileId: profile?.id
       };
       
       await addHistoryToDB(user.id, newItem);
       await triggerContentWebhook(user.id, newItem, 'post.created');
       setActiveContentId(newId);
       notify('success', '새 글을 저장했어요.');
    }
  };

  // --- LONG FORM LOGIC ---

  const handleGenerateOutline = async () => {
    if (!topic.trim() || !profile) return;
    setIsInternalGenerating(true);
    setLoadingStep('목차를 구성하고 있습니다...');
    
    try {
      const outline = await generateBlogOutline(topic, profile, experienceInput.trim() || undefined);
      setLongFormState(prev => ({ 
        ...prev, 
        step: 'OUTLINE', 
        outline,
        topic: topic // sync
      }));
      // Note: We don't change viewState to 'UNFOLDING' yet, we show Outline Review UI inside ZEN area
    } catch (e) {
      notify('error', "목차 생성 실패. 다시 시도해주세요.");
    } finally {
      setIsInternalGenerating(false);
    }
  };

  const updateOutlineItem = (index: number, field: keyof OutlineItem, value: string) => {
    const newOutline = [...longFormState.outline];
    newOutline[index] = { ...newOutline[index], [field]: value };
    setLongFormState(prev => ({ ...prev, outline: newOutline }));
  };

  const removeOutlineItem = (index: number) => {
    const newOutline = longFormState.outline.filter((_, i) => i !== index);
    setLongFormState(prev => ({ ...prev, outline: newOutline }));
  };

  const addOutlineItem = () => {
    const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
    setLongFormState(prev => ({
      ...prev,
      outline: [...prev.outline, { id: newId, title: "새 챕터", description: "내용을 입력하세요..." }]
    }));
  };

  const executeLongFormGeneration = async () => {
    if (!profile) return;
    
    // Switch UI to Generating View
    setViewState('UNFOLDING');
    setLoadingStep('긴 글 작성을 시작합니다...');
    setLongFormState(prev => ({ ...prev, step: 'GENERATING', progress: 0 }));
    setIsInternalGenerating(true);
    
    // 1. Prepare Sources
    let fullSources: SourceMaterial[] = [];
    if (selectedSourceIds.length > 0) {
       fullSources = await fetchSourceContents(selectedSourceIds);
    } else {
       // Auto-fetch top knowledge sources
       const relevant = sources.filter(s => s.category === 'KNOWLEDGE' && s.metadata?.profileId === profile.id).slice(0, 5);
       if (relevant.length > 0) {
          fullSources = await fetchSourceContents(relevant.map(s => s.id));
       }
    }

    // 2. Loop Generation (Body Only)
    // Filter out items that look like "Intro" or "Outro" to prevent double generation
    const bodyOutline = longFormState.outline.filter(item => {
       const t = item.title.toLowerCase();
       // Simple heuristic to skip generic intro/outro items if they are at start/end
       // We rely on Metadata Generation for the Hook Intro and Impact Outro
       const isIntro = t.includes('intro') || t.includes('서론') || t.includes('들어가며') || t.includes('opening');
       const isOutro = t.includes('outro') || t.includes('결론') || t.includes('마치며') || t.includes('conclusion');
       return !isIntro && !isOutro;
    });

    let completedContent = "";
    const totalChapters = bodyOutline.length;

    try {
      for (let i = 0; i < totalChapters; i++) {
        const item = bodyOutline[i];
        
        const currentProgress = 10 + Math.round((i / totalChapters) * 80);
        setLoadingStep(`챕터 작성 중 (${i + 1}/${totalChapters}): ${item.title}`);
        setLongFormState(prev => ({ ...prev, progress: currentProgress }));

        const sectionText = await generateBlogSection(
            longFormState.topic,
            item,
            profile,
            completedContent.slice(-1000),
            fullSources,
            false, // Never treat as "First" (Intro) in this loop, we want body content
            experienceInput,
            true // Force ACE Mode logic inside geminiService for quality
        );

        completedContent += `\n\n## ${item.title}\n\n${sectionText}`;
      }

      // 3. Finalize & Assemble
      setLoadingStep("마무리 정리 중 (제목, 요약, 썸네일)...");
      setLongFormState(prev => ({ ...prev, progress: 95 }));
      
      const [meta, thumbnail] = await Promise.all([
          generateBlogMetadata(completedContent, profile),
          generateBlogThumbnail(longFormState.topic, "")
      ]);
      
      let finalHtml = "";
      if (thumbnail) finalHtml += `<img src="${thumbnail}" alt="${longFormState.topic}" class="rounded-xl shadow-lg mb-8 w-full object-cover max-h-[400px]" /><br/>`;
      finalHtml += `<h1>${meta.title || longFormState.topic}</h1>`;
      if (meta.summary) finalHtml += `<blockquote><strong>📝 요약 (Teaser)</strong><br/>${meta.summary}</blockquote>`;
      if (meta.intro) finalHtml += `<p>${meta.intro}</p><hr/>`;
      
      finalHtml += markdownToHtml(completedContent);
      
      // Add Recap Block (New Feature) - USING INLINE STYLE FOR SAFETY
      if (meta.recap && meta.recap.length > 0) {
         finalHtml += `<div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 24px; margin: 32px 0;">
            <h3 style="margin-top: 0; color: #334155; font-size: 1.125rem; font-weight: 700; display: flex; align-items: center; gap: 8px;">
                💡 핵심 요약 (Recap)
            </h3>
            <ul style="margin-bottom: 0; padding-left: 20px; color: #475569;">
               ${meta.recap.map(r => `<li>${r}</li>`).join('')}
            </ul>
         </div><hr/>`;
      }

      if (meta.outro) finalHtml += `<h3>🚀 결론 (Impact)</h3><p>${meta.outro}</p>`;

      // 4. Save & Display
      if (user) {
        const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
        const newItem: GeneratedContent = {
            id: newId,
            originalTopic: longFormState.topic,
            contentType: ContentType.BLOG,
            content: finalHtml,
            createdAt: Date.now(),
            profileId: profile.id
        };
        await addHistoryToDB(user.id, newItem);
        triggerContentWebhook(user.id, newItem);
        setActiveContentId(newId);
        onUpdateContent(newItem); // Notify parent/history list
        incrementUsage();
      }

      if (editor) {
         editor.commands.setContent(finalHtml);
         editor.commands.focus();
         setCharacterCount(editor.getText().length);
      }
      
      setViewState('EDITOR');
      setLongFormState(prev => ({ ...prev, step: 'COMPLETED', progress: 100 }));
      notify('success', '긴 글 작성이 완료되었습니다.');

    } catch (e) {
      console.error(e);
      notify('error', "작성 중 오류가 발생했습니다.");
      setViewState('ZEN'); // Revert
    } finally {
      setIsInternalGenerating(false);
    }
  };

  // --- SUBMIT HANDLER ---

  const handleSubmit = async () => {
    if (!topic.trim()) return;
    
    // 1. CHECK FOR LONG FORM MODE (Blog + ACE)
    if (selectedType === ContentType.BLOG && isAceMode) {
       // Trigger Outline Generation instead of direct generation
       await handleGenerateOutline();
       return;
    }

    // 2. STANDARD GENERATION
    setViewState('UNFOLDING');
    setLoadingStep(isAceMode ? '심층 교정 (ACE)' : '구조 설계 중...');
    setInitialGeneration('');
    setActiveContentId(null);
    setCharacterCount(0); 
    
    setTimeout(() => setLoadingStep(isAceMode ? '초안 작성 중...' : '톤앤매너 조율 중...'), 800);
    
    setTimeout(async () => {
        const success = await onGenerate(
          topic, 
          selectedType, 
          selectedSourceIds, 
          experienceInput.trim() ? experienceInput.trim() : undefined,
          isAceMode,
          (stepMsg) => setLoadingStep(stepMsg) 
        );
        
        // Only switch to EDITOR if generation was successful and onGenerate returned true.
        // If onGenerate failed, stay in UNFOLDING or go back to ZEN.
        // However, onGenerate updates history which triggers the useEffect to set content.
        
        if (success) {
           setViewState('EDITOR');
           if (editor) editor.commands.setContent(''); // Will be filled by effect
        } else {
           setViewState('ZEN');
        }
        setSelectedSourceIds([]);
    }, 1600); 
  };

  const handleStartNew = () => {
    setTopic('');
    setExperienceInput('');
    setShowExperienceInput(false);
    setViewState('ZEN');
    setActiveContentId(null);
    setInitialGeneration('');
    if (editor) editor.commands.setContent('');
    setCharacterCount(0);
    // Reset Long Form State
    setLongFormState({ step: 'TOPIC', topic: '', outline: [], generatedSections: {}, progress: 0, finalContent: '' });
  };

  const handleRepurpose = async (targetType: ContentType) => {
    if (!editor || editor.isEmpty) return;
    setShowRepurposeMenu(false);
    
    // Improved Text Extraction for OSMU transfer
    const html = editor.getHTML();
    const cleanText = getCleanTextFromHtml(html);
    
    navigate('/app/osmu', { state: { sourceContent: cleanText, targetType: targetType } });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      handleSubmit();
    }
  };

  const handleLearnStyle = async () => {
    if (!user) return;
    if (!profile) {
       notify('warning', "스타일을 학습할 페르소나가 선택되지 않았습니다.");
       return;
    }
    if (!editor || editor.isEmpty) {
       notify('warning', "학습할 내용이 비어있습니다. 내용을 작성한 후 다시 시도해주세요.");
       return;
    }
    
    // Learn from raw text is better for style analysis than HTML
    const textContent = editor.getText();

    const shouldLearn = await confirm({
      title: '스타일 학습',
      message: "이 글의 문체를 현재 페르소나의 '스타일 DNA'에 추가 학습시킬까요?",
      confirmLabel: '학습하기',
      variant: 'success'
    });

    if (shouldLearn) {
      setIsLearning(true);
      try {
        const success = await onLearnStyle(textContent, topic, profile.id || '');
        if (success) {
           setLearnSuccess(true);
           setTimeout(() => setLearnSuccess(false), 3000);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsLearning(false);
      }
    }
  };

  // Improved Copy for Editor
  const handleCopy = () => {
    if (!editor) return;
    const html = editor.getHTML();
    const cleanText = getCleanTextFromHtml(html);
    
    navigator.clipboard.writeText(cleanText).then(() => {
        setShowCopied(true);
        setTimeout(() => setShowCopied(false), 2000);
        notify('success', '형식을 유지하여 복사했습니다.');
    });

    if (initialGeneration && cleanText && profile) {
      const similarity = calculateSimilarity(initialGeneration, cleanText);
      const difference = 1 - similarity;
      if (difference > 0.2) {
        setShowLearningProposal(true);
      }
    }
  };

  const handleProposalResponse = async (accept: boolean) => {
    setShowLearningProposal(false);
    if (accept && user && profile && editor) {
      setIsLearning(true);
      try {
        const textContent = editor.getText();
        const success = await onLearnStyle(textContent, topic, profile.id || '');
        if (success) {
           setLearnSuccess(true);
           setTimeout(() => setLearnSuccess(false), 3000);
        }
      } catch (e) {
        // Error handled in parent
      } finally {
        setIsLearning(false);
      }
    }
  };

  const currentTypeInfo = CONTENT_TYPES.find(t => t.id === selectedType) || CONTENT_TYPES[0];

  const renderSkeleton = () => (
    <div className="animate-pulse space-y-6 p-2 h-full">
       <div className="flex gap-2">
          <div className="h-4 bg-slate-100 w-24 rounded"></div>
          <div className="h-4 bg-slate-100 w-16 rounded"></div>
       </div>
       <div className="h-10 bg-slate-200 w-3/4 rounded-lg mb-8"></div>
       <div className="h-64 bg-slate-100 w-full rounded-xl mb-8"></div>
       <div className="space-y-3">
          <div className="h-4 bg-slate-100 w-full rounded"></div>
          <div className="h-4 bg-slate-100 w-full rounded"></div>
          <div className="h-4 bg-slate-100 w-5/6 rounded"></div>
       </div>
       <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {longFormState.step === 'GENERATING' ? (
             <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/60 p-8 flex flex-col items-center max-w-md w-full animate-[slideUp_0.3s_ease-out] relative overflow-hidden pointer-events-auto">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-sage via-green-400 to-brand-sage animate-[shimmer_2s_infinite]"></div>
                
                {isAceMode && (
                   <div className="absolute top-4 right-4 flex items-center gap-1.5 px-2 py-1 bg-brand-sage/10 rounded text-[10px] font-bold text-brand-sage">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-sage animate-pulse"></span>
                      ACE Active
                   </div>
                )}

                <div className="relative w-20 h-20 mb-6 mt-2">
                   <div className="absolute inset-0 border-4 border-slate-100 rounded-full"></div>
                   <div className="absolute inset-0 border-4 border-brand-sage border-t-transparent rounded-full animate-spin"></div>
                   <div className="absolute inset-3 border-4 border-slate-100 border-b-brand-sage/30 rounded-full animate-[spin_3s_linear_infinite_reverse]"></div>
                   
                   <div className="absolute inset-0 flex items-center justify-center">
                      {isAceMode ? (
                         // ACE Mode: Steady, glowing, pulsing diamond/sparkle
                         <div className="text-brand-sage drop-shadow-[0_0_10px_rgba(151,160,124,0.5)] animate-[pulse_2s_infinite]">
                            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="currentColor" className="text-brand-sage"><path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" stroke="none" /></svg>
                         </div>
                      ) : (
                         // Standard Mode: Writing Pen (Subtle float instead of bounce)
                         <div className="text-3xl animate-[bounce_2s_infinite]">✍️</div>
                      )}
                   </div>
                </div>

                <h3 className="text-xl font-extrabold text-brand-black mb-2 tracking-tight">
                   {isAceMode ? '고품질 본문을 작성하고 있어요' : '긴 글을 작성하고 있어요'}
                </h3>
                
                <div className="w-full bg-slate-50 border border-slate-100 rounded-xl p-4 mb-6 text-center shadow-inner">
                   <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Current Task</p>
                   <p className="text-sm font-medium text-slate-700 animate-pulse break-keep leading-snug">
                      {loadingStep || "작성 준비 중..."}
                      <span className="inline-block w-1 h-3 bg-slate-700 ml-1 animate-pulse"></span>
                   </p>
                </div>
                
                <div className="w-full relative">
                   <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-1.5">
                      <span>진행률</span>
                      <span>{longFormState.progress}%</span>
                   </div>
                   <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden shadow-inner">
                      <div 
                         className="bg-gradient-to-r from-brand-sage to-emerald-500 h-full transition-all duration-500 ease-out relative"
                         style={{ width: `${longFormState.progress}%` }}
                      >
                         <div className="absolute inset-0 bg-white/30 animate-[shimmer_1s_infinite] skew-x-12"></div>
                      </div>
                   </div>
                </div>
             </div>
          ) : (
             <div className="bg-white/90 backdrop-blur-md px-6 py-4 rounded-2xl shadow-2xl border border-slate-100 flex flex-col items-center gap-3 animate-[slideUp_0.3s_ease-out]">
                {isAceMode ? (
                   <div className="flex items-center gap-3">
                      <div className="relative w-8 h-8">
                         <div className="absolute inset-0 border-2 border-brand-sage rounded-full animate-spin border-t-transparent"></div>
                         <div className="absolute inset-2 bg-brand-sage rounded-full animate-pulse"></div>
                      </div>
                      <div className="text-left">
                         <div className="text-xs font-bold text-brand-sage uppercase tracking-wider">
                            Deep Refine (ACE)
                         </div>
                         <span className="text-sm font-bold text-brand-black">{loadingStep || "생각 중..."}</span>
                      </div>
                   </div>
                ) : (
                   <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-brand-sage rounded-full animate-bounce"></div>
                      <span className="text-sm font-bold text-brand-black">{loadingStep || "생성 중..."}</span>
                   </div>
                )}
             </div>
          )}
       </div>
    </div>
  );

  // --- BLOCKING UI: Analysis Required ---
  if (!isProfileAnalyzed && profile) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center bg-slate-50/50">
        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg border border-slate-200 mb-6">
          <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-brand-sage"><path d="M20.2 7.8l-7.7 7.7a3.4 3.4 0 01-4.9-4.9l7.7-7.7a5.4 5.4 0 017.7 7.7l-7.7 7.7a7.4 7.4 0 01-10.5-10.5L12 3"/></svg>
        </div>
        <h2 className="text-2xl font-extrabold text-brand-black mb-3">스타일 DNA 분석이 필요해요</h2>
        <p className="text-slate-500 max-w-md mb-8 leading-relaxed">
          AI가 회원님의 문체와 패턴을 학습해야 해요.<br/>
          지식 베이스에 데이터를 추가하고 분석을 실행해주세요.
        </p>
        <Link to="/app/style" className="px-8 py-4 bg-brand-black text-white font-bold rounded-full hover:bg-slate-800 transition-all shadow-xl hover:-translate-y-1 flex items-center gap-2">
          <span>DNA 분석하러 가기</span>
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </Link>
      </div>
    );
  }

  // --- RENDER: UNFOLDING (GENERATING / TRANSITION) ---
  if (viewState === 'UNFOLDING') {
    return (
      <div className="h-full relative bg-white flex flex-col">
         {/* Optional: Minimal Header to keep context */}
         <div className="flex-shrink-0 border-b border-slate-100 flex justify-between items-center px-6 py-4 opacity-50 pointer-events-none">
            <div className="text-sm font-bold text-slate-400">SEO-i Writing Engine</div>
         </div>
         <div className="flex-1 relative">
            {renderSkeleton()}
         </div>
      </div>
    );
  }

  // --- RENDER: EDITOR MODE ---
  if (viewState === 'EDITOR') {
     return (
        <div className={`h-full flex flex-col relative bg-transparent overflow-hidden animate-[fadeIn_0.5s_ease-out] ${isMobile ? 'pb-12' : ''}`}>
           <style>{editorStyles}</style>
           <input type="file" id="hidden-slash-image-input-cg" className="hidden" accept="image/*" onChange={onSlashImageUpload} />

           <div className={`flex-shrink-0 bg-white/50 backdrop-blur-md border-b border-slate-100 flex justify-between items-start z-20 transition-all ${isMobile ? 'px-4 py-3 flex-col gap-2' : 'px-6 py-6 gap-6'}`}>
              <div className="flex-1 w-full">
                 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-2">
                    주제
                    {isGenerating && <span className="text-brand-sage animate-pulse">• 쓰는 중...</span>}
                 </div>
                 <div className="flex items-center gap-2">
                    <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} className={`w-full font-bold text-brand-black bg-transparent outline-none placeholder:text-slate-300 truncate ${isMobile ? 'text-lg' : 'text-xl md:text-2xl'}`} placeholder="주제를 입력해주세요" />
                 </div>
              </div>
              
              <div className={`flex items-center gap-2 w-full ${isMobile ? 'justify-between overflow-x-auto no-scrollbar pt-1' : ''}`}>
                 <button onClick={handleStartNew} disabled={isGenerating} className="p-2 rounded-xl text-slate-400 hover:text-brand-black hover:bg-slate-100 transition-all flex items-center gap-1 font-bold text-xs shrink-0" title="새로 만들기">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
                    {!isMobile && "새로 쓰기"}
                 </button>
                 <div className="h-4 w-px bg-slate-200 mx-1 shrink-0"></div>
                 <button onClick={handleLearnStyle} disabled={isGenerating || isLearning || !user} className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-all shrink-0 ${learnSuccess ? 'bg-green-100 text-green-700' : 'bg-white border border-slate-200 text-slate-500 hover:text-brand-sage hover:border-brand-sage'}`}>
                    {isLearning ? (<span className="w-3 h-3 rounded-full border-2 border-slate-300 border-t-brand-sage animate-spin"></span>) : learnSuccess ? (<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>) : (<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>)}
                    {!isMobile && (learnSuccess ? "학습 완료" : "스타일 학습")}
                 </button>
                 <button onClick={handleCopy} disabled={isGenerating} className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-all shrink-0 ${showCopied ? 'bg-green-100 text-green-700' : 'bg-white border border-slate-200 text-slate-500 hover:text-brand-black'}`}>
                    {showCopied ? '복사됨!' : '복사'}
                 </button>
                 <button onClick={handleSaveContent} disabled={isGenerating} className="bg-brand-black text-white text-xs font-bold px-4 py-2 rounded-lg shadow-lg hover:bg-slate-800 transition-all flex items-center gap-2 shrink-0">
                    {activeContentId ? '저장하기' : '저장하기'}
                 </button>
                 <div className="relative shrink-0">
                    <button onClick={() => setShowRepurposeMenu(!showRepurposeMenu)} disabled={isGenerating} className="bg-brand-sage/10 text-brand-sage text-xs font-bold px-3 py-1.5 rounded-lg hover:bg-brand-sage hover:text-white transition-all flex items-center gap-1">
                       <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path><path d="m21 2-2 2 4 4"/></svg>
                       {!isMobile && "포맷 변환"}
                    </button>
                    {showRepurposeMenu && (
                       <div className={`absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-50 overflow-hidden animate-[slideIn_0.1s_ease-out] ${isMobile ? 'fixed bottom-20 left-4 right-4 w-auto' : ''}`}>
                          <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                             변환할 포맷
                          </div>
                          {CONTENT_TYPES.filter(t => t.id !== selectedType).map(type => (
                             <button key={type.id} onClick={() => handleRepurpose(type.id)} className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-center gap-3 transition-colors border-b border-slate-50 last:border-0">
                                <span className="text-slate-400">{type.icon}</span>
                                <span className="text-sm font-bold">{type.label}</span>
                             </button>
                          ))}
                       </div>
                    )}
                 </div>
              </div>
           </div>

           {isMobile && editor && !isGenerating && (
              <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-40 px-2 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
                 <button onClick={() => (editor.chain().focus() as any).toggleBold().run()} className={`p-2 rounded hover:bg-slate-100 ${editor.isActive('bold') ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}><strong className="font-bold">B</strong></button>
                 <button onClick={() => (editor.chain().focus() as any).toggleItalic().run()} className={`p-2 rounded hover:bg-slate-100 ${editor.isActive('italic') ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}><em className="italic">I</em></button>
                 <div className="w-px h-6 bg-slate-200 mx-1"></div>
                 <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 2 }).run()} className={`p-2 rounded hover:bg-slate-100 text-xs font-bold ${editor.isActive('heading', { level: 2 }) ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}>H2</button>
                 <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 3 }).run()} className={`p-2 rounded hover:bg-slate-100 text-xs font-bold ${editor.isActive('heading', { level: 3 }) ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}>H3</button>
                 <button onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 4 }).run()} className={`p-2 rounded hover:bg-slate-100 text-xs font-bold ${editor.isActive('heading', { level: 4 }) ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}>H4</button>
                 <div className="w-px h-6 bg-slate-200 mx-1"></div>
                 <button onClick={() => (editor.chain().focus() as any).toggleBulletList().run()} className={`p-2 rounded hover:bg-slate-100 ${editor.isActive('bulletList') ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}>• List</button>
                 <button onClick={() => document.getElementById('hidden-slash-image-input-cg')?.click()} className="p-2 rounded hover:bg-slate-100 text-slate-500">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                 </button>
                 <div className="flex-1"></div>
                 <div className="text-[10px] text-slate-400 font-mono px-2">{characterCount}자</div>
              </div>
           )}

           <div className={`flex-1 overflow-y-auto custom-scrollbar relative ${isMobile ? 'px-4 pb-32 pt-2' : 'px-8 md:px-12 lg:px-16 py-8'}`}>
              {editor ? (
                 <>
                    {!isMobile && (
                       <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex items-center gap-1 bg-white border border-slate-200 shadow-xl rounded-lg p-1">
                          <button onClick={() => (editor.chain().focus() as any).toggleBold().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('bold') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg></button>
                          <button onClick={() => (editor.chain().focus() as any).toggleItalic().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('italic') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg></button>
                          <div className="w-px h-4 bg-slate-200 mx-1" />
                          <button onClick={setLink} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('link') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></button>
                       </BubbleMenu>
                    )}
                    <EditorContent editor={editor} />
                 </>
              ) : (
                 renderSkeleton()
              )}
           </div>

           {isMobile && isGenerating && (
              <div className="absolute inset-x-0 bottom-1/3 flex flex-col items-center justify-center z-50 pointer-events-none gap-4">
                  <div className="bg-brand-black/90 backdrop-blur-md text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-[slideUp_0.3s_ease-out] border border-white/10">
                      <div className="flex gap-1.5">
                          <span className="w-2 h-2 bg-brand-sage rounded-full animate-[bounce_1s_infinite]"></span>
                          <span className="w-2 h-2 bg-brand-sage rounded-full animate-[bounce_1s_infinite_0.2s]"></span>
                          <span className="w-2 h-2 bg-brand-sage rounded-full animate-[bounce_1s_infinite_0.4s]"></span>
                      </div>
                      <span className="text-sm font-bold tracking-wide">{loadingStep || 'AI가 글을 쓰고 있어요...'}</span>
                  </div>
              </div>
           )}

           {showLearningProposal && (
              <div className="absolute bottom-20 right-6 max-w-sm bg-white rounded-xl shadow-2xl p-4 border border-brand-sage/30 animate-[slideIn_0.3s_ease-out] z-50">
                 <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-brand-sage/10 flex items-center justify-center text-brand-sage text-lg">💡</div>
                    <div>
                       <h4 className="font-bold text-sm text-brand-black mb-1">수정한 내용을 학습할까요?</h4>
                       <p className="text-xs text-slate-500 mb-3">AI가 쓴 글을 많이 고치셨네요. 이 내용을 학습하면 다음엔 더 비슷하게 쓸 수 있어요.</p>
                       <div className="flex gap-2">
                          <button onClick={() => handleProposalResponse(true)} className="px-3 py-1.5 bg-brand-sage text-white text-xs font-bold rounded-lg hover:bg-brand-black transition-colors">네, 학습할게요</button>
                          <button onClick={() => handleProposalResponse(false)} className="px-3 py-1.5 bg-slate-100 text-slate-500 text-xs font-bold rounded-lg hover:bg-slate-200 transition-colors">아니요, 괜찮아요</button>
                       </div>
                    </div>
                 </div>
              </div>
           )}
        </div>
     );
  }

  // --- RENDER: ZEN / INPUT MODE ---
  
  // IF IN LONG FORM OUTLINE MODE:
  if (viewState === 'ZEN' && longFormState.step === 'OUTLINE') {
     return (
        <div className="h-full flex flex-col items-center justify-center p-6 bg-slate-50 animate-[fadeIn_0.5s_ease-out]">
           <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 p-8">
              <div className="flex justify-between items-center mb-6">
                 <div>
                    <h3 className="text-xl font-bold text-brand-black flex items-center gap-2">
                       📝 목차 구성 (Long Form)
                    </h3>
                    <p className="text-sm text-slate-500">
                       AI가 제안한 목차를 검토해주세요. 수정하거나 추가할 수 있습니다.
                    </p>
                 </div>
                 <div className="flex gap-2">
                    <button 
                       onClick={() => setLongFormState(prev => ({ ...prev, step: 'TOPIC' }))}
                       className="px-4 py-2 text-xs font-bold text-slate-500 bg-slate-100 rounded-lg hover:bg-slate-200"
                    >
                       이전
                    </button>
                    <button 
                       onClick={executeLongFormGeneration}
                       disabled={isInternalGenerating}
                       className="px-5 py-2 text-xs font-bold text-white bg-brand-black rounded-lg hover:bg-slate-800 shadow-md flex items-center gap-2"
                    >
                       {isInternalGenerating ? '준비 중...' : '글쓰기 시작'}
                       <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                    </button>
                 </div>
              </div>

              <div className="space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar pr-2 mb-6">
                 {longFormState.outline.map((item, index) => (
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
                 <button 
                    onClick={addOutlineItem} 
                    className="w-full py-3 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 font-bold hover:text-brand-sage hover:border-brand-sage/50 transition-all flex items-center justify-center gap-2"
                 >
                    + 챕터 추가
                 </button>
              </div>
           </div>
        </div>
     );
  }

  // STANDARD ZEN INPUT
  return (
    <div className="h-full flex flex-col items-center justify-center p-6 relative overflow-hidden transition-all duration-500 scale-100 opacity-100">
       
       <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
          <div className="absolute top-[20%] left-[20%] w-64 h-64 bg-brand-sage/5 rounded-full blur-3xl animate-[pulse_8s_infinite]"></div>
          <div className="absolute bottom-[20%] right-[20%] w-80 h-80 bg-blue-500/5 rounded-full blur-3xl animate-[pulse_10s_infinite_reverse]"></div>
       </div>

       {/* Outdated Warning Banner */}
       {isProfileOutdated && showOutdatedWarning && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-orange-50 border border-orange-200 rounded-full px-4 py-2 flex items-center gap-3 shadow-sm animate-[slideIn_0.3s_ease-out]">
             <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></div>
             <span className="text-xs font-bold text-orange-800">새로운 학습 데이터가 감지됐어요.</span>
             <Link to="/app/style" className="text-xs font-bold text-orange-600 hover:text-orange-900 underline">재분석 하기</Link>
             <button onClick={() => setShowOutdatedWarning(false)} className="text-orange-400 hover:text-orange-600 ml-1">✕</button>
          </div>
       )}

       <div className={`w-full max-w-2xl relative z-10 transition-all duration-500 ${isFocused ? '-translate-y-8' : ''}`}>
          
          <div className={`text-center mb-8 transition-opacity duration-300 ${isFocused ? 'opacity-0 h-0 overflow-hidden' : 'opacity-100'}`}>
             <div className="inline-block mb-4 relative group">
                {profile ? (
                   <div className="w-20 h-20 bg-white rounded-[1.5rem] shadow-xl flex items-center justify-center text-4xl border border-slate-100 relative z-10">
                      {profile.name?.charAt(0)}
                   </div>
                ) : (
                   <div className="w-20 h-20 bg-slate-100 rounded-[1.5rem] flex items-center justify-center text-3xl animate-pulse">?</div>
                )}
                <div className="absolute inset-0 bg-brand-sage/20 rounded-[1.5rem] blur-xl -z-10 group-hover:blur-2xl transition-all"></div>
             </div>
             
             <h2 className="text-3xl font-extrabold text-brand-black mb-2 tracking-tight">
                {profile ? `${profile.name}님, 안녕하세요` : '페르소나를 선택해주세요'}
             </h2>
             <p className="text-slate-500 text-lg">
                어떤 이야기를 하고 싶으신가요?
             </p>
          </div>

          <div 
            className={`bg-white rounded-[2rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.08)] border border-slate-100 transition-all duration-300 relative overflow-visible ${isFocused ? 'scale-105 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.12)]' : 'hover:shadow-[0_25px_70px_-15px_rgba(0,0,0,0.1)]'}`}
          >
             {/* INDICATOR OVERLAY: OUTLINE GENERATING */}
             {isInternalGenerating && longFormState.step === 'TOPIC' && (
                <div className="absolute inset-0 z-50 bg-white/95 backdrop-blur-sm flex flex-col items-center justify-center rounded-[2rem] animate-[fadeIn_0.3s_ease-out]">
                   <div className="w-16 h-16 bg-brand-black text-white rounded-2xl flex items-center justify-center shadow-2xl animate-bounce mb-6">
                      <span className="text-3xl">🏗️</span>
                   </div>
                   <h3 className="text-xl font-extrabold text-brand-black mb-2">Architecting...</h3>
                   <p className="text-sm text-slate-500 font-medium animate-pulse">목차 구조를 설계하고 있습니다.</p>
                </div>
             )}

             <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50" id="gen-intent-selector">
                <div className="relative">
                   <button 
                      onClick={() => setShowTypeSelector(!showTypeSelector)}
                      className="flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-brand-black transition-colors"
                   >
                      <span className="text-lg">{currentTypeInfo.icon}</span>
                      <span>{currentTypeInfo.label}</span>
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className={`transition-transform ${showTypeSelector ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"/></svg>
                   </button>
                   
                   {showTypeSelector && (
                      <div className="absolute top-full left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden animate-[slideIn_0.1s_ease-out] p-1 h-64 overflow-y-auto custom-scrollbar">
                         {CONTENT_TYPES.map(type => (
                            <button
                               key={type.id}
                               onClick={() => { setSelectedType(type.id); setShowTypeSelector(false); }}
                               className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${selectedType === type.id ? 'bg-brand-sage/10 text-brand-black' : 'text-slate-500 hover:bg-slate-50'}`}
                            >
                               <span className="text-base">{type.icon}</span>
                               <span className="text-sm font-bold">{type.label}</span>
                            </button>
                         ))}
                      </div>
                   )}
                </div>

                <div className="flex items-center gap-2">
                   <button 
                      onClick={() => setIsAceMode(!isAceMode)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold transition-all border ${isAceMode ? 'bg-brand-sage/10 text-brand-sage border-brand-sage' : 'bg-slate-50 text-slate-400 border-transparent hover:bg-slate-100'}`}
                      title="심층 교정 모드 (작성 -> 비평 -> 수정)"
                   >
                      <span className={`w-2 h-2 rounded-full ${isAceMode ? 'bg-brand-sage animate-pulse' : 'bg-slate-300'}`}></span>
                      ACE Mode
                   </button>

                   <button 
                      onClick={() => setShowSourceAccordion(!showSourceAccordion)}
                      className={`text-xs font-bold px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5 ${selectedSourceIds.length > 0 ? 'bg-brand-black text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                   >
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                      {selectedSourceIds.length > 0 ? `${selectedSourceIds.length}` : '참조 자료'}
                   </button>
                </div>
             </div>

             <div className={`overflow-hidden transition-all duration-300 bg-slate-50/50 ${showSourceAccordion ? 'max-h-60 border-b border-slate-50' : 'max-h-0'}`}>
                <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-2 overflow-y-auto max-h-56 custom-scrollbar">
                   {availableSources.length > 0 ? availableSources.map(source => (
                      <button
                         key={source.id}
                         onClick={() => toggleSourceSelection(source.id)}
                         className={`text-left px-3 py-2 rounded-lg border text-xs font-medium transition-all truncate flex items-center gap-2 ${selectedSourceIds.includes(source.id) ? 'bg-white border-brand-black text-brand-black shadow-sm ring-1 ring-brand-black' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                      >
                         <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0"></span>
                         {source.title}
                      </button>
                   )) : (
                      <div className="col-span-full text-center py-4 text-xs text-slate-400">
                         등록된 지식 자료가 없어요. <Link to="/app/sources" className="underline hover:text-brand-sage">자료 추가하기</Link>
                      </div>
                   )}
                </div>
             </div>

             <div className="p-2 relative">
                <textarea
                   id="gen-topic-input"
                   ref={textareaRef}
                   value={topic}
                   onChange={(e) => setTopic(e.target.value)}
                   onFocus={() => setIsFocused(true)}
                   onBlur={() => !topic && setIsFocused(false)}
                   onKeyDown={handleKeyDown}
                   placeholder="예: 퍼스널 브랜딩을 위한 글쓰기 전략 5가지"
                   className="w-full bg-transparent border-none outline-none text-xl md:text-2xl font-bold text-brand-black placeholder:text-slate-200 resize-none overflow-y-auto custom-scrollbar p-4 min-h-[120px] max-h-[40vh] leading-relaxed pb-12"
                   rows={1}
                />
             </div>

             <div className="px-6 py-4 flex justify-between items-center bg-white rounded-b-[2rem]">
                <div className="flex items-center gap-2">
                   {!showExperienceInput && (
                      <button 
                         onClick={() => setShowExperienceInput(true)}
                         className="group flex items-center gap-2 px-3 py-2 rounded-full text-xs font-bold text-slate-400 hover:text-brand-sage hover:bg-slate-50 transition-all"
                      >
                         <div className="p-1.5 rounded-full bg-slate-100 group-hover:bg-brand-sage/20 transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14"/></svg>
                         </div>
                         <span>경험 추가</span>
                      </button>
                   )}
                </div>
                
                <div className="relative">
                   {showGuidance && (
                      <div className="absolute -inset-2 rounded-full border-2 border-brand-sage animate-ping pointer-events-none opacity-20"></div>
                   )}
                   <button 
                      onClick={handleSubmit}
                      disabled={!topic.trim() || !profile}
                      className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg ${
                         topic.trim() && profile 
                            ? isAceMode 
                               ? 'bg-brand-sage text-white hover:scale-110 hover:shadow-brand-sage/40 shadow-brand-sage/20' 
                               : 'bg-brand-black text-white hover:scale-110 hover:shadow-brand-sage/20' 
                            : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                      }`}
                   >
                      {isAceMode ? (
                         <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                      ) : (
                         <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                      )}
                   </button>
                </div>
             </div>
          </div>

          {showExperienceInput && (
             <div className="mt-4 bg-white/80 backdrop-blur-md rounded-2xl p-4 border border-brand-sage/20 shadow-lg animate-[slideIn_0.2s_ease-out]">
                <div className="flex justify-between items-center mb-2">
                   <span className="text-[10px] font-bold text-brand-sage uppercase tracking-wider">Story Anchor</span>
                   <button onClick={() => { setShowExperienceInput(false); setExperienceInput(''); }} className="text-slate-400 hover:text-slate-600">✕</button>
                </div>
                <div className="relative">
                   <textarea 
                      value={experienceInput}
                      onChange={(e) => setExperienceInput(e.target.value)}
                      className="w-full bg-transparent text-sm font-medium text-slate-700 outline-none resize-none placeholder:text-slate-400 pr-8"
                      placeholder="어제 겪은 일이나 에피소드를 적어주세요. AI가 이 내용으로 글을 시작해요."
                      rows={2}
                      autoFocus
                   />
                </div>
             </div>
          )}

          <div className={`mt-8 text-center transition-opacity duration-500 ${isFocused ? 'opacity-0' : 'opacity-100'}`}>
             <p className="text-sm text-slate-400 font-medium">
                <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 text-xs mr-2">Tip</span>
                <span>Enter</span>를 누르면 글을 써요, <span>Shift + Enter</span>로 줄바꿈
             </p>
          </div>

       </div>
    </div>
  );
};
