import { ADSENSE_CLIENT } from '../data/site';

// Google AdSense requires /ads.txt on the site root. Empty until a publisher ID is set in src/data/site.ts.
export function GET() {
  const pub = ADSENSE_CLIENT.replace(/^ca-/, '');
  const body = pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : '';
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
