import { defineCollection } from 'astro:content';
import { file } from 'astro/loaders';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { parse } from 'yaml';

const text = z.string().trim().min(1);

export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
	updates: defineCollection({
		loader: file('./src/content/updates.yaml', {
			parser: (raw) => (parse(raw) ?? []).map((entry: Record<string, unknown>, i: number) => ({ id: String(i), ...entry })),
		}),
		schema: z.object({
			date: z.coerce.date(),
			system: z.enum(['dnd', 'cyberpunk']),
			title: text,
			note: text,
			link: text,
		}),
	}),
};
