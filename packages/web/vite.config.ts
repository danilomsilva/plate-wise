/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [react(), tailwindcss(), tsconfigPaths()],
  // One root .env serves both packages (see .env.example); Vite's default
  // envDir is the package dir, which has none.
  envDir: '../..',
  server: {
    // VITE_USE_MOCKS=0 → every /api call falls through MSW to the real API.
    // Fastify has no /api prefix, so strip it here (prod ingress is a B9 task).
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, ''),
      },
      // Convenience: open http://localhost:5173/health in a browser to hit the
      // API's unprefixed liveness route without the SPA router swallowing it.
      '/health': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
