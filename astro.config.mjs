import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://www.triplejab.com',
  redirects: { '/ES': '/es', '/FR': '/fr', '/RU': '/ru', '/JP': '/jp', '/PT': '/pt', '/DE': '/de' },
  integrations: [sitemap()],
  vite: { plugins: [tailwindcss()] },
});
