import type { APIRoute } from 'astro';
import { getGuides } from '../data/guides';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = async () => {
  const guides = await getGuides();
  const site = 'https://www.triplejab.com';
  const items = guides
    .map((g) => `<item><title>${esc(g.data.title)}</title><link>${site}/gear-guides/${g.id}/</link><guid>${site}/gear-guides/${g.id}/</guid><pubDate>${(g.data.updatedDate ?? g.data.publishDate).toUTCString()}</pubDate><description>${esc(g.data.description)}</description></item>`)
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>TripleJab Gear Guides</title><link>${site}/gear-guides/</link><description>Honest buyer's guides to boxing gloves, hand wraps, headgear and training gear.</description><language>en-us</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
