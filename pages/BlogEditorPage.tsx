
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { useNotification } from '../contexts/NotificationContext.tsx';
import { useAuth } from '../contexts/AuthContext.tsx';
import { useConfirm } from '../contexts/ConfirmContext.tsx';
import { getPost, getPosts, savePost, deletePost, uploadBlogImage } from '../services/blogService.ts';
import { triggerContentWebhook } from '../services/databaseService.ts';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { editorStyles } from '../utils/editorUtils.ts';
import { createSlashCommandExtension } from '../components/editor/SlashCommand.tsx';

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

// --- Main Component ---

export const BlogEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { subscription } = useSubscription();
  const { notify } = useNotification();
  const { confirm } = useConfirm();
  const { user } = useAuth();
  
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [existingCategories, setExistingCategories] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Handle Image Upload to Supabase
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
      createSlashCommandExtension('hidden-slash-image-input'),
    ],
    editorProps: {
      attributes: {
        // We use 'prose' as a base but rely on custom CSS (editorStyles) for robust visual styling
        class: 'prose max-w-none focus:outline-none',
      },
      handleDrop: (view, event, slice, moved) => {
        // 1. Internal text movement (Drag & Drop selected text)
        // If moved is true, it means we are moving content within the editor.
        // We return false to let ProseMirror/Tiptap handle it normally.
        if (moved) {
          return false;
        }

        // 2. Handle external files (Images)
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
            return true; // We handled it
          }
        }
        
        // For everything else, return false to let default behavior proceed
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

  // Load Existing Categories & Post Data
  useEffect(() => {
    // 1. Fetch Categories
    getPosts().then(posts => {
      const cats = new Set<string>();
      posts.forEach(p => {
        if (p.category) cats.add(p.category);
      });
      setExistingCategories(Array.from(cats));
    });

    if (subscription.tier !== 'ADMIN') {
      notify('error', "접근 권한이 없습니다.");
      navigate('/blog');
      return;
    }

    // 2. Load Post if Editing
    if (id && editor) {
      getPost(id).then(post => {
        if (post) {
          setTitle(post.title);
          setCategory(post.category || '');
          // Only set content if editor is empty to avoid overwriting
          if (editor.isEmpty) {
            // Auto-convert H1 to H2 on load to ensure document structure using safe regex
            const safeContent = post.content
              .replace(/<h1(\b[^>]*)>([\s\S]*?)<\/h1>/gi, '<h2$1>$2</h2>');
            editor.commands.setContent(safeContent);
          }
        }
      });
    }
  }, [id, subscription.tier, navigate, editor, notify]);

  const handleSave = async () => {
    if (!title.trim() || !editor || editor.isEmpty) {
      notify('warning', "제목과 내용을 모두 입력해주세요.");
      return;
    }

    setIsSaving(true);
    try {
      const htmlContent = editor.getHTML();
      // Ensure no H1s slip through using safe regex
      const cleanContent = htmlContent.replace(/<h1(\b[^>]*)>([\s\S]*?)<\/h1>/gi, '<h2$1>$2</h2>');
      
      const post = {
        id: id,
        title,
        content: cleanContent,
        category: category.trim() || 'General' // Default category if empty
      };
      
      const savedPost = await savePost(post);
      
      // Trigger Webhook
      if (user) {
         // If ID existed before, it's an update. If not (or generated ID matches), it's creation.
         // Since savePost always returns the full object with ID, checking if 'id' prop was present initially is safer.
         const eventType = id ? 'post.updated' : 'post.created';
         await triggerContentWebhook(user.id, savedPost, eventType);
      }

      notify('success', "블로그 글이 게시되었습니다.");
      navigate('/blog');
    } catch (error: any) {
      console.error(error);
      notify('error', `저장 실패: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    
    const shouldDelete = await confirm({
      title: '글 삭제',
      message: '정말로 이 글을 삭제할까요?\n복구할 수 없습니다.',
      confirmLabel: '삭제',
      variant: 'danger'
    });

    if (shouldDelete) {
      await deletePost(id);
      notify('success', "글이 삭제되었습니다.");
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
          (editor.chain().focus() as any).setImage({ src: url, alt }).run();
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
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('URL', previousUrl);

    if (url === null) {
      return;
    }

    if (url === '') {
      (editor.chain().focus().extendMarkRange('link') as any).unsetLink().run();
      return;
    }

    (editor.chain().focus().extendMarkRange('link') as any).setLink({ href: url }).run();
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

        {/* Category Input & Suggestions */}
        <div className="mb-4">
           <input
             type="text"
             placeholder="카테고리 (예: 뉴스, 인사이트)"
             value={category}
             onChange={(e) => setCategory(e.target.value)}
             className="w-auto min-w-[200px] px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-brand-sage placeholder:text-slate-300 focus:outline-none focus:ring-1 focus:ring-brand-sage transition-all"
           />
           {existingCategories.length > 0 && (
             <div className="flex flex-wrap gap-2 mt-2">
                {existingCategories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`text-[10px] px-2 py-1 rounded-full transition-colors font-bold ${category === cat ? 'bg-brand-sage text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                  >
                    #{cat}
                  </button>
                ))}
             </div>
           )}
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
              {/* Bubble Menu: Expanded Notion Style */}
              <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex items-center gap-1 bg-white border border-slate-200 shadow-xl rounded-lg p-1">
                
                {/* 1. Block Type Switchers - H1 Removed */}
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
                <button
                  onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 4 }).run()}
                  className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs min-w-[28px] ${editor.isActive('heading', { level: 4 }) ? 'bg-brand-sage/10 text-brand-sage' : ''}`}
                  title="Heading 4"
                >
                  H4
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

              {/* Floating Menu: Quick Block Elements */}
              <FloatingMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex gap-1 bg-white border border-slate-200 shadow-lg rounded-lg p-1">
                <button
                  onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 2 }).run()}
                  className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('heading', { level: 2 }) ? 'bg-slate-100 text-brand-black font-bold' : ''}`}
                  title="Heading 2"
                >
                  <span className="font-bold text-xs">H2</span>
                </button>
                <button
                  onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 3 }).run()}
                  className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}
                >
                  <span className="font-bold text-xs">H3</span>
                </button>
                <button
                  onClick={() => (editor.chain().focus() as any).toggleHeading({ level: 4 }).run()}
                  className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 font-bold text-xs`}
                >
                  <span className="font-bold text-xs">H4</span>
                </button>
                <button
                  onClick={() => (editor.chain().focus() as any).toggleBulletList().run()}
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
           Tip: ' / ' 를 입력하여 메뉴를 열 수 있습니다. (H2, H3, H4, 코드블록, 이미지 등)
        </div>
      </div>
    </div>
  );
};