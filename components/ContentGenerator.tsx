
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ContentType, DigitalTwinProfile, GeneratedContent } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { uploadBlogImage } from '../services/blogService.ts';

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
  onGenerate: (topic: string, type: ContentType) => Promise<boolean>; // Return success status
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

// --- Custom Styles for Editor Content ---
const editorStyles = `
  .ProseMirror {
    outline: none;
    min-height: 50vh;
  }
  .ProseMirror h1 { font-size: 2.25em; font-weight: 800; line-height: 1.2; margin-top: 1.5em; margin-bottom: 0.5em; color: #1a202c; }
  .ProseMirror h2 { font-size: 1.75em; font-weight: 700; line-height: 1.3; margin-top: 1.2em; margin-bottom: 0.5em; color: #2d3748; }
  .ProseMirror h3 { font-size: 1.5em; font-weight: 600; line-height: 1.4; margin-top: 1em; margin-bottom: 0.5em; color: #4a5568; }
  .ProseMirror p { margin-bottom: 1.25em; line-height: 1.75; color: #4a5568; }
  .ProseMirror ul { list-style-type: disc; padding-left: 1.5em; margin: 1em 0; }
  .ProseMirror ol { list-style-type: decimal; padding-left: 1.5em; margin: 1em 0; }
  .ProseMirror li { margin-bottom: 0.5em; }
  .ProseMirror blockquote { border-left: 4px solid #97A07C; padding-left: 1rem; margin: 1.5rem 0; font-style: italic; color: #718096; background: #f7fafc; padding-top: 0.5rem; padding-bottom: 0.5rem; border-radius: 0 0.5rem 0.5rem 0; }
  .ProseMirror img { border-radius: 0.5rem; max-width: 100%; height: auto; margin: 1.5rem 0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
  .ProseMirror a { color: #97A07C; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; transition: color 0.2s; }
  .ProseMirror a:hover { color: #2d3748; }
  .ProseMirror hr { border: 0; border-top: 2px solid #e2e8f0; margin: 2rem 0; }
  .ProseMirror pre { background: #2d3748; color: #fff; padding: 1rem; border-radius: 0.5rem; overflow-x: auto; margin: 1.5rem 0; }
  .ProseMirror code { background: #edf2f7; color: #c53030; padding: 0.2rem 0.4rem; border-radius: 0.25rem; font-size: 0.9em; font-family: monospace; }
  
  /* Placeholder Styling */
  .ProseMirror p.is-editor-empty:first-child::before {
    color: #cbd5e0;
    content: attr(data-placeholder);
    float: left;
    height: 0;
    pointer-events: none;
  }
`;

// Helper: Markdown to HTML converter that preserves structure
const markdownToHtml = (markdown: string): string => {
  if (!markdown) return '';
  
  const blocks = markdown.split(/\n\n+/);
  
  return blocks.map(block => {
    let text = block.trim();
    if (!text) return '';

    // Headers
    if (/^### /.test(text)) return `<h3>${text.replace(/^### /, '')}</h3>`;
    if (/^## /.test(text)) return `<h2>${text.replace(/^## /, '')}</h2>`;
    if (/^# /.test(text)) return `<h1>${text.replace(/^# /, '')}</h1>`;
    
    // Blockquote
    if (/^> /.test(text)) return `<blockquote>${text.replace(/^> /, '')}</blockquote>`;
    
    // Code Block
    if (text.startsWith('```')) {
        const code = text.replace(/^```.*?\n?/, '').replace(/\n?```$/, '');
        return `<pre><code>${code}</code></pre>`;
    }

    // Unordered List
    if (/^[-*] /.test(text)) {
      const items = text.split('\n')
        .filter(l => l.trim().match(/^[-*] /))
        .map(line => `<li>${line.replace(/^[-*] /, '')}</li>`)
        .join('');
      return `<ul>${items}</ul>`;
    }
    
    // Ordered List
    if (/^\d+\. /.test(text)) {
      const items = text.split('\n')
        .filter(l => l.trim().match(/^\d+\. /))
        .map(line => `<li>${line.replace(/^\d+\. /, '')}</li>`)
        .join('');
      return `<ol>${items}</ol>`;
    }

    // Paragraph with inline styles
    text = text
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
      
    return `<p>${text}</p>`;
  }).join('');
};

// --- Slash Command Components ---

const CommandList = React.forwardRef((props: any, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const selectItem = (index: number) => {
    const item = props.items[index];
    if (item) {
      props.command(item);
    }
  };

  useEffect(() => {
    setSelectedIndex(0);
  }, [props.items]);

  React.useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }: { event: KeyboardEvent }) => {
      if (event.key === 'ArrowUp') {
        setSelectedIndex((selectedIndex + props.items.length - 1) % props.items.length);
        return true;
      }
      if (event.key === 'ArrowDown') {
        setSelectedIndex((selectedIndex + 1) % props.items.length);
        return true;
      }
      if (event.key === 'Enter') {
        selectItem(selectedIndex);
        return true;
      }
      return false;
    },
  }));

  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden min-w-[240px] py-1 text-sm animate-[slideIn_0.1s_ease-out]">
      {props.items.length ? (
        props.items.map((item: any, index: number) => (
          <button
            key={index}
            className={`w-full text-left px-3 py-2 flex items-center gap-3 hover:bg-slate-100 transition-colors ${index === selectedIndex ? 'bg-brand-sage/10 text-brand-black' : 'text-slate-600'}`}
            onClick={() => selectItem(index)}
            onMouseDown={(e) => e.preventDefault()}
          >
            <div className={`w-8 h-8 flex items-center justify-center rounded border ${index === selectedIndex ? 'border-brand-sage bg-white' : 'border-slate-200 bg-slate-50'}`}>
              {item.icon}
            </div>
            <div>
              <div className="font-bold text-xs">{item.title}</div>
              <div className="text-[10px] text-slate-400">{item.description}</div>
            </div>
          </button>
        ))
      ) : (
        <div className="px-3 py-2 text-slate-400">결과 없음</div>
      )}
    </div>
  );
});

const renderItems = () => {
  let component: ReactRenderer | null = null;
  let popup: any | null = null;

  return {
    onStart: (props: any) => {
      component = new ReactRenderer(CommandList, {
        props,
        editor: props.editor,
      });

      if (!props.clientRect) return;

      popup = tippy('body', {
        getReferenceClientRect: props.clientRect,
        appendTo: () => document.body,
        content: component.element,
        showOnCreate: true,
        interactive: true,
        trigger: 'manual',
        placement: 'bottom-start',
      });
    },
    onUpdate(props: any) {
      component?.updateProps(props);
      if (!props.clientRect) return;
      popup?.[0].setProps({ getReferenceClientRect: props.clientRect });
    },
    onKeyDown(props: any) {
      if (props.event.key === 'Escape') {
        popup?.[0].hide();
        return true;
      }
      return (component?.ref as any)?.onKeyDown(props);
    },
    onExit() {
      popup?.[0].destroy();
      component?.destroy();
    },
  };
};

const getSuggestionItems = ({ query }: { query: string }) => {
  return [
    {
      title: 'Heading 1',
      description: '메인 제목',
      icon: <span className="font-bold text-lg">H1</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 1 }).run();
      },
    },
    {
      title: 'Heading 2',
      description: '섹션 제목 (대)',
      icon: <span className="font-bold">H2</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run();
      },
    },
    {
      title: 'Heading 3',
      description: '섹션 제목 (중)',
      icon: <span className="font-bold">H3</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run();
      },
    },
    {
      title: 'Text',
      description: '일반 텍스트',
      icon: <span className="text-xs">Aa</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setParagraph().run();
      },
    },
    {
      title: 'Bullet List',
      description: '글머리 기호 목록',
      icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).toggleBulletList().run();
      },
    },
    {
      title: 'Ordered List',
      description: '번호 매기기 목록',
      icon: <span className="text-xs font-bold">1.</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).toggleOrderedList().run();
      },
    },
    {
      title: 'Quote',
      description: '인용구',
      icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/></svg>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).toggleBlockquote().run();
      },
    },
    {
      title: 'Code Block',
      description: '코드 블록',
      icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
      },
    },
    {
      title: 'Divider',
      description: '구분선',
      icon: <span className="text-xs">---</span>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).setHorizontalRule().run();
      },
    },
    {
      title: 'Image',
      description: '이미지 업로드',
      icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
      command: ({ editor, range }: any) => {
        editor.chain().focus().deleteRange(range).run();
        document.getElementById('hidden-slash-image-input-cg')?.click();
      },
    },
  ].filter(item => item.title.toLowerCase().includes(query.toLowerCase()));
};

const SlashCommand = Extension.create({
  name: 'slashCommand',
  addOptions() {
    return {
      suggestion: {
        char: '/',
        command: ({ editor, range, props }: any) => {
          props.command({ editor, range });
        },
      },
    };
  },
  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ];
  },
});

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
  onLearnStyle
}) => {
  const { user } = useAuth();
  const { subscription } = useSubscription();
  const navigate = useNavigate();
  
  // Core States
  const [topic, setTopic] = useState(initialTopic);
  const [selectedType, setSelectedType] = useState<ContentType>(ContentType.BLOG);
  
  // UI Flow: 'ZEN' (Input) -> 'UNFOLDING' (Transition) -> 'EDITOR' (Result)
  const [viewState, setViewState] = useState<'ZEN' | 'UNFOLDING' | 'EDITOR'>('ZEN');
  const [loadingStep, setLoadingStep] = useState<string>('');
  
  // Editor State
  const [activeContentId, setActiveContentId] = useState<string | null>(null);
  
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
      SlashCommand.configure({
        suggestion: {
          items: getSuggestionItems,
          render: renderItems,
        },
      }),
    ],
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none',
      },
      handleDrop: (view, event, slice, moved) => {
        if (!moved && event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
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
    
    setTimeout(() => setLoadingStep('톤앤매너 조율 중...'), 800);
    
    setTimeout(async () => {
        // 2. Switch to Editor View
        setViewState('EDITOR');
        if (editor) editor.commands.setContent('');
        
        // 3. Trigger Generation
        const success = await onGenerate(topic, selectedType);
        
        if (!success) {
          setViewState('ZEN');
        }
    }, 1600); 
  };

  // OSMU: Repurpose Content
  const handleRepurpose = async (targetType: ContentType) => {
    if (!editor || editor.isEmpty) return;
    
    setShowRepurposeMenu(false);
    setSelectedType(targetType); 
    
    const contentToRepurpose = editor.getText(); // Get plain text for prompting
    
    const repurposePrompt = `
      [Original Content]:
      ${contentToRepurpose}
      
      [Instruction]:
      Transform the content above into a ${targetType} format.
      Maintain the original author's persona and core message, but adapt the structure and length for the new platform.
    `;
    
    setInitialGeneration(''); // Reset snapshot for new generation
    setActiveContentId(null);
    if (editor) editor.commands.setContent('');
    
    const success = await onGenerate(repurposePrompt, targetType);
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
       alert("스타일을 학습할 페르소나가 선택되지 않았습니다.");
       return;
    }
    if (!editor || editor.isEmpty) {
       alert("학습할 내용이 비어있습니다. 내용을 작성한 후 다시 시도해주세요.");
       return;
    }
    
    const content = editor.getHTML(); // Save as HTML or Text? Text is better for training.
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
    <div className="animate-pulse space-y-6 p-2">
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
             <span className="text-sm font-bold text-brand-black">{loadingStep}</span>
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
                    className={`p-2.5 rounded-full hover:bg-slate-200/50 transition-colors ${isGenerating ? 'opacity-50 cursor-wait' : 'hover:scale-105'}`}
                    title="다시 생성하기"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
                 </button>
                 
                 {/* OSMU Button */}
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
           <div className="flex-1 flex flex-col relative bg-[#FAFAFA]">
              <div className="flex-1 max-w-4xl w-full mx-auto p-6 md:p-8 flex flex-col h-full">
                 <div className="bg-white rounded-2xl shadow-sm border border-slate-100 flex-1 flex flex-col relative overflow-hidden">
                    {/* Toolbar */}
                    <div className="px-6 py-3 border-b border-slate-50 bg-white flex gap-2 items-center text-xs text-slate-400">
                       <span className="font-bold text-brand-black px-2 py-1 bg-slate-100 rounded flex items-center gap-2">
                          {currentTypeInfo.icon}
                          {currentTypeInfo.label}
                       </span>
                       <span>•</span>
                       <span>Tiptap Editor</span>
                       {isUploading && <span className="ml-auto text-brand-sage animate-pulse">이미지 업로드 중...</span>}
                    </div>
                    
                    {/* Content or Skeleton */}
                    {isGenerating && (!editor || editor.isEmpty) ? (
                       <div className="flex-1 p-6 md:p-10 relative">
                          {renderSkeleton()}
                       </div>
                    ) : (
                       <div className="flex-1 p-6 md:p-10 overflow-y-auto custom-scrollbar">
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

      {/* Main Container - Animates Upward */}
      <div className={`flex-1 flex flex-col justify-center items-center w-full relative z-10 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${viewState === 'UNFOLDING' ? '-translate-y-[40vh] opacity-0 scale-95' : 'translate-y-0'}`}>
         
         <div className="w-full max-w-3xl px-8 relative">
            
            {/* INTENT SELECTOR (Top of Input) */}
            <div className="flex justify-center mb-6">
                <div className="relative group" id="tutorial-intent-selector">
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
                id="tutorial-zen-input"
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
            
            {/* Helper Hints */}
            <div className={`text-center transition-all duration-500 delay-100 absolute top-full left-0 right-0 mt-8 pointer-events-none ${isFocused && !topic ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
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

      {/* Bottom Action (Ghost) */}
      <div 
         className={`
            absolute bottom-20 left-0 right-0 flex justify-center z-30 transition-all duration-500
            ${(isFocused || topic) ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'}
         `}
      >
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
