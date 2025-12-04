
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent, SourceMaterial } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { uploadBlogImage } from '../services/blogService.ts';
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

interface ContentGeneratorProps {
  profile: DigitalTwinProfile | null;
  profiles?: DigitalTwinProfile[];
  sources?: SourceMaterial[]; // Added to receive sources
  onGenerate: (topic: string, type: ContentType, specificSourceIds?: string[], experienceContext?: string) => Promise<boolean>; // Return success status, added experienceContext
  isGenerating: boolean;
  history: GeneratedContent[];
  onUpdateContent: (content: GeneratedContent) => void;
  onDeleteContent: (id: string) => void;
  viewMode?: 'widget' | 'full'; 
  initialTopic?: string; 
  onLearnStyle: (content: string, topic: string, profileId: string) => Promise<boolean>;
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
  MAIL: <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
};

const CONTENT_TYPES = [
  { id: ContentType.BLOG, label: 'Blog Post', icon: ICONS.BLOG },
  { id: ContentType.INSTAGRAM, label: 'Instagram', icon: ICONS.INSTA },
  { id: ContentType.LINKEDIN, label: 'LinkedIn', icon: ICONS.LINKEDIN },
  { id: ContentType.X_THREAD, label: 'X (Twitter)', icon: ICONS.X },
  { id: ContentType.THREADS, label: 'Threads', icon: ICONS.THREADS },
  { id: ContentType.YOUTUBE_SCRIPT, label: 'YouTube', icon: ICONS.YOUTUBE },
  { id: ContentType.SHORT_FORM_SCRIPT, label: 'Shorts/Reels', icon: ICONS.SHORT },
  { id: ContentType.PODCAST_SCRIPT, label: 'Podcast', icon: ICONS.PODCAST },
  { id: ContentType.EMAIL, label: 'Email', icon: ICONS.MAIL },
];

// Helper: Simple text similarity check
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
  isGenerating, 
  history, 
  onUpdateContent,
  initialTopic = '',
  onLearnStyle,
  sources = []
}) => {
  const { user } = useAuth();
  const { subscription } = useSubscription();
  const { notify } = useNotification();
  const navigate = useNavigate();
  
  // Core States
  const [topic, setTopic] = useState(initialTopic);
  const [selectedType, setSelectedType] = useState<ContentType>(ContentType.BLOG);
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
  const [showSourceAccordion, setShowSourceAccordion] = useState(false);
  
  // Experience Injection State (Phase 1)
  const [experienceInput, setExperienceInput] = useState('');
  const [showExperienceInput, setShowExperienceInput] = useState(false);

  // UI Flow: 'ZEN' (Input) -> 'UNFOLDING' (Transition) -> 'EDITOR' (Result)
  const [viewState, setViewState] = useState<'ZEN' | 'UNFOLDING' | 'EDITOR'>('ZEN');
  const [loadingStep, setLoadingStep] = useState<string>('');
  
  // Editor State
  const [activeContentId, setActiveContentId] = useState<string | null>(null);
  const [characterCount, setCharacterCount] = useState(0); // New state for character count
  
  // Active Learning State
  const [initialGeneration, setInitialGeneration] = useState<string>(''); // Snapshot of AI output
  const [showLearningProposal, setShowLearningProposal] = useState(false);
  const [isLearning, setIsLearning] = useState(false);
  const [learnSuccess, setLearnSuccess] = useState(false); // Success feedback state
  const [isUploading, setIsUploading] = useState(false);
  
  // UI Interaction States
  const [isFocused, setIsFocused] = useState(false);
  const [showTypeSelector, setShowTypeSelector] = useState(false); 
  const [showRepurposeMenu, setShowRepurposeMenu] = useState(false); 
  const [showCopied, setShowCopied] = useState(false);
  
  // Refs
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isExpired = subscription.status === 'EXPIRED';

  // Filter sources for current profile (Knowledge Only)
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

  // Handle Image Upload for Editor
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
      createSlashCommandExtension('hidden-slash-image-input-cg'),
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
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      // Update character count on every change
      setCharacterCount(editor.getText().length);

      if (history.length > 0 && activeContentId) {
         const currentItem = history.find(h => h.id === activeContentId);
         if (currentItem) {
            onUpdateContent({
               ...currentItem,
               content: html // Save HTML for rich text preservation
            });
         }
      }
    },
  });

  // Load initial topic if provided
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

  // Sync generated content to editor during generation
  useEffect(() => {
    if (history.length > 0) {
      const latest = history[0];
      // If we are currently generating, keep syncing the content
      if (isGenerating && viewState === 'EDITOR' && editor) {
        // Only update if content is drastically different (streaming)
        // Convert Markdown to HTML for display
        const html = markdownToHtml(latest.content);
        if (editor.getHTML() !== html) {
           editor.commands.setContent(html);
        }
        setActiveContentId(latest.id);
        setInitialGeneration(latest.content); // Keep updating snapshot
      } else if (viewState === 'EDITOR' && editor && !activeContentId && latest.id !== activeContentId) {
         // Initial load of content when entering editor mode
         const html = markdownToHtml(latest.content); // Or just use latest.content if it's already HTML
         // Check if it's HTML (simple check)
         const isHtml = /<\/?[a-z][\s\S]*>/i.test(latest.content);
         editor.commands.setContent(isHtml ? latest.content : html);
         setActiveContentId(latest.id);
         setInitialGeneration(latest.content);
         
         // Update character count initially
         setCharacterCount(editor.getText().length);
      }
    }
  }, [history, isGenerating, viewState, editor, activeContentId]);

  // Helper to trigger hidden file input from slash command
  const onSlashImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && editor) {
      handleImageUpload(file).then(url => {
        if (url) {
          const alt = window.prompt("이미지의 대체 텍스트(Alt Text)를 입력하세요:", "") || "";
          editor.chain().focus().setImage({ src: url, alt }).run();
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
      editor?.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor?.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }, [editor]);

  // Auto-resize Input textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [topic]);

  const handleSubmit = async () => {
    if (!topic.trim()) return;
    
    // 1. Unfold Animation Start
    setViewState('UNFOLDING');
    setLoadingStep('구조 설계 중...');
    setInitialGeneration(''); // Reset snapshot
    setActiveContentId(null); // Reset active content
    setCharacterCount(0); // Reset count
    
    setTimeout(() => setLoadingStep('톤앤매너 조율 중...'), 800);
    
    setTimeout(async () => {
        // 2. Switch to Editor View
        setViewState('EDITOR');
        if (editor) editor.commands.setContent('');
        
        // 3. Trigger Generation (Pass selected sources AND experienceContext)
        // Pass experienceInput only if it has value
        const success = await onGenerate(
          topic, 
          selectedType, 
          selectedSourceIds, 
          experienceInput.trim() ? experienceInput.trim() : undefined
        );
        
        if (!success) {
          setViewState('ZEN');
        }
        
        // Reset selection after generation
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
  };

  // OSMU: Repurpose Content (UPDATED: Navigate to dedicated OSMU page)
  const handleRepurpose = async (targetType: ContentType) => {
    if (!editor || editor.isEmpty) return;
    
    setShowRepurposeMenu(false);
    const contentText = editor.getText();
    
    // Navigate to OSMU Studio
    navigate('/app/osmu', { state: { sourceContent: contentText, targetType: targetType } });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      handleSubmit();
    }
  };

  // Explicit Learning Action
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
    
    const textContent = editor.getText();

    if (confirm("이 글의 문체를 현재 페르소나의 '스타일 DNA'에 추가 학습시키시겠습니까?")) {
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

  // "Implicit Learning" Proposal on Copy
  const handleCopy = () => {
    if (!editor) return;
    const content = editor.getText();
    navigator.clipboard.writeText(content);
    setShowCopied(true);
    setTimeout(() => setShowCopied(false), 2000);

    // Check for significant edits (The Edit Tracker)
    if (initialGeneration && content && profile) {
      const similarity = calculateSimilarity(initialGeneration, content);
      const difference = 1 - similarity;
      
      // If difference > 20%, propose learning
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

  // --- SKELETON UI ---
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
          <div className="bg-white/80 backdrop-blur-md px-6 py-3 rounded-full shadow-lg border border-slate-100 flex items-center gap-3">
             <div className="w-2 h-2 bg-brand-sage rounded-full animate-bounce"></div>
             <span className="text-sm font-bold text-brand-black">{loadingStep || "Generating..."}</span>
          </div>
       </div>
    </div>
  );

  // --- RENDER: EDITOR MODE ---
  if (viewState === 'EDITOR') {
     return (
        <div className="h-full flex flex-col relative bg-transparent overflow-hidden animate-[fadeIn_0.5s_ease-out]">
           
           {/* Inject Styles */}
           <style>{editorStyles}</style>

           {/* Hidden Input for Image Upload */}
           <input 
             type="file" 
             id="hidden-slash-image-input-cg" 
             className="hidden" 
             accept="image/*"
             onChange={onSlashImageUpload}
           />

           {/* Top Bar */}
           <div className="flex-shrink-0 px-6 py-6 bg-white/50 backdrop-blur-md border-b border-slate-100 flex justify-between items-start gap-6 z-20 transition-all">
              <div className="flex-1">
                 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                    TOPIC
                    {isGenerating && <span className="text-brand-sage animate-pulse">• Generating...</span>}
                 </div>
                 <div className="flex items-center gap-2">
                    <input 
                       type="text" 
                       value={topic}
                       onChange={(e) => setTopic(e.target.value)}
                       className="w-full text-xl md:text-2xl font-bold text-brand-black bg-transparent outline-none placeholder:text-slate-300 truncate"
                       placeholder="주제를 입력하세요"
                    />
                 </div>
              </div>
              
              <div className="flex items-center gap-2">
                 
                 {/* New Post Button */}
                 <button
                    onClick={handleStartNew}
                    disabled={isGenerating}
                    className="p-2.5 rounded-xl text-slate-400 hover:text-brand-black hover:bg-slate-100 transition-all flex items-center gap-1 font-bold text-xs"
                    title="새 글 쓰기"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
                    New
                 </button>

                 <div className="h-8 w-px bg-slate-200 mx-1"></div>

                 {/* Learn Style Manual Button */}
                 <button 
                    onClick={handleLearnStyle}
                    disabled={isGenerating || isLearning || learnSuccess}
                    className={`p-2.5 rounded-xl transition-all flex items-center gap-2 ${
                       learnSuccess 
                          ? 'bg-green-50 text-green-600 ring-1 ring-green-200' 
                          : 'text-slate-400 hover:text-brand-sage hover:bg-brand-sage/10'
                    }`}
                    title={learnSuccess ? "학습 완료" : "현재 스타일 학습하기"}
                 >
                    {isLearning ? (
                       <div className="w-5 h-5 border-2 border-brand-sage border-t-transparent rounded-full animate-spin" />
                    ) : learnSuccess ? (
                       <>
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
                          <span className="text-xs font-bold">학습됨</span>
                       </>
                    ) : (
                       <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                    )}
                 </button>

                 <div className="h-8 w-px bg-slate-200 mx-2"></div>

                 <button 
                    onClick={handleSubmit} 
                    disabled={isGenerating || !topic.trim()}
                    className={`p-2.5 rounded-full hover:bg-slate-200/50 transition-colors ${(isGenerating) ? 'opacity-50 cursor-wait' : 'hover:scale-105'}`}
                    title="다시 생성하기"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
                 </button>
                 
                 {/* OSMU Button (Repurpose) */}
                 <div className="relative">
                    <button 
                       onClick={() => setShowRepurposeMenu(!showRepurposeMenu)}
                       disabled={isGenerating}
                       className="px-4 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-bold hover:border-brand-black transition-colors flex items-center gap-2"
                    >
                       <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
                       변환 (OSMU)
                    </button>
                    
                    {showRepurposeMenu && (
                       <div className="absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden z-50 animate-[slideIn_0.1s_ease-out]">
                          <div className="px-3 py-2 bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                             Convert to...
                          </div>
                          {CONTENT_TYPES.filter(t => t.id !== selectedType).map(type => (
                             <button
                                key={type.id}
                                onClick={() => handleRepurpose(type.id)}
                                className="w-full text-left px-4 py-3 text-xs font-bold text-brand-black hover:bg-slate-50 flex items-center gap-2"
                             >
                                {type.icon}
                                {type.label}
                             </button>
                          ))}
                       </div>
                    )}
                 </div>

                 <button 
                    onClick={handleCopy}
                    className={`px-5 py-2.5 text-white rounded-xl text-xs font-bold transition-all shadow-md hover:shadow-lg flex items-center gap-2 ${showCopied ? 'bg-green-500' : 'bg-brand-black hover:bg-slate-800'}`}
                 >
                    {showCopied ? '복사됨' : '복사하기'}
                 </button>
              </div>
           </div>

           {/* Main Editor Area */}
           <div className="flex-1 flex flex-col relative bg-[#FAFAFA] min-h-0">
              <div className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-8 flex flex-col h-full min-h-0">
                 <div className="bg-white rounded-2xl shadow-sm border border-slate-100 flex-1 flex flex-col relative overflow-hidden h-full">
                    {/* Toolbar */}
                    <div className="px-6 py-3 border-b border-slate-50 bg-white flex gap-2 items-center text-xs text-slate-400">
                       <span className="font-bold text-brand-black px-2 py-1 bg-slate-100 rounded flex items-center gap-2">
                          {currentTypeInfo.icon}
                          {currentTypeInfo.label}
                       </span>
                       
                       <span className="text-[10px] font-medium text-slate-400 bg-slate-50 px-2 py-1 rounded">
                          {characterCount.toLocaleString()}자
                       </span>

                       {isUploading && <span className="ml-auto text-brand-sage animate-pulse">이미지 업로드 중...</span>}
                    </div>
                    
                    {/* Content or Skeleton */}
                    {(isGenerating) && (!editor || editor.isEmpty) ? (
                       <div className="flex-1 p-6 md:p-10 relative">
                          {renderSkeleton()}
                       </div>
                    ) : (
                       <div className="flex-1 p-6 md:p-10 overflow-y-auto custom-scrollbar relative">
                          {editor && (
                            <>
                              <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex items-center gap-1 bg-white border border-slate-200 shadow-xl rounded-lg p-1">
                                <button onClick={() => editor.chain().focus().setParagraph().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-medium text-xs min-w-[32px] ${editor.isActive('paragraph') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}>Text</button>
                                <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 2 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}>H2</button>
                                <button onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 3 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}>H3</button>
                                <div className="w-px h-4 bg-slate-200 mx-1" />
                                <button onClick={() => editor.chain().focus().toggleBold().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('bold') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg></button>
                                <button onClick={() => editor.chain().focus().toggleItalic().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('italic') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg></button>
                                <button onClick={() => editor.chain().focus().toggleStrike().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('strike') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M16 6c-.9-1.3-2.3-2-3.8-2-2.3 0-4.3 1.8-4.3 4s1.8 3.8 4 3.8"/><path d="M8 18c.9 1.3 2.3 2 3.8 2 2.3 0 4.3-1.8 4.3-4s-1.8-3.8-4-3.8"/></svg></button>
                                <button onClick={() => editor.chain().focus().toggleCode().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('code') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg></button>
                                <div className="w-px h-4 bg-slate-200 mx-1" />
                                <button onClick={setLink} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('link') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></button>
                                <button onClick={() => editor.chain().focus().toggleBlockquote().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('blockquote') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/></svg></button>
                              </BubbleMenu>
                              <FloatingMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex gap-1 bg-white border border-slate-200 shadow-lg rounded-lg p-1">
                                <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}>H2</button>
                                <button onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}>H3</button>
                                <button onClick={() => editor.chain().focus().toggleBulletList().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600`}>• List</button>
                              </FloatingMenu>
                              <EditorContent editor={editor} />
                            </>
                          )}
                       </div>
                    )}
                 </div>
              </div>
           </div>

           {/* Learning Proposal Modal */}
           {showLearningProposal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                 <div className="absolute inset-0 bg-brand-black/30 backdrop-blur-sm animate-[fadeIn_0.2s_ease-out]" onClick={() => setShowLearningProposal(false)}></div>
                 <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 max-w-sm w-full animate-[slideIn_0.3s_ease-out]">
                    <div className="flex items-center gap-3 mb-4">
                       <div className="w-10 h-10 bg-brand-sage/10 text-brand-sage rounded-full flex items-center justify-center text-xl">🧬</div>
                       <div>
                          <h3 className="font-bold text-lg text-brand-black">문체 학습 제안</h3>
                          <p className="text-xs text-slate-500">The Edit Tracker</p>
                       </div>
                    </div>
                    <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                       문체를 많이 다듬으셨네요!<br/>
                       이 수정본을 <strong>'스타일 DNA'</strong>에 반영하여 다음부터는 이 말투를 더 잘 흉내 내도록 할까요?
                    </p>
                    <div className="flex gap-3">
                       <button onClick={() => handleProposalResponse(false)} className="flex-1 py-2.5 bg-slate-100 text-slate-600 font-bold rounded-xl hover:bg-slate-200 transition-colors text-xs">
                          아니요
                       </button>
                       <button onClick={() => handleProposalResponse(true)} className="flex-1 py-2.5 bg-brand-black text-white font-bold rounded-xl hover:bg-slate-800 transition-colors text-xs">
                          네, 반영할게요
                       </button>
                    </div>
                 </div>
              </div>
           )}
        </div>
     );
  }

  // --- RENDER: ZEN INPUT MODE ( & UNFOLDING) ---
  return (
    <div className={`h-full flex flex-col relative bg-transparent overflow-hidden ${viewState === 'UNFOLDING' ? 'pointer-events-none' : ''}`}>
      
      {/* Ambient Background */}
      {profile && (
        <div 
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] rounded-full blur-[120px] -z-10 transition-all duration-1000 pointer-events-none opacity-20"
          style={{ background: 'radial-gradient(circle, rgba(151,160,124,1) 0%, rgba(255,255,255,0) 70%)' }}
        ></div>
      )}

      {/* Main Scrollable Container */}
      <div className="w-full h-full overflow-y-auto custom-scrollbar flex flex-col">
          <div className="flex-1 flex flex-col min-h-full">
              
              {/* Center Content: Input Area */}
              <div 
                className={`flex-1 flex flex-col justify-center items-center w-full relative z-10 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] py-12 ${viewState === 'UNFOLDING' ? '-translate-y-[40vh] opacity-0 scale-95' : 'translate-y-0'}`}
                style={{ willChange: 'transform, opacity' }} 
              >
                 
                 <div className="w-full max-w-3xl px-8 relative">
                    
                    {/* INTENT SELECTOR (Top of Input) */}
                    <div className="flex justify-center mb-6">
                        <div className="relative group" id="gen-intent-selector">
                           <button 
                              onClick={() => setShowTypeSelector(!showTypeSelector)}
                              className="flex items-center gap-2 text-sm text-slate-500 hover:text-brand-black transition-colors"
                           >
                              <span className="opacity-50">Drafting a</span>
                              <span className="font-bold text-brand-black border-b-2 border-brand-sage/50 pb-0.5 flex items-center gap-2">
                                 {currentTypeInfo.icon}
                                 {currentTypeInfo.label}
                              </span>
                              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`transition-transform ${showTypeSelector ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"/></svg>
                           </button>

                           {/* Type Dropdown */}
                           {showTypeSelector && (
                              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-3 w-56 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden z-50 animate-[slideIn_0.1s_ease-out] max-h-80 overflow-y-auto custom-scrollbar">
                                 {CONTENT_TYPES.map(type => (
                                    <button
                                       key={type.id}
                                       onClick={() => { setSelectedType(type.id); setShowTypeSelector(false); }}
                                       className={`w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-slate-50 transition-colors ${selectedType === type.id ? 'bg-brand-sage/5' : ''}`}
                                    >
                                       <div className={`${selectedType === type.id ? 'text-brand-black' : 'text-slate-400'}`}>
                                          {type.icon}
                                        </div>
                                       <div className={`text-sm font-bold ${selectedType === type.id ? 'text-brand-black' : 'text-slate-600'}`}>{type.label}</div>
                                    </button>
                                 ))}
                              </div>
                           )}
                        </div>
                    </div>

                    {/* Main Input */}
                    <textarea
                        id="gen-topic-input"
                        ref={textareaRef}
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        onFocus={() => setIsFocused(true)}
                        onBlur={() => setIsFocused(false)}
                        onKeyDown={handleKeyDown}
                        placeholder="무엇을 쓰고 싶으신가요?"
                        className={`
                          w-full bg-transparent border-none outline-none resize-none 
                          text-3xl md:text-5xl font-bold leading-tight text-brand-black placeholder:text-slate-300 placeholder:font-normal
                          text-center transition-all duration-300 ease-out font-serif
                          ${isFocused ? 'min-h-[140px] opacity-100 scale-105' : 'min-h-[100px] opacity-70 hover:opacity-100'}
                        `}
                        disabled={isGenerating || isExpired}
                    />
                    
                    {/* Experience Injection (Story Anchor) Accordion */}
                    <div className={`w-full transition-all duration-500 ease-in-out overflow-hidden mt-6 ${topic.trim().length > 0 || showExperienceInput ? 'max-h-40 opacity-100' : 'max-h-0 opacity-0'}`}>
                       <div className="flex flex-col items-center">
                          {!showExperienceInput ? (
                             <button 
                                onClick={() => setShowExperienceInput(true)}
                                className="text-xs font-bold text-slate-400 hover:text-brand-sage transition-colors flex items-center gap-1 border border-slate-200 px-4 py-2 rounded-full bg-white/50 backdrop-blur-sm"
                             >
                                <span>🎤</span> 내 경험/에피소드 섞기 (Story Anchor)
                             </button>
                          ) : (
                             <div className="w-full max-w-lg animate-[fadeIn_0.3s_ease-out]">
                                <div className="relative">
                                   <input
                                      type="text"
                                      value={experienceInput}
                                      onChange={(e) => setExperienceInput(e.target.value)}
                                      placeholder="예: 어제 미팅에서 팀장님이 했던 말, 아침 출근길 겪은 일..."
                                      className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:ring-1 focus:ring-brand-sage focus:border-brand-sage outline-none placeholder:text-slate-400 text-center shadow-sm"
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

                    {/* Helper Hints (Relative Flow) */}
                    <div className={`text-center transition-all duration-500 delay-100 mt-8 overflow-hidden ${isFocused && !topic ? 'max-h-40 opacity-100' : 'max-h-0 opacity-0 pointer-events-none'}`}>
                       {selectedType === ContentType.BLOG ? (
                         <div className="flex flex-col items-center gap-3 animate-[fadeIn_0.3s_ease-out]">
                            <p className="text-slate-400 text-sm">
                               <span className="font-bold text-brand-black">블로그 초안(Draft)</span>을 빠르게 작성합니다.
                            </p>
                            <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-lg border border-slate-100 pointer-events-auto">
                               <span className="text-xs text-slate-500">긴 호흡의 전문적인 글쓰기가 필요하신가요?</span>
                               <Link to="/app/longform" className="text-xs font-bold text-brand-sage hover:text-brand-black hover:underline flex items-center gap-1 transition-colors">
                                  긴 글 작가(Long Form)로 이동 →
                               </Link>
                            </div>
                         </div>
                       ) : (
                         <>
                           <p className="text-slate-400 text-sm mb-4">키워드나 아이디어를 자유롭게 적어보세요.</p>
                           <div className="flex justify-center gap-2">
                              <span className="text-[10px] text-slate-400 bg-white/50 px-3 py-1.5 rounded-full border border-slate-100 shadow-sm">"새로운 프로젝트 기획안"</span>
                              <span className="text-[10px] text-slate-400 bg-white/50 px-3 py-1.5 rounded-full border border-slate-100 shadow-sm">"오늘 회의 요약"</span>
                           </div>
                         </>
                       )}
                    </div>
                 </div>
              </div>

              {/* Bottom Action (Flow) */}
              <div 
                 className={`
                    w-full flex flex-col items-center justify-center gap-4 z-30 transition-all duration-500 pb-12 shrink-0
                    ${(isFocused || topic) ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}
                    ${viewState === 'UNFOLDING' ? 'opacity-0 translate-y-20' : ''} 
                 `}
              >
                 
                 {/* INLINE SOURCE ACCORDION (Popup above button) */}
                 {availableSources.length > 0 && (
                    <div className={`w-full max-w-sm transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden ${showSourceAccordion ? 'max-h-64 opacity-100 mb-2' : 'max-h-0 opacity-0 mb-0'}`}>
                        <div className="bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col mx-4 md:mx-0 animate-[slideIn_0.2s_ease-out]">
                           <div className="p-3 bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-500 flex justify-between items-center">
                              <span>참조할 지식 선택 ({selectedSourceIds.length})</span>
                              <button onClick={() => setShowSourceAccordion(false)} className="text-slate-400 hover:text-brand-black">✕</button>
                           </div>
                           <div className="overflow-y-auto p-2 max-h-48 custom-scrollbar space-y-1">
                              {availableSources.map(s => (
                                 <div 
                                    key={s.id}
                                    onClick={() => toggleSourceSelection(s.id)}
                                    className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer transition-all border ${
                                       selectedSourceIds.includes(s.id) 
                                       ? 'bg-brand-sage/10 border-brand-sage' 
                                       : 'bg-white border-transparent hover:bg-slate-50'
                                    }`}
                                 >
                                    <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-colors ${
                                       selectedSourceIds.includes(s.id) ? 'bg-brand-sage border-brand-sage text-white' : 'border-slate-300 bg-white'
                                    }`}>
                                       {selectedSourceIds.includes(s.id) && <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="20 6 9 17 4 12"/></svg>}
                                    </div>
                                    <span className={`text-xs font-medium truncate ${selectedSourceIds.includes(s.id) ? 'text-brand-black' : 'text-slate-600'}`}>{s.title}</span>
                                 </div>
                              ))}
                           </div>
                        </div>
                    </div>
                 )}

                 {/* Attachment Button (Toggle) */}
                 {availableSources.length > 0 && (
                    <div className="relative">
                       <button 
                          onClick={() => setShowSourceAccordion(!showSourceAccordion)}
                          className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold transition-all border ${
                             showSourceAccordion || selectedSourceIds.length > 0 
                             ? 'bg-brand-sage/10 text-brand-sage border-brand-sage' 
                             : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400 hover:text-slate-700'
                          }`}
                       >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                          {selectedSourceIds.length > 0 ? `${selectedSourceIds.length}개 소스 참조됨` : (showSourceAccordion ? '닫기' : '소스 참조 (선택)')}
                          {showSourceAccordion ? <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="18 15 12 9 6 15"/></svg> : <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>}
                       </button>
                    </div>
                 )}

                 {/* Submit Button */}
                 <button
                    id="tutorial-gen-submit"
                    onClick={handleSubmit}
                    disabled={!topic.trim() || isGenerating}
                    className={`
                       flex items-center gap-2 px-8 py-3 rounded-xl font-bold text-sm transition-all duration-300 shadow-xl
                       ${!topic.trim() 
                          ? 'bg-slate-100 text-slate-300 cursor-not-allowed' 
                          : 'bg-brand-black text-white hover:bg-slate-800 hover:scale-105'
                       }
                    `}
                 >
                    <span>작성하기</span>
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                 </button>
              </div>

          </div>
      </div>

      {/* Persona Indicator */}
      {profile && (
         <div className={`absolute top-8 left-8 transition-all duration-500 ${isFocused ? 'opacity-0' : 'opacity-60 hover:opacity-100'}`}>
            <div className="flex items-center gap-2 px-4 py-2 bg-white/50 backdrop-blur-sm rounded-full border border-slate-200/50 shadow-sm cursor-help" title="현재 적용된 페르소나">
               <div className="w-2 h-2 rounded-full bg-brand-sage animate-pulse"></div>
               <span className="text-xs font-bold text-slate-500">{profile.name}</span>
            </div>
         </div>
      )}

      {/* Subscription Blocker */}
      {isExpired && (
        <div className="absolute inset-0 z-50 bg-white/60 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-6">
          <h3 className="text-xl font-bold text-brand-black mb-2">구독이 필요합니다</h3>
          <button onClick={() => navigate('/pricing')} className="px-6 py-2 bg-brand-black text-white rounded-full text-sm font-bold hover:scale-105 transition-transform shadow-xl">
             플랜 업그레이드
          </button>
        </div>
      )}
    </div>
  );
};
