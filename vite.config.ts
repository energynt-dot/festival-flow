import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';

// `--mode preview` makes one self-contained HTML file with no service worker, for a quick look.
// The normal build is the installable, offline app. Relative `base` lets it run from any folder.
export default defineConfig(({ mode }) => ({
  base: './',
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist' },
  define: { __PREVIEW__: JSON.stringify(mode === 'preview') },
  plugins: [
    react(),
    tailwindcss(),
    mode === 'preview'
      ? viteSingleFile()
      : VitePWA({
          registerType: 'autoUpdate',
          includeAssets: ['icon.svg', 'apple-touch-icon.png'],
          workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,webmanifest}'] },
          manifest: {
            name: 'Where You Going to Be',
            short_name: 'Where You',
            description: 'Pick venues with your crew, see the day on a map and check the walk. Works offline.',
            theme_color: '#b3123f',
            background_color: '#000000',
            display: 'standalone',
            start_url: './',
            scope: './',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
        }),
  ],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
}));
