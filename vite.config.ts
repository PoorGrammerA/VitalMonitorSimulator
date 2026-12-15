import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    open: false,
    allowedHosts: ['.trycloudflare.com', 'vital.limecolor.com', '.limecolor.com'],
  },
  preview: {
    host: true,
    port: 5173,
    allowedHosts: ['.trycloudflare.com', 'vital.limecolor.com', '.limecolor.com'],
  },
});
