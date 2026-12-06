import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 100% Static Frontend Configuration (Hardened for Netlify, Cloudflare Pages & Nginx)
export default defineConfig({
  plugins: [react()],
  build: {
    sourcemap: false,
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
});
