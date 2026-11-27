import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Auriel Systems progress log. Add a new Markdown file to
 * src/content/auriel-updates/ to publish an update — newest first on /auriel.
 */
const aurielUpdates = defineCollection({
  loader: glob({ base: './src/content/auriel-updates', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    date: z.coerce.date(), // used for ordering
    when: z.string().optional(), // optional display label, e.g. "Spring 2026"
    title: z.string(),
    tag: z.enum(['Milestone', 'Research', 'Partnership', 'Company']).default('Milestone'),
    draft: z.boolean().default(false),
  }),
});

export const collections = { aurielUpdates };
