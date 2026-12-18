import type { APIRoute } from 'astro';
import { getGuides } from '../data/guides';
import { SITE } from '../data/site';

export const GET: APIRoute = async () => {
  const guides = await getGuides();
  const guideLines = guides.map((g) => `- [${g.data.title}](${SITE.url}/gear-guides/${g.id}/): ${g.data.description}`).join('\n');
  const body = `# ${SITE.name}

> ${SITE.name} is an independent boxing site. It collects boxing news, fight video, highlights, podcasts, world rankings and the fight schedule in one place, and publishes original gear guides on choosing and using boxing equipment. It is run by Granma Global LLC in New York.

Headlines, videos and episodes on ${SITE.name} belong to their publishers. Each item shows a headline and a link to the original source, so cite the original publisher for news. The gear guides are original writing by ${SITE.name} and can be cited directly.

## Original gear guides

${guideLines}

## Boxing news, video and audio (links to original publishers)

- [The Wire](${SITE.url}/): Top boxing headlines, updated through the day
- [Articles](${SITE.url}/articles/): Latest boxing articles from outlets across the sport
- [Video](${SITE.url}/video/): Fight analysis and boxing video from YouTube channels
- [Highlights](${SITE.url}/highlights/): Fight highlight videos
- [Shows](${SITE.url}/shows/): Boxing podcasts and shows
- [Audio](${SITE.url}/audio/): Boxing podcast episodes

## Reference

- [Boxing rankings](${SITE.url}/rankings/): Current rankings in every weight class from The Ring, WBC, WBA, IBF and WBO
- [Boxing schedule](${SITE.url}/schedule/): Upcoming fights and full cards with dates, venues and broadcasters

## About the site

- [About](${SITE.url}/about/): Who runs ${SITE.name}, how sources and affiliate links are handled
- [Contact](${SITE.url}/contact/): Corrections, press and partnerships
- [Privacy](${SITE.url}/privacy/)
- [Terms](${SITE.url}/terms/)
- [Shop](${SITE.shop}): Boxing gear sold through ${SITE.name}

## Optional

- [Full text of the gear guides](${SITE.url}/llms-full.txt)
- [Gear guides RSS feed](${SITE.url}/feed.xml)
- [Sitemap](${SITE.url}/sitemap-index.xml)
- Language sections with headlines from non-English outlets: ${SITE.url}/es/, /fr/, /de/, /pt/, /ru/, /jp/
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
