interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    const url = new URL(request.url);

    // 1. 파일 확장자가 있는 경우 (.css, .js, .png 등)
    // 정적 자산 요청이므로 그대로 통과시킵니다.
    // (SPA 라우트에는 보통 점(.)이 포함되지 않는다고 가정)
    if (url.pathname.includes('.')) {
      return env.ASSETS.fetch(request);
    }

    // 2. 그 외 경로 (루트 '/' 또는 '/blog', '/app' 등 페이지 경로)
    // 먼저 실제 해당 경로에 파일이 존재하는지 시도합니다.
    const response = await env.ASSETS.fetch(request);

    // 3. 파일이 존재하지 않는 경우(404) -> index.html을 반환하여 SPA 라우팅 활성화
    // 브라우저 URL은 변경되지 않으면서(Rewrite) 내용은 index.html이 렌더링됩니다.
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