import { defineConfig } from 'vite';

// Relative base so the build works at any path (GitHub Pages serves it under /TourYourVoice/).
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
  },
});
