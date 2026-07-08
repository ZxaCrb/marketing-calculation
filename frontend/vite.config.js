import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/marketing/',
  plugins: [react()],
  build: {
    target: 'esnext'
  },
  define: {
    'process.env': '{}'
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true
      }
    }
  }
});
