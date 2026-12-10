import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base — путь GitHub Pages: https://<user>.github.io/smithrun/
// Для своего домена собираем с SITE_BASE=/ (smthrun.ru), Pages не ломается.
export default defineConfig({
  base: process.env.SITE_BASE ?? '/smithrun/',
  plugins: [react()],
  // Свой порт, чтобы не пересекаться с wetothemoon-electron (5173).
  server: { port: 5175, strictPort: true },
});
