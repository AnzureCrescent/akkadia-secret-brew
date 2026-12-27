import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { parse } from 'yaml';

const text = z.string().trim().min(1);

/** The DM-only side of the Night City map (see the header of each file in src/content/cyberpunk/night-city/). */
const spot = z.tuple([z.number(), z.number()]);
const cityList = (name: string) =>
	file(`./src/content/cyberpunk/night-city/${name}.yaml`, {
		parser: (raw) => (parse(raw) ?? []).map((entry: Record<string, unknown>, i: number) => ({ ...entry, id: String(i) })),
	});
const cityPin = { name: text, kind: text, in: text.optional(), gang: text.optional(), short: text.optional() };

/** Stat blocks: one YAML file per source (see the header of src/content/dnd/statblocks/srd.yaml). */
const entries = z.array(z.strictObject({ name: text, text })).min(1).optional();
const statblock = z.strictObject({
	name: text,
	group: text.optional(),
	type: text,
	ac: text,
	hp: text,
	speed: text,
	scores: z.array(z.number().int().min(0).max(40)).length(6),
	saves: text.optional(),
	skills: text.optional(),
	vulnerable: text.optional(),
	resist: text.optional(),
	immune: text.optional(),
	condition_immune: text.optional(),
	senses: text,
	languages: text,
	challenge: text,
	xp: z.number().int().min(0).optional(),
	traits: entries,
	actions: entries,
	reactions: entries,
	legendary_intro: text.optional(),
	legendary: entries,
	about: text.optional(),
	variants: entries,
});

export const collections = {
	dndStatblocks: defineCollection({
		loader: glob({ pattern: '*.yaml', base: './src/content/dnd/statblocks' }),
		schema: z.strictObject({ source: text, srd: z.boolean().default(false), statblocks: z.array(statblock) }),
	}),
	citySecrets: defineCollection({ loader: cityList('secrets'), schema: z.object({ about: text, secret: text }) }),
	cityHidden: defineCollection({
		loader: cityList('hidden'),
		schema: z.discriminatedUnion('type', [
			z.object({ type: z.literal('gang'), name: text, color: z.string().regex(/^#[0-9a-f]{6}$/i), turf: z.array(z.array(spot).min(3)).min(1), short: text.optional() }),
			z.object({ type: z.literal('place'), ...cityPin, at: spot }),
			z.object({ type: z.literal('person'), ...cityPin, at: spot.optional(), place: text.optional() }),
		]),
	}),
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema({ extend: z.object({ srd: z.boolean().default(false) }) }) }),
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
