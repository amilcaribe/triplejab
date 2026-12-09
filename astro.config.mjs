import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

const built = new Date();

export default defineConfig({
  site: 'https://www.triplejab.com',
  redirects: { '/ES': '/es', '/FR': '/fr', '/RU': '/ru', '/JP': '/jp', '/PT': '/pt', '/DE': '/de' },
  integrations: [
    sitemap({
      filter: (page) => !/\/404\/?$/.test(page),
      lastmod: built,
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en', es: 'es', fr: 'fr', ru: 'ru', jp: 'ja', pt: 'pt', de: 'de' },
      },
      serialize(item) {
        const u = new URL(item.url).pathname;
        if (u === '/') return { ...item, changefreq: 'hourly', priority: 1.0 };
        if (/^\/(articles|video|highlights|schedule|es|fr|ru|jp|pt|de)\/$/.test(u)) return { ...item, changefreq: 'hourly', priority: 0.8 };
        if (/^\/(audio|rankings)\/$/.test(u)) return { ...item, changefreq: 'daily', priority: 0.7 };
        if (u.startsWith('/gear-guides/')) return { ...item, changefreq: 'weekly', priority: 0.7 };
        if (u === '/privacy/') return { ...item, changefreq: 'yearly', priority: 0.1 };
        return item;
      },
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
