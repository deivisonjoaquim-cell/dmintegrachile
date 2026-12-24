import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'apple-touch-icon.png',
          'favicon-dm-integra.svg',
          'logo-dm-integra.svg',
          'logo-dm-integra-dark.svg',
          'assets/aistudio/logo-dm-integra-emblema-claro_89e6f043.svg',
          'assets/aistudio/logo-dm-integra-emblema-escuro_f9384154.svg',
          'assets/aistudio/logo-dm-integra-completa-clara_c33baf15.png',
          'assets/aistudio/logo-dm-integra-completa-escura_7e8a55ea.png',
          'robots.txt',
          'sitemap.xml',
        ],
        manifest: {
          id: '/',
          name: 'D&M Integra Chile – Relocation & Assessoria',
          short_name: 'D&M Integra',
          description:
            'Assessoria de imigração para brasileiros no Chile: Diagnóstico SERMIG, ferramentas gratuitas, câmbio ao vivo e Portal do Cliente.',
          theme_color: '#0B1628',
          background_color: '#070E1C',
          display: 'standalone',
          orientation: 'portrait-primary',
          lang: 'pt-BR',
          start_url: '/',
          scope: '/',
          categories: ['business', 'lifestyle', 'travel', 'productivity'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Diagnóstico Gratuito',
              short_name: 'Diagnóstico',
              url: '/diagnostico',
            },
            {
              name: 'Ferramentas Chile',
              short_name: 'Ferramentas',
              url: '/ferramentas',
            },
            {
              name: 'Portal do Cliente',
              short_name: 'Portal',
              url: '/acompanhar',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2,ttf,otf}'],
          globIgnores: ['**/*.mp4', '**/*.md'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/uploads\//,
            /^\/assets\/mediapipe\//,
            /^\/sitemap\.xml$/,
            /^\/robots\.txt$/,
            /firebase-messaging-sw\.js$/,
          ],
          runtimeCaching: [
            // 1. Google Fonts stylesheets — instant render offline, refreshes in background
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'dm-google-fonts-stylesheets',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // 2. Google Fonts binary webfonts — immutable, high-priority CacheFirst
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'dm-google-fonts-webfonts',
                expiration: {
                  maxEntries: 40,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // 3. Self-hosted / bundled local font files — CacheFirst
            {
              urlPattern: /\.(?:woff2?|ttf|otf|eot)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'dm-local-fonts-cache',
                expiration: {
                  maxEntries: 30,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // 4. Critical PWA icons, favicons & brand emblems — CacheFirst for zero-flicker offline shell
            {
              urlPattern:
                /\/(?:pwa-.*\.png|apple-touch-icon\.png|favicon.*\.(?:ico|svg|png)|logo-dm-integra.*\.(?:svg|png|webp)|assets\/aistudio\/logo-.*\.(?:svg|png|webp))$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'dm-critical-icons-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // 5. Static UI images (excluding API & user uploads) — StaleWhileRevalidate
            {
              urlPattern: ({ request, url }) =>
                request.destination === 'image' &&
                !url.pathname.startsWith('/api/') &&
                !url.pathname.startsWith('/uploads/'),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'dm-static-images-cache',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // 6. Live exchange rates & Chilean indicators — NetworkFirst with offline fallback
            {
              urlPattern: /\/api\/(exchange-rate|chile-economic-indicators|chile-indicators)/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'dm-live-rates-cache',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 12,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Restringe polyfills Node apenas ao necessário pelo @react-pdf/renderer (carregado sob demanda)
      nodePolyfills({
        include: ['buffer', 'stream', 'util', 'process', 'events'],
        globals: {
          Buffer: true,
          global: false,
          process: true,
        },
        protocolImports: true,
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      alias: {
        '@': path.resolve(__dirname, '.'),
        react: path.resolve(__dirname, 'node_modules/react'),
        'react-dom': path.resolve(__dirname, 'node_modules/react-dom'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'motion/react',
        'recharts',
        'lucide-react',
        'leaflet',
      ],
    },
    build: {
      target: 'es2020',
      cssCodeSplit: true,
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vite-preload',
                test: /preload-helper/,
                priority: 60,
              },
              {
                name: 'vendor-polyfills',
                test: /node_modules\/(buffer|process|stream-browserify|readable-stream|events|util|safe-buffer|ieee754|base64-js|inherits|string_decoder|isarray|core-util-is|vite-plugin-node-polyfills)\//,
                priority: 50,
              },
              {
                name: 'vendor-react',
                test: /node_modules\/(react|react-dom|scheduler)\//,
                priority: 40,
              },
              {
                name: 'vendor-firebase',
                test: /node_modules\/(firebase|@firebase)\//,
                priority: 35,
              },
              {
                name: 'vendor-pdf-kit',
                test: /node_modules\/pdfkit\//,
                priority: 38,
              },
              {
                name: 'vendor-pdf-fontkit',
                test: /node_modules\/(fontkit|linebreak|restructure|brotli|unicode-properties|unicode-trie|dfa|tiny-inflate|png-js|crypto-js|browserify-zlib|pako)\//,
                priority: 37,
              },
              {
                name: 'vendor-pdf-yoga',
                test: /node_modules\/yoga-layout\//,
                priority: 36,
              },
              {
                name: 'vendor-pdf-react',
                test: /node_modules\/@react-pdf\//,
                priority: 35,
              },
              {
                name: 'vendor-jspdf',
                test: /node_modules\/(jspdf|html2canvas|fflate|canvg)\//,
                priority: 33,
              },
              {
                name: 'vendor-charts',
                test: /node_modules\/(recharts|d3-[^/]+|victory-vendor)\//,
                priority: 30,
              },
              {
                name: 'vendor-motion',
                test: /node_modules\/(motion|framer-motion)\//,
                priority: 30,
              },
              {
                name: 'vendor-maps',
                test: /node_modules\/(leaflet|@vis\.gl\/react-google-maps)\//,
                priority: 30,
              },
              {
                name: 'vendor-mediapipe',
                test: /node_modules\/@mediapipe\//,
                priority: 30,
              },
              {
                name: 'vendor-icons',
                test: /node_modules\/lucide-react\//,
                priority: 25,
              },
            ],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
