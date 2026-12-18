import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { readdirSync, readFileSync } from 'node:fs';

// Real last-modified dates for the gear guides (taken from their front matter) so the sitemap doesn't claim everything changed on every build.
const guideDates = {};
for (const f of readdirSync('./src/content/guides')) {
  if (!f.endsWith('.md') || f.startsWith('_')) continue;
  const fm = readFileSync(`./src/content/guides/${f}`, 'utf8');
  const d = fm.match(/^updatedDate:\s*['"]?([\d-]+)/m)?.[1] ?? fm.match(/^publishDate:\s*['"]?([\d-]+)/m)?.[1];
  if (d) guideDates[f.replace(/\.md$/, '')] = new Date(d);
}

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
        const g = u.match(/^\/gear-guides\/([^/]+)\/$/)?.[1];
        if (g && guideDates[g]) return { ...item, lastmod: guideDates[g].toISOString(), changefreq: 'monthly', priority: 0.8 };
        if (u.startsWith('/gear-guides/')) return { ...item, changefreq: 'weekly', priority: 0.7 };
        if (u === '/privacy/') return { ...item, changefreq: 'yearly', priority: 0.1 };
        return item;
      },
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
