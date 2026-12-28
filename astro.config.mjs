import { pageLinks } from './scripts/pages/paths.mjs';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Use the same origin for lessons, downloadable editions and the audio API in development.
export default defineConfig({
  integrations: [
    react(),
    {
      name: 'library-development',
      hooks: {
        'astro:config:setup': ({ command }) => {
          if (command === 'dev' || command === 'preview')
            throw Error('Для просмотра изданий используйте npm run dev или npm run preview.');
        },
      },
    },
  ],
  base: process.env.PUBLIC_PAGES_BASE || '/',
  vite: { plugins: process.env.PUBLIC_PAGES_BASE ? [pageLinks()] : [] },
  output: 'static',
  outDir: './.work/press-build',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
});
