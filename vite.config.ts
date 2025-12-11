import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env regardless of the `VITE_` prefix.
  const env = loadEnv(mode, '.', '');

  return {
    // 절대 경로를 사용하여 하위 라우트(/blog/new 등)에서도 자산을 올바르게 로드하도록 함
    base: '/',
    plugins: [
      react(),
    ],
    define: {
      // 'process.env' 전체를 객체로 치환하되, 내부 값은 반드시 JSON.stringify로 감싸야 
      // 코드 내에서 변수가 아닌 문자열 값으로 인식됩니다.
      'process.env': JSON.stringify({
        // Fix: Explicitly map API_KEY so it's accessible as process.env.API_KEY in the app
        API_KEY: env.API_KEY || env.VITE_API_KEY || env.GOOGLE_API_KEY || env.GEMINI_API_KEY || '',
        YOUTUBE_API_KEY: env.YOUTUBE_API_KEY || env.VITE_YOUTUBE_API_KEY || '',
        SUPABASE_URL: env.SUPABASE_URL || env.VITE_SUPABASE_URL || '',
        SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '',
        PADDLE_CLIENT_TOKEN: env.PADDLE_CLIENT_TOKEN || env.VITE_PADDLE_CLIENT_TOKEN || '',
        POSTHOG_KEY: env.POSTHOG_KEY || env.VITE_POSTHOG_KEY || '',
        POSTHOG_HOST: env.POSTHOG_HOST || env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com'
      })
    },
    build: {
      outDir: 'dist',
      // rollupOptions에서 external 설정을 제거하여 모든 의존성을 번들링에 포함시킵니다.
      rollupOptions: {
        output: {
          manualChunks: {
            // 번들 사이즈 최적화를 위해 벤더 청크 분리
            vendor: ['react', 'react-dom', 'react-router-dom'],
            tiptap: ['@tiptap/react', '@tiptap/starter-kit', '@tiptap/core'],
            supabase: ['@supabase/supabase-js'],
            analytics: ['posthog-js']
          }
        }
      }
    }
  };
});