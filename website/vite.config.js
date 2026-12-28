import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  // Lets a temporary tunnel (e.g. Cloudflare quick tunnel) show the local demo to someone else.
  server: { allowedHosts: ['.trycloudflare.com', '.lhr.life', '.loca.lt'] },
});
