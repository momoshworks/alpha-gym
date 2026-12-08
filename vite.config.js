import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        memberships: resolve(import.meta.dirname, 'memberships/index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
        ads: resolve(import.meta.dirname, 'ads/index.html'),
      },
    },
  },
});
