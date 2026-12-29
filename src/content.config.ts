import { defineCollection } from 'astro:content';
import { file as astroFile, glob } from 'astro/loaders';
import type { Loader } from 'astro/loaders';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { parse } from 'yaml';
import { readFile } from 'node:fs/promises';

/**
 * Astro's file() loader, for a YAML list. Astro's own only logs a file it can't read, and the site gets
 * published with that list empty. This one reads it first and stops the build, saying which file and line.
 */
function file(path: string, options?: { parser: (raw: string) => Record<string, unknown>[] }): Loader {
	const inner = options ? astroFile(path, options) : astroFile(path);
	return {
		...inner,
		load: async (context) => {
			try {
				const list = (options?.parser ?? parse)(await readFile(new URL(path, context.config.root), 'utf-8'));
				if (!Array.isArray(list)) throw new Error('it should be a list, with a - before each entry.');
			} catch (error) {
				throw new Error(`${path} can't be read: ${error instanceof Error ? error.message : error}`);
			}
			await inner.load(context);
		},
	};
}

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

/** The races of the NPC picker (see the header of src/content/dnd/npc-races.yaml). */
const score = z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']);
const npcRace = z.strictObject({
	name: text,
	as: text.optional(),
	type: z.enum(['undead']).optional(),
	scores: z.partialRecord(score, z.number().int()).default({}),
	choose: z.strictObject({ add: z.number().int(), from: z.array(score).min(2) }).optional(),
	size: z.enum(['Tiny', 'Small', 'Medium', 'Large']).optional(),
	speed: text.optional(),
	natural: z.number().int().min(1).optional(),
	senses: z.record(z.string(), z.number().int()).default({}),
	senses_text: text.optional(),
	languages: z.array(text).default([]),
	languages_text: text.optional(),
	resist: z.array(text).default([]),
	immune: z.array(text).default([]),
	vulnerable: z.array(text).default([]),
	condition_immune: z.array(text).default([]),
	skills: z.array(text).default([]),
	pick_skills: z.number().int().optional(),
	ancestry: z.boolean().default(false),
	traits: z.array(z.strictObject({ name: text, text })).default([]),
	actions: z.array(z.strictObject({ name: text, text })).default([]),
});

export const collections = {
	npcRaces: defineCollection({
		loader: file('./src/content/dnd/npc-races.yaml', {
			parser: (raw) => (parse(raw) ?? []).map((race: Record<string, unknown>) => ({ ...race, id: String(race.name) })),
		}),
		schema: npcRace.extend({ id: text }).transform(({ id, ...race }) => race),
	}),
	dndStatblocks: defineCollection({
		loader: glob({ pattern: '*.yaml', base: './src/content/dnd/statblocks' }),
		schema: z.strictObject({ source: text, srd: z.boolean().default(false), statblocks: z.array(statblock) }),
	}),
	/** src/content/cyberpunk/npcs.yaml (see its header): the sheets NpcSheet.astro shows. */
	cpNpcs: defineCollection({
		loader: file('./src/content/cyberpunk/npcs.yaml', {
			parser: (raw) => (parse(raw) ?? []).map((npc: Record<string, unknown>) => ({ ...npc, id: String(npc.name) })),
		}),
		schema: z.strictObject({
			id: text,
			name: text,
			level: text,
			role: text.optional(),
			hp: z.number().int().positive(),
			stats: z.array(z.union([z.number().int(), text])).length(9),
			death: z.number().int().positive(),
			attacks: z.array(z.strictObject({ name: text, skill: text, base: z.number().int(), rof: z.number().int(), dmg: text })).default([]),
			head: z.strictObject({ armor: text, sp: z.number().int() }).optional(),
			body: z.strictObject({ armor: text, sp: z.number().int() }).optional(),
			skills: text,
			gear: text.optional(),
			cyberware: text.optional(),
			notes: z.array(text).optional(),
		}),
	}),
	/** src/content/cyberpunk/npc-drones.yaml (see its header): the sheets DroneSheet.astro shows. */
	cpNpcDrones: defineCollection({
		loader: file('./src/content/cyberpunk/npc-drones.yaml', {
			parser: (raw) => (parse(raw) ?? []).map((drone: Record<string, unknown>) => ({ ...drone, id: String(drone.name) })),
		}),
		schema: z.strictObject({
			id: text,
			name: text,
			worth: z.number().int().positive().optional(),
			note: text.optional(),
			rows: z.array(z.record(z.string(), z.union([z.number(), text]))).min(1),
			upgrades: z.array(z.strictObject({ name: text, text })).min(1),
			weapons: z.array(z.strictObject({ name: text, skill: text, damage: text, rof: z.number().int(), ammo: z.union([z.number(), text]), quality: text })).min(1),
		}),
	}),
	citySecrets: defineCollection({ loader: cityList('secrets'), schema: z.object({ about: text, secret: text }) }),
	cityMarkets: defineCollection({
		loader: cityList('markets'),
		schema: z.object({ market: text, spots: z.array(z.strictObject({ at: spot, in: text, where: text })).min(1) }),
	}),
	cityHidden: defineCollection({
		loader: cityList('hidden'),
		schema: z.discriminatedUnion('type', [
			z.object({ type: z.literal('gang'), name: text, color: z.string().regex(/^#[0-9a-f]{6}$/i), turf: z.array(z.array(spot).min(3)).min(1), short: text.optional() }),
			z.object({ type: z.literal('place'), ...cityPin, at: spot, group: text.optional(), sub: text.optional() }),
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
