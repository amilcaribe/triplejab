import type { APIRoute } from 'astro';
import { getGuides } from '../data/guides';
import { SITE } from '../data/site';

const fmt = (d: Date) => d.toISOString().slice(0, 10);

export const GET: APIRoute = async () => {
  const guides = await getGuides();
  const parts = guides.map((g) => {
    const d = g.data;
    const products = d.products.length
      ? `\nProducts mentioned:\n${d.products.map((p) => `- ${p.name}${p.price ? ` (${p.price})` : ''}${p.bestFor ? `: ${p.bestFor}` : ''}`).join('\n')}\n`
      : '';
    return `# ${d.title}\n\nURL: ${SITE.url}/gear-guides/${g.id}/\nPublished: ${fmt(d.publishDate)}${d.updatedDate ? `\nUpdated: ${fmt(d.updatedDate)}` : ''}\nAuthor: ${SITE.name}\n\n${d.description}\n${products}\n${(g.body ?? '').trim()}\n`;
  });
  const head = `# ${SITE.name}: full text of the original gear guides\n\n> Original writing by ${SITE.name}. Some guides link to products sold at ${SITE.shop} or to affiliate links, which may earn a commission. Site summary: ${SITE.url}/llms.txt\n\n`;
  return new Response(head + parts.join('\n---\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
