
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
import { EmailComposerModal } from '../components/EmailComposerModal.tsx'; // Import

// Tiptap Imports
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import LinkExtension from '@tiptap/extension-link';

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

  // Email Modal
  const [showEmailComposer, setShowEmailComposer] = useState(false);

  // Handle Image Upload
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
        heading: { levels: [1, 2, 3, 4] },
      }),
      ImageExtension.configure({ inline: true, allowBase64: true }),
      LinkExtension.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "내용을 입력하세요..." }),
      createSlashCommandExtension('hidden-slash-image-input'),
    ],
    editorProps: {
      attributes: {
        class: 'prose max-w-none focus:outline-none',
      },
    },
  });

  useEffect(() => {
    getPosts().then(posts => {
      const cats = new Set<string>();
      posts.forEach(p => { if (p.category) cats.add(p.category); });
      setExistingCategories(Array.from(cats));
    });

    if (subscription.tier !== 'ADMIN') {
      notify('error', "접근 권한이 없습니다.");
      navigate('/blog');
      return;
    }

    if (id && editor) {
      getPost(id).then(post => {
        if (post) {
          setTitle(post.title);
          setCategory(post.category || '');
          if (editor.isEmpty) {
            const safeContent = post.content.replace(/<h1(\b[^>]*)>([\s\S]*?)<\/h1>/gi, '<h2$1>$2</h2>');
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
      const cleanContent = htmlContent.replace(/<h1(\b[^>]*)>([\s\S]*?)<\/h1>/gi, '<h2$1>$2</h2>');
      
      const post = {
        id: id,
        title,
        content: cleanContent,
        category: category.trim() || 'General'
      };
      
      const savedPost = await savePost(post);
      
      if (user) {
         const eventType = id ? 'post.updated' : 'post.created';
         await triggerContentWebhook(user.id, savedPost, eventType);
      }

      notify('success', "블로그 글이 게시되었습니다.");
      // Optional: Ask to send newsletter
      if (window.confirm("이 글을 뉴스레터로 바로 발송하시겠습니까?")) {
         setShowEmailComposer(true);
         // Don't navigate away yet
      } else {
         navigate('/blog');
      }
    } catch (error: any) {
      console.error(error);
      notify('error', `저장 실패: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendNewsletter = () => {
     if (!editor || editor.isEmpty) return;
     setShowEmailComposer(true);
  };

  const handleDelete = async () => {
    if (!id) return;
    const shouldDelete = await confirm({
      title: '글 삭제',
      message: '정말로 이 글을 삭제할까요?',
      confirmLabel: '삭제',
      variant: 'danger'
    });

    if (shouldDelete) {
      await deletePost(id);
      notify('success', "글이 삭제되었습니다.");
      navigate('/blog');
    }
  };

  const onSlashImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && editor) {
      handleImageUpload(file).then(url => {
        if (url) {
          const alt = window.prompt("이미지 설명:", "") || "";
          (editor.chain().focus() as any).setImage({ src: url, alt }).run();
        }
      });
    }
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-white text-brand-black">
      <PublicNavbar />
      <style>{editorStyles}</style>
      <input type="file" id="hidden-slash-image-input" className="hidden" accept="image/*" onChange={onSlashImageUpload} />

      {/* Email Composer Modal */}
      <EmailComposerModal 
        isOpen={showEmailComposer}
        onClose={() => setShowEmailComposer(false)}
        initialSubject={`[뉴스레터] ${title}`}
        initialContentHtml={editor ? editor.getHTML() : ''}
      />

      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="flex justify-between items-center mb-8 sticky top-0 bg-white/90 backdrop-blur-sm z-10 py-4 border-b border-transparent transition-all">
          <button onClick={() => navigate('/blog')} className="text-slate-400 hover:text-brand-black text-sm transition-colors">← 목록으로</button>
          
          <div className="flex gap-3">
             {isUploading && <span className="text-sm text-brand-sage animate-pulse self-center">이미지 업로드 중...</span>}
             
            {id && (
              <button onClick={handleDelete} className="px-4 py-2 text-red-500 hover:bg-red-50 rounded text-sm font-medium transition-colors">삭제</button>
            )}
            
            {/* Newsletter Button */}
            <button 
               onClick={handleSendNewsletter}
               className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-full text-sm font-bold hover:bg-slate-50 transition-all flex items-center gap-2"
            >
               <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
               뉴스레터 발송
            </button>

            <button 
              onClick={handleSave}
              disabled={isSaving || isUploading}
              className="px-6 py-2 bg-brand-black text-white rounded-full text-sm font-bold hover:bg-slate-800 disabled:opacity-50 transition-all shadow-md"
            >
              {isSaving ? '저장 중...' : '게시하기'}
            </button>
          </div>
        </div>

        {/* Category Input */}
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
                  <button key={cat} onClick={() => setCategory(cat)} className={`text-[10px] px-2 py-1 rounded-full transition-colors font-bold ${category === cat ? 'bg-brand-sage text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>#{cat}</button>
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

        {/* Editor */}
        <div className="relative min-h-[500px]">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
};
