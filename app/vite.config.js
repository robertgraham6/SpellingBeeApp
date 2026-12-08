import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const hasAppEnv = ['.env', '.env.local', '.env.production'].some((file) =>
  fs.existsSync(path.resolve(__dirname, file))
);

export default defineConfig({
  // Read .env from app/ if present, otherwise read from the project root (next to .env.example)
  envDir: hasAppEnv ? '.' : '..',
  plugins: [react()],
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1100,
    rollupOptions: {
      output: {
        manualChunks: {
          // Split large libraries into separate chunks so the main
          // app bundle stays small and they can be cached independently.
          'exceljs':  ['exceljs'],
          'supabase': ['@supabase/supabase-js'],
          'router':   ['react-router-dom'],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: true,
  },
});
