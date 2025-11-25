import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { getPost, savePost, deletePost, uploadBlogImage } from '../services/blogService.ts';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

// Tiptap Imports
import { useEditor, EditorContent, BubbleMenu, FloatingMenu } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import LinkExtension from '@tiptap/extension-link';

export const BlogEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { subscription } = useSubscription();
  
  const [title, setTitle] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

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
    ],
    editorProps: {
      attributes: {
        class: 'prose prose-lg prose-slate max-w-none focus:outline-none min-h-[50vh]',
      },
      handleDrop: (view, event, slice, moved) => {
        if (!moved && event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
          const file = event.dataTransfer.files[0];
          if (file.type.startsWith('image/')) {
            event.preventDefault();
            handleImageUpload(file);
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
            handleImageUpload(file);
            return true;
          }
        }
        return false;
      }
    },
  });

  // Handle Image Upload to Supabase
  const handleImageUpload = useCallback(async (file: File) => {
    if (!editor) return;
    setIsUploading(true);
    try {
      const url = await uploadBlogImage(file);
      editor.chain().focus().setImage({ src: url }).run();
    } catch (error) {
      alert("이미지 업로드에 실패했습니다.");
    } finally {
      setIsUploading(false);
    }
  }, [editor]);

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
            editor.commands.setContent(post.content);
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

  // Helper to trigger hidden file input
  const triggerImageUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) handleImageUpload(file);
    };
    input.click();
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
              {/* Bubble Menu: Text Formatting */}
              <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }} className="bg-brand-black text-white shadow-xl rounded-lg overflow-hidden flex divide-x divide-white/20">
                <button
                  onClick={() => editor.chain().focus().toggleBold().run()}
                  className={`p-2 hover:bg-white/20 transition-colors ${editor.isActive('bold') ? 'bg-white/20 text-brand-sage' : ''}`}
                  title="Bold"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>
                </button>
                <button
                  onClick={() => editor.chain().focus().toggleItalic().run()}
                  className={`p-2 hover:bg-white/20 transition-colors ${editor.isActive('italic') ? 'bg-white/20 text-brand-sage' : ''}`}
                  title="Italic"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>
                </button>
                <button
                  onClick={() => editor.chain().focus().toggleStrike().run()}
                  className={`p-2 hover:bg-white/20 transition-colors ${editor.isActive('strike') ? 'bg-white/20 text-brand-sage' : ''}`}
                  title="Strike"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M16 6c-.9-1.3-2.3-2-3.8-2-2.3 0-4.3 1.8-4.3 4s1.8 3.8 4 3.8"/><path d="M8 18c.9 1.3 2.3 2 3.8 2 2.3 0 4.3-1.8 4.3-4s-1.8-3.8-4-3.8"/></svg>
                </button>
                <button
                  onClick={setLink}
                  className={`p-2 hover:bg-white/20 transition-colors ${editor.isActive('link') ? 'bg-white/20 text-brand-sage' : ''}`}
                  title="Link"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                </button>
              </BubbleMenu>

              {/* Floating Menu: Block Elements */}
              <FloatingMenu editor={editor} tippyOptions={{ duration: 100 }} className="flex gap-1 bg-white border border-slate-200 shadow-lg rounded-lg p-1">
                <button
                  onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                  className={`p-1.5 rounded hover:bg-slate-100 text-slate-600 ${editor.isActive('heading', { level: 1 }) ? 'bg-slate-100 text-brand-black font-bold' : ''}`}
                  title="Heading 1"
                >
                  <span className="font-bold text-xs">H1</span>
                </button>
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
           Tip: 이미지를 드래그하여 넣거나, 빈 줄에서 '/'를 입력하여 메뉴를 열 수 있습니다.
        </div>
      </div>
    </div>
  );
};
