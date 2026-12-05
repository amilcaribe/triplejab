import { getCollection } from 'astro:content';

/** Published guides only (drafts and "_" files excluded), newest first. */
export async function getGuides() {
  const all = await getCollection('guides', (g) => !g.data.draft && !g.id.startsWith('_'));
  return all.sort((a, b) => b.data.publishDate.getTime() - a.data.publishDate.getTime());
}
