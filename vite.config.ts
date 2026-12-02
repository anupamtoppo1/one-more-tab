import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const here = process.cwd();

export default defineConfig({
  // Relative base so the built site works at public_html/, in a subfolder,
  // and when opened from a local static server. No absolute root paths.
  base: './',
  build: {
    target: 'es2019',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        index: resolve(here, 'index.html'),
        browse: resolve(here, 'browse.html'),
        categories: resolve(here, 'categories.html'),
        today: resolve(here, 'today.html'),
        shelf: resolve(here, 'shelf.html'),
        about: resolve(here, 'about.html'),
        report: resolve(here, 'report.html'),
        notfound: resolve(here, '404.html'),
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
