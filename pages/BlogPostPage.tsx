
import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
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
        <Helmet>
          <title>글을 찾을 수 없습니다 | SEO-i</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <h1 className="text-2xl font-bold mb-4">글을 찾을 수 없습니다.</h1>
        <Link to="/blog" className="text-brand-sage hover:underline">목록으로 돌아가기</Link>
      </div>
    );
  }

  // Sanitize the content before rendering to prevent XSS
  const sanitizer = typeof DOMPurify === 'function' ? DOMPurify(window) : DOMPurify;
  const sanitizedContent = sanitizer.sanitize(post.content);

  // SEO Schema (BlogPosting)
  const plainTextExcerpt = post.excerpt || post.content.replace(/<[^>]+>/g, '').substring(0, 160);
  const postUrl = `${window.location.origin}/blog/${post.id}`;
  
  const postingSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": post.title,
    "description": plainTextExcerpt,
    "image": "https://i.postimg.cc/y8ZtBqrf/seoi_logo_no_bg.png", // Default Image if no cover
    "author": {
      "@type": "Organization",
      "name": "SEO-i Team",
      "url": window.location.origin
    },
    "publisher": {
      "@type": "Organization",
      "name": "SEO-i",
      "logo": {
        "@type": "ImageObject",
        "url": "https://i.postimg.cc/y8ZtBqrf/seoi_logo_no_bg.png"
      }
    },
    "datePublished": post.created_at,
    "dateModified": post.updated_at || post.created_at,
    "articleSection": post.category || "General",
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": postUrl
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>{post.title} | SEO-i Blog</title>
        <meta name="description" content={plainTextExcerpt} />
        <meta property="og:title" content={post.title} />
        <meta property="og:description" content={plainTextExcerpt} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={postUrl} />
        <meta property="article:published_time" content={post.created_at} />
        <meta property="article:section" content={post.category || "General"} />
        <script type="application/ld+json">
          {JSON.stringify(postingSchema)}
        </script>
      </Helmet>

      <PublicNavbar />
      
      <main>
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
            
            <div className="mb-4">
               <span className="text-xs font-bold text-brand-sage bg-brand-sage/10 px-2 py-1 rounded">
                  {post.category || 'Article'}
               </span>
            </div>

            {/* Title with Text Balance */}
            <h1 className="fluid-h2 font-extrabold text-brand-black mb-4 leading-tight text-balance keep-all">
              {post.title}
            </h1>
            <time className="text-slate-400 text-sm">
              {new Date(post.created_at).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}
            </time>
          </div>

          {/* Render Sanitized HTML */}
          <div className="prose prose-lg prose-slate max-w-none hover:prose-a:text-brand-sage prose-img:rounded-xl prose-img:shadow-lg prose-headings:text-brand-black keep-all">
            {parse(sanitizedContent)}
          </div>
        </article>

        <div className="max-w-3xl mx-auto px-6 pb-20 border-t border-slate-100 pt-10">
          <div className="bg-brand-light/30 rounded-2xl p-8 text-center">
            <h3 className="text-xl font-bold mb-3">나만의 콘텐츠를 만들고 싶으신가요?</h3>
            <p className="text-slate-600 mb-6 keep-all">SEO-i와 함께 당신의 문체로 글을 작성해보세요.</p>
            <Link to="/login" className="inline-block px-6 py-3 bg-brand-black text-white font-bold rounded-full hover:bg-slate-800 transition-colors">
              무료로 시작하기
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};
