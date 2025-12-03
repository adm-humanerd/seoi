
interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    const url = new URL(request.url);

    // 1. Sitemap Handler
    if (url.pathname === '/sitemap.xml') {
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://seo-i.app/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>
  <url><loc>https://seo-i.app/features</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>https://seo-i.app/pricing</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>
  <url><loc>https://seo-i.app/blog</loc><changefreq>daily</changefreq><priority>0.9</priority></url>
  <url><loc>https://seo-i.app/login</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>
</urlset>`;
      return new Response(sitemap, {
        headers: {
          'Content-Type': 'application/xml',
          'Cache-Control': 'public, max-age=3600'
        }
      });
    }

    // 2. Static Asset Handler
    // 정적 자산 요청이므로 그대로 통과시킵니다.
    // (SPA 라우트에는 보통 점(.)이 포함되지 않는다고 가정)
    if (url.pathname.includes('.')) {
      return env.ASSETS.fetch(request);
    }

    // 3. Page Route Handler
    // 먼저 실제 해당 경로에 파일이 존재하는지 시도합니다.
    const response = await env.ASSETS.fetch(request);

    // 4. SPA Fallback
    // 파일이 존재하지 않는 경우(404) -> index.html을 반환하여 SPA 라우팅 활성화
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
