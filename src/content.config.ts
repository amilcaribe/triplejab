import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    publishDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    heroImage: z.string().optional(),
    draft: z.boolean().default(false),
    products: z
      .array(
        z.object({
          name: z.string(),
          price: z.string().optional(),
          bestFor: z.string().optional(),
          url: z.string().url(),
          // "shop" links go to shop.triplejab.com; "affiliate" links get rel="sponsored"
          kind: z.enum(['shop', 'affiliate']).default('shop'),
        }),
      )
      .default([]),
  }),
});

export const collections = { guides };
