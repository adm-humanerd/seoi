import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env regardless of the `VITE_` prefix.
  const env = loadEnv(mode, '.', '');

  return {
    plugins: [
      react(),
      {
        name: 'build-404-for-spa',
        closeBundle() {
          try {
            const distDir = path.resolve(__dirname, 'dist');
            const indexHtml = path.join(distDir, 'index.html');
            const fourOhFourHtml = path.join(distDir, '404.html');
            
            if (fs.existsSync(indexHtml)) {
              fs.copyFileSync(indexHtml, fourOhFourHtml);
              console.log('✅ SPA Fallback: Generated 404.html from index.html');
            }
          } catch (e) {
            console.error('Failed to generate 404.html:', e);
          }
        }
      }
    ],
    define: {
      // 'process.env' 전체를 객체로 치환하되, 내부 값은 반드시 JSON.stringify로 감싸야 
      // 코드 내에서 변수가 아닌 문자열 값으로 인식됩니다.
      'process.env': JSON.stringify({
        API_KEY: env.API_KEY,
        SUPABASE_URL: env.SUPABASE_URL,
        SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY,
        PADDLE_CLIENT_TOKEN: env.PADDLE_CLIENT_TOKEN
      })
    },
    build: {
      outDir: 'dist',
    }
  };
});