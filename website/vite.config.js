import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  // 5174 keeps clear of the prototype on 5173. allowedHosts lets a temporary tunnel (e.g. Cloudflare quick tunnel) show the local site to someone else.
  server: { port: 5174, allowedHosts: ['.trycloudflare.com', '.lhr.life', '.loca.lt'] },
  preview: { port: 5174 },
});
