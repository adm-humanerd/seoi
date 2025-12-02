
// Hardcoded Supabase credentials for Worker context (where env vars might be restricted)
const SUPABASE_URL = 'https://ulrtrahqcfzwmucijdpd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVscnRyYWhxY2Z6d211Y2lqZHBkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM5MDU0MDQsImV4cCI6MjA3OTQ4MTQwNH0.i9gm-alC_hQZIlv88TAOCc5XV_phZAbn58MmkUXY3Zo';

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    const url = new URL(request.url);

    // --- 1. Robots.txt Generation ---
    if (url.pathname === '/robots.txt') {
      return new Response(`User-agent: *
Allow: /
Sitemap: ${url.origin}/sitemap.xml`, {
        headers: { 'Content-Type': 'text/plain' }
      });
    }

    // --- 2. Dynamic Sitemap Generation ---
    if (url.pathname === '/sitemap.xml') {
      const baseUrl = url.origin;
      const staticRoutes = ['', '/features', '/pricing', '/blog', '/login', '/terms', '/privacy'];
      
      let sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`;

      // A. Static Routes
      staticRoutes.forEach(route => {
        const priority = route === '' ? '1.0' : '0.8';
        sitemap += `
  <url>
    <loc>${baseUrl}${route}</loc>
    <changefreq>weekly</changefreq>
    <priority>${priority}</priority>
  </url>`;
      });

      // B. Dynamic Blog Posts
      try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/posts?select=id,slug,updated_at,created_at`, {
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
          }
        });
        
        if (response.ok) {
          const posts: any[] = await response.json();
          posts.forEach(post => {
            const slug = post.slug || post.id;
            const date = post.updated_at || post.created_at;
            sitemap += `
  <url>
    <loc>${baseUrl}/blog/${slug}</loc>
    <lastmod>${new Date(date).toISOString().split('T')[0]}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`;
          });
        }
      } catch (e) {
        console.error('Failed to fetch blog posts for sitemap', e);
      }

      sitemap += `
</urlset>`;

      return new Response(sitemap, {
        headers: {
          'Content-Type': 'application/xml',
          'Cache-Control': 'public, max-age=3600'
        }
      });
    }

    // --- 3. Static Asset Handling ---
    // 1. 파일 확장자가 있는 경우 (.css, .js, .png 등) 정적 자산으로 처리
    if (url.pathname.includes('.')) {
      return env.ASSETS.fetch(request);
    }

    // --- 4. SPA Routing (Rewrite to index.html) ---
    // 2. 그 외 경로는 먼저 자산 존재 여부 확인
    const response = await env.ASSETS.fetch(request);

    // 3. 404인 경우 index.html 반환 (SPA 라우팅)
    if (response.status === 404) {
      const indexRequest = new Request(new URL('/index.html', url.origin), {
        ...request,
        method: 'GET'
      });
      return env.ASSETS.fetch(indexRequest);
    }

    // 파일이 존재하면(200 OK) 그대로 반환
    return response;
  },
};
