
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent, SourceMaterial } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { uploadBlogImage } from '../services/blogService.ts';
import { editorStyles, markdownToHtml } from '../utils/editorUtils.ts';
import { createSlashCommandExtension } from './editor/SlashCommand.tsx';
import { addHistoryToDB, updateHistoryInDB, triggerContentWebhook } from '../services/databaseService.ts';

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
  onGenerate: (topic: string, type: ContentType, specificSourceIds?: string[], experienceContext?: string, isAceMode?: boolean, onProgress?: (step: string) => void) => Promise<boolean>; // Updated signature
  isGenerating: boolean;
  history: GeneratedContent[];
  onUpdateContent: (content: GeneratedContent) => void;
  onDeleteContent: (id: string) => void;
  viewMode?: 'widget' | 'full'; 
  initialTopic?: string; 
  onLearnStyle: (content: string, topic: string, profileId: string) => Promise<boolean>;
  isMobile?: boolean;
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
  sources = [],
  isMobile = false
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
  const [isAceMode, setIsAceMode] = useState(false); // NEW: ACE Mode Toggle
  
  // Experience Injection State (Phase 1)
  const [experienceInput, setExperienceInput] = useState('');
  const [showExperienceInput, setShowExperienceInput] = useState(false);

  // UI Flow: 'ZEN' (Input) -> 'UNFOLDING' (Transition) -> 'EDITOR' (Result)
  const [viewState, setViewState] = useState<'ZEN' | 'UNFOLDING' | 'EDITOR'>('ZEN');
  const [loadingStep, setLoadingStep] = useState<string>('');
  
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
      // NOTE: We do NOT auto-save to DB here to prevent spamming updates.
      // We only update local state character count.
      setCharacterCount(editor.getText().length);
    },
  });

  // Manage editable state based on generation status
  useEffect(() => {
    if (editor) {
      // Disable editor while generating to prevent confusion
      editor.setEditable(!isGenerating);
    }
  }, [isGenerating, editor]);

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

  // Handle Save & Update Logic
  const handleSaveContent = async () => {
    if (!user || !editor) return;
    
    const currentHtml = editor.getHTML();
    
    // Scenario A: Updating existing content (created via generation)
    if (activeContentId) {
       const existingItem = history.find(h => h.id === activeContentId);
       if (existingItem) {
          const updatedItem = { ...existingItem, content: currentHtml };
          
          // 1. Update Parent/Local State
          onUpdateContent(updatedItem);
          
          // 2. Update DB
          await updateHistoryInDB(user.id, updatedItem);
          
          // 3. Trigger Webhook (Update Event)
          await triggerContentWebhook(user.id, updatedItem, 'post.updated');
          
          notify('success', '내용이 수정되었습니다.');
       }
    } 
    // Scenario B: Creating new content from scratch (if starting empty)
    else {
       const newId = self.crypto.randomUUID ? self.crypto.randomUUID() : Date.now().toString();
       const newItem: GeneratedContent = {
          id: newId,
          originalTopic: topic || "Untitled Draft",
          contentType: selectedType,
          content: currentHtml,
          createdAt: Date.now(),
          profileId: profile?.id
       };
       
       await addHistoryToDB(user.id, newItem);
       await triggerContentWebhook(user.id, newItem, 'post.created');
       setActiveContentId(newId);
       notify('success', '새 글이 저장되었습니다.');
    }
  };

  const handleSubmit = async () => {
    if (!topic.trim()) return;
    
    // 1. Unfold Animation Start
    setViewState('UNFOLDING');
    setLoadingStep(isAceMode ? 'Agent: 작가(Writer) 대기 중...' : '구조 설계 중...');
    setInitialGeneration(''); // Reset snapshot
    setActiveContentId(null); // Reset active content
    setCharacterCount(0); // Reset count
    
    setTimeout(() => setLoadingStep(isAceMode ? 'Drafting...' : '톤앤매너 조율 중...'), 800);
    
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
          experienceInput.trim() ? experienceInput.trim() : undefined,
          isAceMode, // Pass ACE Flag
          (stepMsg) => setLoadingStep(stepMsg) // Pass status callback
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
          <div className="bg-white/90 backdrop-blur-md px-6 py-4 rounded-2xl shadow-2xl border border-slate-100 flex flex-col items-center gap-3 animate-[slideUp_0.3s_ease-out]">
             {isAceMode ? (
                <div className="flex items-center gap-3">
                   <div className="relative w-8 h-8">
                      <div className="absolute inset-0 border-2 border-brand-sage rounded-full animate-spin border-t-transparent"></div>
                      <div className="absolute inset-2 bg-brand-sage rounded-full animate-pulse"></div>
                   </div>
                   <div className="text-left">
                      <div className="text-xs font-bold text-brand-sage uppercase tracking-wider">ACE Mode Active</div>
                      <span className="text-sm font-bold text-brand-black">{loadingStep || "Thinking..."}</span>
                   </div>
                </div>
             ) : (
                <div className="flex items-center gap-3">
                   <div className="w-2 h-2 bg-brand-sage rounded-full animate-bounce"></div>
                   <span className="text-sm font-bold text-brand-black">{loadingStep || "Generating..."}</span>
                </div>
             )}
          </div>
       </div>
    </div>
  );

  // --- RENDER: EDITOR MODE ---
  if (viewState === 'EDITOR') {
     return (
        <div className={`h-full flex flex-col relative bg-transparent overflow-hidden animate-[fadeIn_0.5s_ease-out] ${isMobile ? 'pb-12' : ''}`}>
           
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

           {/* Top Bar (Mobile Optimized) */}
           <div className={`flex-shrink-0 bg-white/50 backdrop-blur-md border-b border-slate-100 flex justify-between items-start z-20 transition-all ${isMobile ? 'px-4 py-3 flex-col gap-2' : 'px-6 py-6 gap-6'}`}>
              <div className="flex-1 w-full">
                 <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-2">
                    TOPIC
                    {isGenerating && <span className="text-brand-sage animate-pulse">• Generating...</span>}
                 </div>
                 <div className="flex items-center gap-2">
                    <input 
                       type="text" 
                       value={topic}
                       onChange={(e) => setTopic(e.target.value)}
                       className={`w-full font-bold text-brand-black bg-transparent outline-none placeholder:text-slate-300 truncate ${isMobile ? 'text-lg' : 'text-xl md:text-2xl'}`}
                       placeholder="주제를 입력하세요"
                    />
                 </div>
              </div>
              
              <div className={`flex items-center gap-2 w-full ${isMobile ? 'justify-between overflow-x-auto no-scrollbar pt-1' : ''}`}>
                 
                 {/* New Post Button */}
                 <button
                    onClick={handleStartNew}
                    disabled={isGenerating}
                    className="p-2 rounded-xl text-slate-400 hover:text-brand-black hover:bg-slate-100 transition-all flex items-center gap-1 font-bold text-xs shrink-0"
                    title="새로 만들기"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
                    {!isMobile && "New"}
                 </button>

                 <div className="h-4 w-px bg-slate-200 mx-1 shrink-0"></div>

                 {/* Learning Button */}
                 <button 
                    onClick={handleLearnStyle}
                    disabled={isGenerating || isLearning || !user}
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 transition-all shrink-0 ${learnSuccess ? 'bg-green-100 text-green-700' : 'bg-white border border-slate-200 text-slate-500 hover:text-brand-sage hover:border-brand-sage'}`}
                 >
                    {isLearning ? (
                       <span className="w-3 h-3 rounded-full border-2 border-slate-300 border-t-brand-sage animate-spin"></span>
                    ) : learnSuccess ? (
                       <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                    ) : (
                       <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 6 11.5 7.4 12.8a1 1 0 0 0 1.2 0C14 21.5 20 15.4 20 10a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                    )}
                    {!isMobile && (learnSuccess ? "Learned" : "Learn")}
                 </button>

                 {/* Save Button (Replaced simple Copy with Save) */}
                 <button 
                    onClick={handleSaveContent}
                    disabled={isGenerating}
                    className="bg-brand-black text-white text-xs font-bold px-4 py-2 rounded-lg shadow-lg hover:bg-slate-800 transition-all flex items-center gap-2 shrink-0"
                 >
                    {activeContentId ? 'Update' : 'Save'}
                 </button>

                 {/* Repurpose Button (OSMU) */}
                 <div className="relative shrink-0">
                    <button 
                       onClick={() => setShowRepurposeMenu(!showRepurposeMenu)}
                       disabled={isGenerating}
                       className="bg-brand-sage/10 text-brand-sage text-xs font-bold px-3 py-1.5 rounded-lg hover:bg-brand-sage hover:text-white transition-all flex items-center gap-1"
                    >
                       <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path><path d="m21 2-2 2 4 4"/></svg>
                       {!isMobile && "Convert"}
                    </button>
                    {showRepurposeMenu && (
                       <div className={`absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-100 z-50 overflow-hidden animate-[slideIn_0.1s_ease-out] ${isMobile ? 'fixed bottom-20 left-4 right-4 w-auto' : ''}`}>
                          <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                             Convert To
                          </div>
                          {CONTENT_TYPES.filter(t => t.id !== selectedType).map(type => (
                             <button
                                key={type.id}
                                onClick={() => handleRepurpose(type.id)}
                                className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-center gap-3 transition-colors border-b border-slate-50 last:border-0"
                             >
                                <span className="text-slate-400">{type.icon}</span>
                                <span className="text-sm font-bold text-slate-700">{type.label}</span>
                             </button>
                          ))}
                       </div>
                    )}
                 </div>
              </div>
           </div>

           {/* Mobile Sticky Toolbar (Above Keyboard) */}
           {isMobile && editor && !isGenerating && (
              <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-40 px-2 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
                 <button onClick={() => editor.chain().focus().toggleBold().run()} className={`p-2 rounded hover:bg-slate-100 ${editor.isActive('bold') ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}><strong className="font-bold">B</strong></button>
                 <button onClick={() => editor.chain().focus().toggleItalic().run()} className={`p-2 rounded hover:bg-slate-100 ${editor.isActive('italic') ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}><em className="italic">I</em></button>
                 <div className="w-px h-6 bg-slate-200 mx-1"></div>
                 <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={`p-2 rounded hover:bg-slate-100 text-xs font-bold ${editor.isActive('heading', { level: 2 }) ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}>H2</button>
                 <button onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={`p-2 rounded hover:bg-slate-100 text-xs font-bold ${editor.isActive('heading', { level: 3 }) ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}>H3</button>
                 <div className="w-px h-6 bg-slate-200 mx-1"></div>
                 <button onClick={() => editor.chain().focus().toggleBulletList().run()} className={`p-2 rounded hover:bg-slate-100 ${editor.isActive('bulletList') ? 'bg-brand-sage/20 text-brand-black' : 'text-slate-500'}`}>• List</button>
                 <button onClick={() => document.getElementById('hidden-slash-image-input-cg')?.click()} className="p-2 rounded hover:bg-slate-100 text-slate-500">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                 </button>
                 <div className="flex-1"></div>
                 <div className="text-[10px] text-slate-400 font-mono px-2">{characterCount}자</div>
              </div>
           )}

           {/* Main Editor Area */}
           <div className={`flex-1 overflow-y-auto custom-scrollbar relative ${isMobile ? 'px-4 pb-32 pt-2' : 'px-8 md:px-12 lg:px-16 py-8'}`}>
              {editor ? (
                 <>
                    {/* Desktop Bubble Menu (Hidden on Mobile) */}
                    {!isMobile && (
                       <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex items-center gap-1 bg-white border border-slate-200 shadow-xl rounded-lg p-1">
                          <button onClick={() => editor.chain().focus().toggleBold().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('bold') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg></button>
                          <button onClick={() => editor.chain().focus().toggleItalic().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('italic') ? 'bg-brand-sage/10 text-brand-sage' : ''}`}><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg></button>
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

           {/* Mobile Generation Indicator Overlay */}
           {isMobile && isGenerating && (
              <div className="absolute inset-x-0 bottom-1/3 flex flex-col items-center justify-center z-50 pointer-events-none gap-4">
                  <div className="bg-brand-black/90 backdrop-blur-md text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 animate-[slideUp_0.3s_ease-out] border border-white/10">
                      <div className="flex gap-1.5">
                          <span className="w-2 h-2 bg-brand-sage rounded-full animate-[bounce_1s_infinite]"></span>
                          <span className="w-2 h-2 bg-brand-sage rounded-full animate-[bounce_1s_infinite_0.2s]"></span>
                          <span className="w-2 h-2 bg-brand-sage rounded-full animate-[bounce_1s_infinite_0.4s]"></span>
                      </div>
                      <span className="text-sm font-bold tracking-wide">{loadingStep || 'AI가 작성 중입니다...'}</span>
                  </div>
              </div>
           )}

           {/* Learning Proposal Toast (Same logic) */}
           {showLearningProposal && (
              <div className="absolute bottom-20 right-6 max-w-sm bg-white rounded-xl shadow-2xl p-4 border border-brand-sage/30 animate-[slideIn_0.3s_ease-out] z-50">
                 <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-brand-sage/10 flex items-center justify-center text-brand-sage text-lg">💡</div>
                    <div>
                       <h4 className="font-bold text-sm text-brand-black mb-1">수정 사항을 학습할까요?</h4>
                       <p className="text-xs text-slate-500 mb-3">작성하신 내용이 AI 초안과 많이 달라졌습니다.<br/>이 수정 패턴을 페르소나에 반영하면 더 나은 글을 쓸 수 있습니다.</p>
                       <div className="flex gap-2">
                          <button onClick={() => handleProposalResponse(true)} className="px-3 py-1.5 bg-brand-sage text-white text-xs font-bold rounded-lg hover:bg-brand-black transition-colors">네, 학습하기</button>
                          <button onClick={() => handleProposalResponse(false)} className="px-3 py-1.5 bg-slate-100 text-slate-500 text-xs font-bold rounded-lg hover:bg-slate-200 transition-colors">아니요</button>
                       </div>
                    </div>
                 </div>
              </div>
           )}
        </div>
     );
  }

  // --- RENDER: ZEN / INPUT MODE ---
  return (
    <div className={`h-full flex flex-col items-center justify-center p-6 relative overflow-hidden transition-all duration-500 ${viewState === 'UNFOLDING' ? 'scale-95 opacity-0' : 'scale-100 opacity-100'}`}>
       
       {/* Background */}
       <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
          <div className="absolute top-[20%] left-[20%] w-64 h-64 bg-brand-sage/5 rounded-full blur-3xl animate-[pulse_8s_infinite]"></div>
          <div className="absolute bottom-[20%] right-[20%] w-80 h-80 bg-blue-500/5 rounded-full blur-3xl animate-[pulse_10s_infinite_reverse]"></div>
       </div>

       <div className={`w-full max-w-2xl relative z-10 transition-all duration-500 ${isFocused ? '-translate-y-8' : ''}`}>
          
          {/* Header Area */}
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
                {profile ? `Hello, ${profile.name}` : '페르소나를 선택해주세요'}
             </h2>
             <p className="text-slate-500 text-lg">
                무엇을 쓰고 싶으신가요?
             </p>
          </div>

          {/* Main Input Card */}
          <div 
            className={`bg-white rounded-[2rem] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.08)] border border-slate-100 transition-all duration-300 relative overflow-visible ${isFocused ? 'scale-105 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.12)]' : 'hover:shadow-[0_25px_70px_-15px_rgba(0,0,0,0.1)]'}`}
          >
             {/* Type Selector (Top) */}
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
                      <div className="absolute top-full left-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden animate-[slideIn_0.1s_ease-out] p-1">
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
                   {/* ACE Mode Toggle */}
                   <button 
                      onClick={() => setIsAceMode(!isAceMode)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold transition-all border ${isAceMode ? 'bg-brand-sage/10 text-brand-sage border-brand-sage' : 'bg-slate-50 text-slate-400 border-transparent hover:bg-slate-100'}`}
                      title="Deep Refine Mode (Writer -> Critic -> Editor)"
                   >
                      <span className={`w-2 h-2 rounded-full ${isAceMode ? 'bg-brand-sage animate-pulse' : 'bg-slate-300'}`}></span>
                      ACE Mode
                   </button>

                   {/* Source Counter (Knowledge) */}
                   <button 
                      onClick={() => setShowSourceAccordion(!showSourceAccordion)}
                      className={`text-xs font-bold px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5 ${selectedSourceIds.length > 0 ? 'bg-brand-black text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                   >
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                      {selectedSourceIds.length > 0 ? `${selectedSourceIds.length}` : 'Context'}
                   </button>
                </div>
             </div>

             {/* Source Selector Accordion */}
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
                         등록된 지식 소스가 없습니다. <Link to="/app/sources" className="underline hover:text-brand-sage">소스 추가하기</Link>
                      </div>
                   )}
                </div>
             </div>

             {/* Main Textarea */}
             <div className="p-2 relative">
                <textarea
                   id="gen-topic-input"
                   ref={textareaRef}
                   value={topic}
                   onChange={(e) => setTopic(e.target.value)}
                   onFocus={() => setIsFocused(true)}
                   onBlur={() => !topic && setIsFocused(false)}
                   onKeyDown={handleKeyDown}
                   placeholder="주제를 입력하세요..."
                   className="w-full bg-transparent border-none outline-none text-xl md:text-2xl font-bold text-brand-black placeholder:text-slate-200 resize-none overflow-hidden p-4 min-h-[120px] leading-relaxed pb-12"
                   rows={1}
                />
             </div>

             {/* Bottom Action Bar */}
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
                         <span>에피소드(Story Anchor) 추가</span>
                      </button>
                   )}
                </div>
                
                <button 
                   onClick={handleSubmit}
                   disabled={!topic.trim() || !profile}
                   className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg ${topic.trim() && profile ? 'bg-brand-black text-white hover:scale-110 hover:shadow-brand-sage/20' : 'bg-slate-100 text-slate-300 cursor-not-allowed'}`}
                >
                   <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                </button>
             </div>
          </div>

          {/* Experience Input Popup (Anchor) */}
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
                      placeholder="어제 있었던 일, 특정 에피소드 등 글의 시작점이 될 경험을 적어주세요. (AI가 이 내용으로 서론을 대체합니다)"
                      rows={2}
                      autoFocus
                   />
                </div>
             </div>
          )}

          {/* Helper Text */}
          <div className={`mt-8 text-center transition-opacity duration-500 ${isFocused ? 'opacity-0' : 'opacity-100'}`}>
             <p className="text-sm text-slate-400 font-medium">
                <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-500 text-xs mr-2">Tip</span>
                <span>Enter</span> to generate, <span>Shift + Enter</span> for new line
             </p>
          </div>

       </div>
    </div>
  );
};
