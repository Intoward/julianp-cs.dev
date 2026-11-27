// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://julianp-cs.dev',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  integrations: [mdx(), sitemap()],
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  image: {
    // Astro/sharp strips EXIF/GPS metadata from every generated image by default.
    responsiveStyles: true,
  },
  vite: {
    build: { assetsInlineLimit: 2048 },
  },
});
