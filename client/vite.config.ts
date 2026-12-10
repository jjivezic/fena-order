import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * The client always calls `/api` (see `src/shared/api/http.ts`), so this proxy is the
 * only place that knows where the API actually runs. Set `VITE_API_TARGET` when
 * the server `PORT` is not 3000 — the app code never changes.
 */
export default defineConfig(({ mode }) => {
  // `'.'` is the project root; avoids depending on Node globals in a browser tsconfig.
  const env = loadEnv(mode, '.', 'VITE_');

  return {
    plugins: [
      // React Compiler auto-memoizes components and hooks, so `useMemo` /
      // `useCallback` are only needed where the compiler bails out.
      react({ babel: { plugins: [['babel-plugin-react-compiler', { target: '19' }]] } }),
    ],
    resolve: {
      alias: { '@': new URL('./src', import.meta.url).pathname },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
    },
    server: {
      port: Number(env.VITE_PORT) || 5173,
      proxy: {
        '/api': {
          target: env.VITE_API_TARGET || 'http://127.0.0.1:3000',
          changeOrigin: true,
        },
      },
    },
  };
});
