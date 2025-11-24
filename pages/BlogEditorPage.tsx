import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';
import { getPost, savePost, deletePost } from '../services/blogService.ts';
import { PublicNavbar } from '../components/PublicNavbar.tsx';

export const BlogEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { subscription } = useSubscription();
  
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const contentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // Only ADMIN can access
    if (subscription.tier !== 'ADMIN') {
      alert("접근 권한이 없습니다.");
      navigate('/blog');
      return;
    }

    if (id) {
      setLoading(true);
      getPost(id).then(post => {
        if (post) {
          setTitle(post.title);
          setContent(post.content);
        }
        setLoading(false);
      });
    }
  }, [id, subscription.tier, navigate]);

  // Auto-resize textarea
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.style.height = 'auto';
      contentRef.current.style.height = contentRef.current.scrollHeight + 'px';
    }
  }, [content]);

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) {
      alert("제목과 내용을 입력해주세요.");
      return;
    }

    setSaving(true);
    try {
      const post = {
        id: id, // if undefined, it creates new
        title,
        content
      };
      await savePost(post);
      navigate('/blog');
    } catch (error: any) {
      console.error(error);
      alert("저장 실패: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    if (confirm("정말로 이 글을 삭제하시겠습니까?")) {
      await deletePost(id);
      navigate('/blog');
    }
  };

  if (loading) return <div className="min-h-screen bg-white flex items-center justify-center">Loading...</div>;

  return (
    <div className="min-h-screen bg-white text-brand-black">
      <PublicNavbar />
      
      <div className="max-w-3xl mx-auto px-6 py-12">
        <div className="flex justify-between items-center mb-8">
          <button onClick={() => navigate('/blog')} className="text-slate-400 hover:text-brand-black text-sm">← Back</button>
          <div className="flex gap-2">
            {id && (
              <button 
                onClick={handleDelete}
                className="px-4 py-2 text-red-500 hover:bg-red-50 rounded text-sm font-medium"
              >
                삭제
              </button>
            )}
            <button 
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2 bg-brand-black text-white rounded-full text-sm font-bold hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? '저장 중...' : '게시하기'}
            </button>
          </div>
        </div>

        {/* Notion-style Editor */}
        <div className="space-y-6">
          <input
            type="text"
            placeholder="제목 없음"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full text-4xl md:text-5xl font-extrabold text-brand-black placeholder:text-slate-200 outline-none bg-transparent"
          />
          
          <textarea
            ref={contentRef}
            placeholder="내용을 입력하세요..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full min-h-[50vh] text-lg text-slate-700 leading-relaxed resize-none outline-none bg-transparent placeholder:text-slate-300"
            spellCheck={false}
          />
        </div>
      </div>
    </div>
  );
};