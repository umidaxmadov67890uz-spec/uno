import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve('src'),
      '@engine': path.resolve('functions/src/game/engine.js'),
      '@shared': path.resolve('functions/src/shared'),
    },
  },
  // (Foydalanuvchi o'zgartirishi saqlandi: build ogohlantirish chegarasi. Avval noto'g'ri joyda — resolve ichida — edi.)
  build: { chunkSizeWarningLimit: 1000 },
  server: { fs: { allow: ['.'] } },
});
