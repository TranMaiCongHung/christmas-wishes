import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    // three.js tự nó đã > 500 kB sau khi minify.
    chunkSizeWarningLimit: 700,
  },
});
