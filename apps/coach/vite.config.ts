import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './': served from a subpath on GitHub Pages (/EntrenApp/coach/)
export default defineConfig({ base: './', server: { port: 5174 }, plugins: [react()] });
