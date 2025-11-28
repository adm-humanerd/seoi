
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { getPost, savePost, deletePost, uploadBlogImage } from '../services/blogService.ts';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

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
        document.getElementById('hidden-slash-image-input')?.click();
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

// --- Main Component ---

export const BlogEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { subscription } = useSubscription();
  
  const [title, setTitle] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Handle Image Upload to Supabase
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
        // We use 'prose' as a base but rely on custom CSS (editorStyles) for robust visual styling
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
      handlePaste: (view, event) => {
        if (event.clipboardData && event.clipboardData.files && event.clipboardData.files.length > 0) {
          const file = event.clipboardData.files[0];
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
      }
    },
  });

  // Load Post Data
  useEffect(() => {
    if (subscription.tier !== 'ADMIN') {
      alert("접근 권한이 없습니다.");
      navigate('/blog');
      return;
    }

    if (id && editor) {
      getPost(id).then(post => {
        if (post) {
          setTitle(post.title);
          // Only set content if editor is empty to avoid overwriting
          if (editor.isEmpty) {
            // Auto-convert H1 to H2 on load to ensure document structure (Title is H1)
            const safeContent = post.content
              .replace(/<h1\b[^>]*>/gi, '<h2>')
              .replace(/<\/h1>/gi, '</h2>');
            editor.commands.setContent(safeContent);
          }
        }
      });
    }
  }, [id, subscription.tier, navigate, editor]);

  const handleSave = async () => {
    if (!title.trim() || !editor || editor.isEmpty) {
      alert("제목과 내용을 입력해주세요.");
      return;
    }

    setIsSaving(true);
    try {
      const htmlContent = editor.getHTML();
      const post = {
        id: id,
        title,
        content: htmlContent
      };
      await savePost(post);
      navigate('/blog');
    } catch (error: any) {
      console.error(error);
      alert("저장 실패: " + error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    if (confirm("정말로 이 글을 삭제하시겠습니까?")) {
      await deletePost(id);
      navigate('/blog');
    }
  };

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

  const triggerImageUpload = () => {
    document.getElementById('hidden-slash-image-input')?.click();
  };

  // Add Link Handler
  const setLink = useCallback(() => {
    const previousUrl = editor?.getAttributes('link').href;
    const url = window.prompt('URL', previousUrl);

    if (url === null) {
      return;
    }

    if (url === '') {
      editor?.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    editor?.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }, [editor]);


  return (
    <div className="min-h-screen bg-white text-brand-black">
      <PublicNavbar />
      
      {/* Inject custom editor styles */}
      <style>{editorStyles}</style>
      
      {/* Hidden Input for Image Upload via Slash Command */}
      <input 
        type="file" 
        id="hidden-slash-image-input" 
        className="hidden" 
        accept="image/*"
        onChange={onSlashImageUpload}
      />

      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="flex justify-between items-center mb-8 sticky top-0 bg-white/90 backdrop-blur-sm z-10 py-4 border-b border-transparent transition-all">
          <button onClick={() => navigate('/blog')} className="text-slate-400 hover:text-brand-black text-sm transition-colors">← 목록으로</button>
          
          <div className="flex gap-3">
             {isUploading && <span className="text-sm text-brand-sage animate-pulse self-center">이미지 업로드 중...</span>}
             
            {id && (
              <button 
                onClick={handleDelete}
                className="px-4 py-2 text-red-500 hover:bg-red-50 rounded text-sm font-medium transition-colors"
              >
                삭제
              </button>
            )}
            <button 
              onClick={handleSave}
              disabled={isSaving || isUploading}
              className="px-6 py-2 bg-brand-black text-white rounded-full text-sm font-bold hover:bg-slate-800 disabled:opacity-50 transition-all shadow-md"
            >
              {isSaving ? '저장 중...' : '게시하기'}
            </button>
          </div>
        </div>

        {/* Title Input */}
        <input
          type="text"
          placeholder="제목 없음"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full text-4xl md:text-5xl font-extrabold text-brand-black placeholder:text-slate-200 outline-none bg-transparent mb-8"
        />

        {/* Tiptap Editor */}
        <div className="relative min-h-[500px]">
          {editor && (
            <>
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

              {/* Floating Menu: Quick Block Elements */}
              <FloatingMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex gap-1 bg-white border border-slate-200 shadow-lg rounded-lg p-1">
                <button
                  onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                  className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('heading', { level: 2 }) ? 'bg-slate-100 text-brand-black font-bold' : ''}`}
                  title="Heading 2"
                >
                  <span className="font-bold text-xs">H2</span>
                </button>
                <button
                  onClick={() => editor.chain().focus().toggleBulletList().run()}
                  className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('bulletList') ? 'bg-slate-100 text-brand-black' : ''}`}
                  title="List"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
                </button>
                <button
                  onClick={triggerImageUpload}
                  className="p-1.5 rounded hover:bg-slate-100 text-slate-600"
                  title="Image"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                </button>
              </FloatingMenu>
            </>
          )}
          
          <EditorContent editor={editor} />
        </div>
        
        <div className="mt-12 pt-6 border-t border-slate-100 text-center text-xs text-slate-400">
           Tip: ' / ' 를 입력하여 메뉴를 열 수 있습니다. (H1, H2, H3, 코드블록, 이미지 등)
        </div>
      </div>
    </div>
  );
};
