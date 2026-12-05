# TripleJab — www.triplejab.com

Boxing news, video and podcast directory built with Astro 5 and Tailwind CSS v4. Companion store: shop.triplejab.com.

## How it works

- `src/data/sources.json` lists every article, YouTube and podcast feed.
- `scripts/fetch-feeds.ts` downloads them all and writes `src/data/feed-cache.json`. It runs automatically before every build (`prebuild`) and every 10 minutes via GitHub Actions (`.github/workflows/refresh-feeds.yml`). A feed that fails only logs a warning and keeps its last saved items.
- The site is fully static: `npm run build` outputs to `dist/`.

## Editing content

| To change | Edit |
|---|---|
| Feeds | `src/data/sources.json` |
| Non-boxing keyword filter | `src/data/filters.ts` |
| Shop products in the gear row | `src/data/gear.ts` |
| Pinned "Featured Breakdown" on the home page | `FEATURED` in `src/data/site.ts` |
| Gear guides | Markdown files in `src/content/guides/` (copy `_template.md`, set `draft: false`) |

## Settings

- `PUBLIC_NEWSLETTER_ENDPOINT` (environment variable in Vercel): form address for the newsletter signup. Leave unset to hide the signup box.
- `DEPLOY_HOOK_URL` (optional GitHub repo secret): only needed if the host isn't connected to this repo.

## Local development

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # fetches feeds, then builds
```
