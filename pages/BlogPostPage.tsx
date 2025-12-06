
import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import parse from 'html-react-parser';
import * as DOMPurifyModule from 'dompurify';
import { getPost, getPostMetaList } from '../services/blogService.ts';
import { BlogPost } from '../types.ts';
import { PublicNavbar } from '../components/PublicNavbar.tsx';
import { useSubscription } from '../contexts/SubscriptionContext.tsx';

// Handle potential ESM/UMD interop issues with CDN imports
const DOMPurify = (DOMPurifyModule as any).default || DOMPurifyModule;

export const BlogPostPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [allPosts, setAllPosts] = useState<BlogPost[]>([]); // For recommendations and linking
  const [recommendations, setRecommendations] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const { subscription } = useSubscription();
  const navigate = useNavigate();

  // 1. Fetch Current Post and All Posts Meta
  useEffect(() => {
    if (id) {
      Promise.all([
        getPost(id),
        getPostMetaList()
      ]).then(([postData, allPostsData]) => {
        setPost(postData);
        setAllPosts(allPostsData);
        setLoading(false);
      });
    }
  }, [id]);

  // 2. Logic: Recommendation Engine (Hybrid: Same Category + Random)
  useEffect(() => {
    if (post && allPosts.length > 0) {
      // Filter out current post (check both ID and Slug)
      const others = allPosts.filter(p => p.id !== post.id && p.slug !== id); 
      
      // Split by Category
      const sameCategory = others.filter(p => p.category === post.category);
      const differentCategory = others.filter(p => p.category !== post.category);

      // Strategy: Prioritize 3 Same Category + Fill rest with Random
      
      const shuffle = (array: BlogPost[]) => [...array].sort(() => 0.5 - Math.random());
      
      // Get Top 3 Newest Same Category (Assumed sorted by date desc from DB)
      const selectedSame = sameCategory.slice(0, 3);
      
      // Remaining Slots needed to reach 5
      const needed = 5 - selectedSame.length;
      
      // Pool for Random: Different Category + Remaining Same Category
      const remainingSame = sameCategory.slice(3);
      const pool = [...differentCategory, ...remainingSame];
      
      // Shuffle the pool and take what's needed
      const shuffledPool = shuffle(pool);
      const selectedRandom = shuffledPool.slice(0, needed);
      
      // Combine and Set
      setRecommendations([...selectedSame, ...selectedRandom]);
    }
  }, [post, allPosts, id]);

  // 3. Logic: Dynamic Internal Linking (Systematic & Dense)
  const processedContent = useMemo(() => {
    if (!post?.content || allPosts.length === 0) return post?.content || '';

    // Sanitize first to ensure safe DOM manipulation
    const sanitizer = typeof DOMPurify === 'function' ? DOMPurify(window) : DOMPurify;
    const cleanHtml = sanitizer.sanitize(post.content);

    // Prepare keywords: Exclude current post
    // Sort by length DESC to match longest phrases first (e.g. "AI Writing" before "AI")
    // Filter out short titles (< 2 chars) to avoid noise
    const keywords = allPosts
      .filter(p => p.id !== post.id && p.slug !== id && p.title && p.title.length >= 2)
      .map(p => ({
        text: p.title,
        url: `/blog/${p.slug || p.id}`,
        length: p.title.length
      }))
      .sort((a, b) => b.length - a.length);

    if (keywords.length === 0) return cleanHtml;

    // Use DOM Parser and TreeWalker to modify text nodes safely without breaking HTML tags
    const parser = new DOMParser();
    const doc = parser.parseFromString(cleanHtml, 'text/html');
    
    const walker = document.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        
        const tag = parent.tagName.toLowerCase();
        // Skip if inside link, header, script, style, code blocks
        if (['a', 'script', 'style', 'code', 'pre', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'button'].includes(tag)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const nodesToProcess: Node[] = [];
    while (walker.nextNode()) {
      nodesToProcess.push(walker.currentNode);
    }

    // Keyword Map for fast lookup
    const urlMap = new Map(keywords.map(k => [k.text, k.url]));
    
    // Build a master regex for all keywords
    // Escape regex characters in titles
    const escapeRegExp = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Using Word Boundary (\b) is tricky for Korean/Non-English, so we omit it for tighter matching, 
    // but we rely on the Longest Match First sort order to prevent partial word issues.
    const pattern = new RegExp(`(${keywords.map(k => escapeRegExp(k.text)).join('|')})`, 'g');

    // Track linked keywords to avoid over-linking (Optional: currently linking all occurrences)
    // To limit to 1 link per keyword per post, uncomment the tracking logic below.
    // const linkedKeywords = new Set<string>();

    nodesToProcess.forEach(node => {
      const text = node.nodeValue;
      if (!text || !pattern.test(text)) return;

      const fragment = document.createDocumentFragment();
      let lastIndex = 0;
      let match;
      
      // Reset regex state for this node
      pattern.lastIndex = 0;

      while ((match = pattern.exec(text)) !== null) {
        const matchText = match[0];
        const matchIndex = match.index;

        // Skip if already linked (Optional restriction)
        // if (linkedKeywords.has(matchText)) continue;

        // Append text before match
        if (matchIndex > lastIndex) {
          fragment.appendChild(document.createTextNode(text.substring(lastIndex, matchIndex)));
        }

        // Create Link
        const a = document.createElement('a');
        a.href = urlMap.get(matchText) || '#';
        a.textContent = matchText;
        a.className = 'text-brand-sage hover:underline font-medium transition-colors decoration-brand-sage/30 hover:decoration-brand-sage'; // Detailed styling
        fragment.appendChild(a);

        // linkedKeywords.add(matchText); // Mark as linked
        lastIndex = matchIndex + matchText.length;
      }

      // Append remaining text
      if (lastIndex < text.length) {
        fragment.appendChild(document.createTextNode(text.substring(lastIndex)));
      }

      // Replace text node with fragment if replacements happened
      if (lastIndex > 0 && node.parentNode) {
        node.parentNode.replaceChild(fragment, node);
      }
    });

    return doc.body.innerHTML;

  }, [post, allPosts, id]);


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

  // SEO Schema (BlogPosting)
  const plainTextExcerpt = post.excerpt || post.content.replace(/<[^>]+>/g, '').substring(0, 160);
  const postUrl = `${window.location.origin}/blog/${post.slug || post.id}`;
  
  const postingSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": post.title,
    "description": plainTextExcerpt,
    "image": "https://i.postimg.cc/y8ZtBqrf/seoi_logo_no_bg.png",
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
        {/* Article Body */}
        <article className="max-w-3xl mx-auto px-6 py-20">
          <div className="mb-10">
            <div className="flex justify-between items-start">
               <Link to="/blog" className="text-sm text-slate-400 hover:text-brand-black mb-6 inline-block transition-colors">← Blog List</Link>
               {subscription.tier === 'ADMIN' && (
                  <button 
                    onClick={() => navigate(`/blog/edit/${post.id}`)}
                    className="text-sm px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-600 font-bold"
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

          {/* Render Sanitized & Linked HTML */}
          <div className="prose prose-lg prose-slate max-w-none hover:prose-a:text-brand-sage prose-img:rounded-xl prose-img:shadow-lg prose-headings:text-brand-black keep-all">
            {parse(processedContent)}
          </div>
        </article>

        {/* Recommended Posts Section */}
        {recommendations.length > 0 && (
          <div className="bg-slate-50 border-t border-slate-100 py-16">
             <div className="max-w-7xl mx-auto px-6">
                <div className="flex flex-col md:flex-row justify-between items-end mb-8 gap-4">
                   <h3 className="text-2xl font-extrabold text-brand-black">
                      함께 읽으면 좋은 글
                   </h3>
                   <span className="text-sm text-slate-500 hidden md:inline-block">AI가 추천하는 연관 콘텐츠</span>
                </div>
                
                {/* Horizontal Scroll on Mobile, Grid on Desktop */}
                <div className="flex overflow-x-auto gap-6 md:grid md:grid-cols-2 lg:grid-cols-3 md:overflow-visible pb-4 md:pb-0 snap-x snap-mandatory scrollbar-hide">
                   {recommendations.map((rec) => (
                      <Link 
                         key={rec.id} 
                         to={`/blog/${rec.slug || rec.id}`} 
                         className="group bg-white rounded-2xl border border-slate-200 p-6 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 min-w-[280px] md:min-w-0 snap-center flex flex-col h-full relative overflow-hidden"
                      >
                         <div className="mb-3 flex justify-between items-start">
                            <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wide ${rec.category === post.category ? 'bg-brand-sage/10 text-brand-sage' : 'bg-slate-100 text-slate-500'}`}>
                               {rec.category || 'Article'}
                            </span>
                            {rec.category !== post.category && (
                               <span className="text-[10px] text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded">Discover</span>
                            )}
                         </div>
                         <h4 className="text-lg font-bold text-slate-800 group-hover:text-brand-black mb-2 line-clamp-2 leading-snug">
                            {rec.title}
                         </h4>
                         <div className="mt-auto pt-4 flex justify-between items-center text-xs text-slate-400 border-t border-slate-50">
                            <span>{new Date(rec.created_at).toLocaleDateString()}</span>
                            <span className="text-slate-300 group-hover:text-brand-sage transition-colors flex items-center gap-1">
                               Read <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                            </span>
                         </div>
                      </Link>
                   ))}
                </div>
             </div>
          </div>
        )}

        {/* CTA */}
        <div className="max-w-3xl mx-auto px-6 pb-20 pt-10">
          <div className="bg-brand-black text-white rounded-2xl p-8 text-center shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-3xl group-hover:bg-brand-sage/20 transition-colors"></div>
            <div className="relative z-10">
               <h3 className="text-xl font-bold mb-3">나만의 콘텐츠를 만들고 싶으신가요?</h3>
               <p className="text-slate-300 mb-6 keep-all text-sm">SEO-i와 함께 당신의 문체로 글을 작성해보세요.</p>
               <Link to="/login" className="inline-block px-6 py-3 bg-white text-brand-black font-bold rounded-full hover:bg-slate-100 transition-colors shadow-lg hover:shadow-xl hover:-translate-y-0.5">
                 무료로 시작하기
               </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
