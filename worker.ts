
interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
}

// Fallback credentials (must match what is used in client if env is missing)
const FALLBACK_SUPABASE_URL = 'https://ulrtrahqcfzwmucijdpd.supabase.co';
const FALLBACK_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVscnRyYWhxY2Z6d211Y2lqZHBkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM5MDU0MDQsImV4cCI6MjA3OTQ4MTQwNH0.i9gm-alC_hQZIlv88TAOCc5XV_phZAbn58MmkUXY3Zo';

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    const url = new URL(request.url);

    // --- 0. API PROXY HANDLER (Added) ---
    // Maps /api/v1/* -> Supabase Edge Functions
    // Example: https://seo-i.com/api/v1/generate-content -> https://[project].supabase.co/functions/v1/generate-content
    if (url.pathname.startsWith('/api/v1/')) {
      const sbUrl = env.SUPABASE_URL || FALLBACK_SUPABASE_URL;
      
      // Extract the function name (remove /api/v1/)
      const functionName = url.pathname.replace('/api/v1/', '');
      
      // Construct target URL (Supabase Edge Function)
      const targetUrl = `${sbUrl}/functions/v1/${functionName}${url.search}`;

      // Create proxy request
      const proxyRequest = new Request(targetUrl, {
        method: request.method,
        headers: request.headers, // Forward all headers (Authorization, Content-Type, etc.)
        body: request.body
      });

      // Remove 'Host' header to prevent routing issues at Supabase
      proxyRequest.headers.delete('Host');

      try {
        const response = await fetch(proxyRequest);
        
        // Pass the response back to the client
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers
        });
      } catch (e: any) {
        return new Response(JSON.stringify({ error: 'API Gateway Error', details: e.message }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    // 1. Robots.txt Handler (Standardized for Search=Yes, AI-Train=No)
    if (url.pathname === '/robots.txt') {
      const baseUrl = 'https://seo-i.com';
      const robotsTxt = `User-agent: *
Allow: /

# Google Search - Allowed
User-agent: Googlebot
Allow: /

# --- AI Training Block List ---
# Google-Extended (Prevents Bard/Gemini training)
User-agent: Google-Extended
Disallow: /

# GPTBot (Prevents ChatGPT training)
User-agent: GPTBot
Disallow: /

# Common Crawl (Used by many LLMs for training)
User-agent: CCBot
Disallow: /

# Anthropic (Claude)
User-agent: anthropic-ai
Disallow: /

# Omgili (Social media mining)
User-agent: Omgilibot
Disallow: /

# Facebook AI
User-agent: FacebookBot
Disallow: /

Sitemap: ${baseUrl}/sitemap.xml`;

      return new Response(robotsTxt, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600'
        }
      });
    }

    // 2. Sitemap Handler
    if (url.pathname === '/sitemap.xml') {
      const baseUrl = 'https://seo-i.com';
      const sbUrl = env.SUPABASE_URL || FALLBACK_SUPABASE_URL;
      const sbKey = env.SUPABASE_ANON_KEY || FALLBACK_SUPABASE_ANON_KEY;

      let postsXml = '';
      try {
        const response = await fetch(`${sbUrl}/rest/v1/posts?select=slug,id,updated_at&order=created_at.desc`, {
          headers: {
            'apikey': sbKey,
            'Authorization': `Bearer ${sbKey}`
          }
        });
        
        if (response.ok) {
          const posts: any[] = await response.json();
          postsXml = posts.map(post => `
  <url>
    <loc>${baseUrl}/blog/${post.slug || post.id}</loc>
    <lastmod>${post.updated_at || new Date().toISOString()}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`).join('');
        }
      } catch (e) {
        console.error('Failed to fetch posts for sitemap', e);
      }

      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${baseUrl}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>${baseUrl}/features</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${baseUrl}/pricing</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>${baseUrl}/blog</loc><changefreq>daily</changefreq><priority>0.9</priority></url>
  <url><loc>${baseUrl}/login</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>
  <url><loc>${baseUrl}/changelog</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>
  ${postsXml}
</urlset>`;

      return new Response(sitemap, {
        headers: {
          'Content-Type': 'application/xml',
          'Cache-Control': 'public, max-age=3600'
        }
      });
    }

    // 3. Static Asset Handler
    if (url.pathname.includes('.')) {
      return env.ASSETS.fetch(request);
    }

    // 4. Page Route Handler
    const response = await env.ASSETS.fetch(request);

    // 5. SPA Fallback
    if (response.status === 404) {
      const indexRequest = new Request(new URL('/index.html', url.origin), {
        ...request,
        method: 'GET'
      });
      return env.ASSETS.fetch(indexRequest);
    }

    return response;
  },
};
