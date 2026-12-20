import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    // No proxy: raw direct connection to local provider, bypass CORS intermediaries
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
