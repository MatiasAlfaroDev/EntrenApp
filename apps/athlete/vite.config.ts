import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base './': served from a subpath on GitHub Pages (/EntrenApp/)
export default defineConfig({
  base: './',
  server: { port: 5173 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Entreno', short_name: 'Entreno', lang: 'es', display: 'standalone', start_url: './', scope: './',
        background_color: '#0c0d0d', theme_color: '#0c0d0d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,woff2,png}'], navigateFallback: 'index.html',
        // the coach console and the old app live under this SW's scope; let their pages load from the network
        navigateFallbackDenylist: [/\/(coach|anterior)(\/|$)/] },
    }),
  ],
});
