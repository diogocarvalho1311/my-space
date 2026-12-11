import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({ plugins: [react(), tailwindcss()],
  // The public showcase always uses fictional read-only data and never calls a personal API.
  define: {'import.meta.env.VITE_PUBLIC_DEMO': JSON.stringify('true')} });
