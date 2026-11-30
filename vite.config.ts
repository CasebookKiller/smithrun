import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base — путь GitHub Pages: https://<user>.github.io/smithrun/
export default defineConfig({
  base: '/smithrun/',
  plugins: [react()],
  // Свой порт, чтобы не пересекаться с wetothemoon-electron (5173).
  server: { port: 5175, strictPort: true },
});
