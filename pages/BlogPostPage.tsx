import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import parse from 'html-react-parser';
import * as DOMPurifyModule from 'dompurify';
import { getPost } from '../services/blogService.ts';
import { BlogPost } from '../types.ts';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

// Handle potential ESM/UMD interop issues with CDN imports
const DOMPurify = (DOMPurifyModule as any).default || DOMPurifyModule;

export const BlogPostPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const { subscription } = useSubscription();
  const navigate = useNavigate();

  useEffect(() => {
    if (id) {
      getPost(id).then(data => {
        setPost(data);
        setLoading(false);
      });
    }
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <PublicNavbar />
        <div className="max-w-3xl mx-auto px-6 py-20 animate-pulse space-y-4">
          <div className="h-10 bg-slate-100 rounded w-3/4"></div>
          <div className="h-4 bg-slate-100 rounded w-1/4 mb-12"></div>
          <div className="space-y-2">
            <div className="h-4 bg-slate-100 rounded"></div>
            <div className="h-4 bg-slate-100 rounded"></div>
            <div className="h-4 bg-slate-100 rounded w-5/6"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold mb-4">글을 찾을 수 없습니다.</h1>
        <Link to="/blog" className="text-brand-sage hover:underline">목록으로 돌아가기</Link>
      </div>
    );
  }

  // Sanitize the content before rendering to prevent XSS
  // Check if DOMPurify is a function (factory) or object (instance)
  const sanitizer = typeof DOMPurify === 'function' ? DOMPurify(window) : DOMPurify;
  const sanitizedContent = sanitizer.sanitize(post.content);

  return (
    <div className="min-h-screen bg-white">
      <PublicNavbar />
      
      <article className="max-w-3xl mx-auto px-6 py-20">
        <div className="mb-10">
          <div className="flex justify-between items-start">
             <Link to="/blog" className="text-sm text-slate-400 hover:text-brand-black mb-6 inline-block">← Blog List</Link>
             {subscription.tier === 'ADMIN' && (
                <button 
                  onClick={() => navigate(`/blog/edit/${post.id}`)}
                  className="text-sm px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-600"
                >
                  수정
                </button>
             )}
          </div>
          
          <h1 className="text-4xl md:text-5xl font-extrabold text-brand-black mb-4 leading-tight">
            {post.title}
          </h1>
          <time className="text-slate-400 text-sm">
            {new Date(post.created_at).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}
          </time>
        </div>

        {/* Render Sanitized HTML */}
        <div className="prose prose-lg prose-slate max-w-none hover:prose-a:text-brand-sage prose-img:rounded-xl prose-img:shadow-lg prose-headings:text-brand-black">
          {parse(sanitizedContent)}
        </div>
      </article>

      <div className="max-w-3xl mx-auto px-6 pb-20 border-t border-slate-100 pt-10">
        <div className="bg-brand-light/30 rounded-2xl p-8 text-center">
          <h3 className="text-xl font-bold mb-3">나만의 콘텐츠를 만들고 싶으신가요?</h3>
          <p className="text-slate-600 mb-6">SEO-i와 함께 당신의 문체로 글을 작성해보세요.</p>
          <Link to="/login" className="inline-block px-6 py-3 bg-brand-black text-white font-bold rounded-full hover:bg-slate-800 transition-colors">
            무료로 시작하기
          </Link>
        </div>
      </div>
    </div>
  );
};