import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { getPosts } from '../services/blogService.ts';
import { BlogPost } from '../types.ts';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

export const BlogPage: React.FC = () => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const { subscription } = useSubscription();
  const navigate = useNavigate();

  useEffect(() => {
    getPosts().then(data => {
      setPosts(data);
      setLoading(false);
    });
  }, []);

  // SEO Schema (JSON-LD)
  const blogSchema = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "name": "SEO-i Blog",
    "description": "SEO-i 팀의 생각과 업데이트 소식, 콘텐츠 마케팅 인사이트를 전합니다.",
    "url": window.location.href,
    "publisher": {
      "@type": "Organization",
      "name": "SEO-i",
      "logo": {
        "@type": "ImageObject",
        "url": "https://i.postimg.cc/y8ZtBqrf/seoi_logo_no_bg.png"
      }
    },
    "blogPost": posts.map(post => ({
      "@type": "BlogPosting",
      "headline": post.title,
      "description": post.excerpt || post.content.substring(0, 100),
      "datePublished": post.created_at,
      "dateModified": post.updated_at || post.created_at,
      "url": `${window.location.origin}/blog/${post.id}`
    }))
  };

  return (
    <div className="min-h-screen bg-white">
      <Helmet>
        <title>Blog | SEO-i Content Studio</title>
        <meta name="description" content="SEO-i 팀의 최신 소식과 AI 콘텐츠 생성 팁을 확인하세요." />
        <script type="application/ld+json">
          {JSON.stringify(blogSchema)}
        </script>
      </Helmet>

      <PublicNavbar />
      <main>
        <section className="py-20 px-6 max-w-7xl mx-auto">
          <div className="flex justify-between items-end mb-12">
            <div>
               <h1 className="text-4xl md:text-5xl font-extrabold text-brand-black mb-4">Blog</h1>
               <p className="text-slate-500 text-lg">SEO-i 팀의 생각과 업데이트 소식을 전합니다.</p>
            </div>
            {subscription.tier === 'ADMIN' && (
              <button 
                onClick={() => navigate('/blog/new')}
                className="px-4 py-2 bg-brand-black text-white rounded-lg font-bold hover:bg-slate-800 text-sm"
              >
                + 새 글 작성
              </button>
            )}
          </div>
          
          {loading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
               {[1,2,3].map(i => (
                 <div key={i} className="h-64 bg-slate-50 rounded-xl animate-pulse"></div>
               ))}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {posts.length === 0 ? (
                <div className="col-span-3 text-center py-20 text-slate-400">
                  아직 작성된 글이 없습니다.
                </div>
              ) : (
                posts.map(post => (
                  <Link to={`/blog/${post.id}`} key={post.id} className="group flex flex-col h-full">
                    <article className="bg-white border border-slate-200 rounded-2xl p-6 h-full hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col">
                      <div className="mb-4">
                        <span className="text-xs font-bold text-brand-sage bg-brand-sage/10 px-2 py-1 rounded">Article</span>
                      </div>
                      <h2 className="text-xl font-bold text-brand-black mb-3 group-hover:text-brand-red transition-colors line-clamp-2">
                        {post.title}
                      </h2>
                      <p className="text-slate-600 mb-6 flex-1 line-clamp-3 leading-relaxed text-sm">
                        {post.excerpt || post.content.substring(0, 100)}
                      </p>
                      <div className="text-xs text-slate-400 font-medium pt-4 border-t border-slate-100 flex justify-between items-center">
                        <span>{new Date(post.created_at).toLocaleDateString()}</span>
                        <span className="group-hover:translate-x-1 transition-transform">Read more →</span>
                      </div>
                    </article>
                  </Link>
                ))
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};