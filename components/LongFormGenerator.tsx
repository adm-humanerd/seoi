
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { addHistoryToDB } from '../services/databaseService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { uploadBlogImage, uploadBase64Image } from '../services/blogService.ts';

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

// --- Slash Command Components & Configuration ---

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

      if (!props.clientRect) {
        return;
      }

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

      if (!props.clientRect) {
        return;
      }

      popup?.[0].setProps({
        getReferenceClientRect: props.clientRect,
      });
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
        document.getElementById('hidden-slash-image-input-lf')?.click();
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

interface LongFormGeneratorProps {
  profiles: DigitalTwinProfile[];
  sources: SourceMaterial[];
  activeProfileId: string | null;
}

// Improved Markdown to HTML converter that preserves structure
const markdownToHtml = (markdown: string): string => {
  if (!markdown) return '';
  
  // Split into blocks based on double newlines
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
    
    // Code Block (Simple detection)
    if (text.startsWith('```')) {
        // Remove ``` markers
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
      .replace(/\n/g, '<br>'); // Line breaks inside a paragraph
      
    return `<p>${text}</p>`;
  }).join('');
};

export const LongFormGenerator: React.FC<LongFormGeneratorProps> = ({ profiles, sources, activeProfileId }) => {
  const { user } = useAuth();
  const { incrementUsage } = useSubscription();
  const navigate = useNavigate();
  
  const [state, setState] = useState<LongFormState>({
    step: 'TOPIC',
    topic: '',
    outline: [],
    generatedSections: {},
    progress: 0
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [currentProcessingSection, setCurrentProcessingSection] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const activeProfile = profiles.find(p => p.id === activeProfileId);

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


  // STEP 1: Generate Outline
  const handleGenerateOutline = async () => {
    if (!state.topic.trim() || !activeProfile) return;
    setIsProcessing(true);
    try {
      const outline = await generateBlogOutline(state.topic, activeProfile);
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

    for (let i = 0; i < state.outline.length; i++) {
      const item = state.outline[i];
      setCurrentProcessingSection(item.title);
      
      try {
        const sectionContent = await generateBlogSection(
          state.topic,
          item,
          activeProfile!,
          completedText.slice(-2000), // Context: last 2000 chars
          sources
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

  // STEP 3: Save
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
      createdAt: Date.now()
    };
    await addHistoryToDB(user.id, historyItem);
    incrementUsage();

    try {
       navigate('/app/history'); 
    } catch (e) {
       console.error(e);
    }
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

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 h-full flex flex-col overflow-hidden">
      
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
                   목차 구성 중...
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
                 
                 {/* Bubble Menu: Notion-like Horizontal Bar */}
                 <BubbleMenu editor={editor} tippyOptions={{ duration: 100, maxWidth: 600 }} className="flex items-center gap-1 bg-white shadow-xl border border-slate-200 rounded-lg p-1 overflow-hidden animate-[slideIn_0.1s_ease-out]">
                    
                    {/* Text Style Group */}
                    <button 
                      onClick={() => editor.chain().focus().setParagraph().run()} 
                      className={`p-1.5 rounded hover:bg-slate-100 text-xs font-bold w-8 transition-colors ${editor.isActive('paragraph') ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Text"
                    >
                      Txt
                    </button>
                    <button 
                      onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} 
                      className={`p-1.5 rounded hover:bg-slate-100 text-xs font-bold w-8 transition-colors ${editor.isActive('heading', { level: 2 }) ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Heading 2"
                    >
                      H2
                    </button>
                    <button 
                      onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} 
                      className={`p-1.5 rounded hover:bg-slate-100 text-xs font-bold w-8 transition-colors ${editor.isActive('heading', { level: 3 }) ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Heading 3"
                    >
                      H3
                    </button>

                    <div className="w-px h-4 bg-slate-200 mx-1"></div>

                    {/* Formatting Group */}
                    <button
                      onClick={() => editor.chain().focus().toggleBold().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${editor.isActive('bold') ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Bold"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>
                    </button>
                    <button
                      onClick={() => editor.chain().focus().toggleItalic().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${editor.isActive('italic') ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Italic"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>
                    </button>
                    <button
                      onClick={() => editor.chain().focus().toggleStrike().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${editor.isActive('strike') ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Strike"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M16 6c-.9-1.3-2.3-2-3.8-2-2.3 0-4.3 1.8-4.3 4s1.8 3.8 4 3.8"/><path d="M8 18c.9 1.3 2.3 2 3.8 2 2.3 0 4.3-1.8 4.3-4s-1.8-3.8-4-3.8"/></svg>
                    </button>
                    <button
                      onClick={() => editor.chain().focus().toggleCode().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${editor.isActive('code') ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Code"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                    </button>

                    <div className="w-px h-4 bg-slate-200 mx-1"></div>

                    {/* Extra Tools */}
                    <button
                      onClick={setLink}
                      className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${editor.isActive('link') ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Link"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                    </button>
                    <button
                      onClick={() => editor.chain().focus().toggleBlockquote().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${editor.isActive('blockquote') ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Quote"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/></svg>
                    </button>
                    <button
                      onClick={() => editor.chain().focus().toggleBulletList().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${editor.isActive('bulletList') ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Bullet List"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                    </button>
                    <button
                      onClick={() => editor.chain().focus().toggleOrderedList().run()}
                      className={`p-1.5 rounded hover:bg-slate-100 transition-colors ${editor.isActive('orderedList') ? 'bg-brand-sage/10 text-brand-sage' : 'text-slate-500'}`}
                      title="Ordered List"
                    >
                      <span className="text-xs font-bold">1.</span>
                    </button>
                 </BubbleMenu>

                 {/* Floating Menu */}
                 <FloatingMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex gap-1 bg-white border border-slate-200 shadow-lg rounded-lg p-1">
                    <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}>H2</button>
                    <button onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}>H3</button>
                    <button onClick={() => editor.chain().focus().toggleBulletList().run()} className={`p-1.5 rounded hover:bg-slate-100 text-slate-600`}>• List</button>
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
    </div>
  );
};
