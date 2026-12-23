import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    categories: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    permalink: z.string(),
    legacySource: z.string().optional(),
    draft: z.boolean().default(false),
    cover: z.string().optional(),
    demoUrl: z.string().optional(),
    demoTitle: z.string().optional(),
  }),
});

export const collections = { posts };
