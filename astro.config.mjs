// @ts-check
import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { satteri } from '@astrojs/markdown-satteri';
import { baseLinks } from './src/lib/base-links.mjs';

// On your computer these are empty, so the site runs at http://localhost:4321/.
// The GitHub Pages workflow (.github/workflows/deploy.yml) fills them in.
const site = process.env.SITE_URL || undefined;
const base = process.env.SITE_BASE || '/';

// A greyed-out "soon" sidebar entry for a section that isn't on the site yet.
/** @param {string} label @param {string} page */
const soon = (label, page) => ({ label, link: page, attrs: { class: 'soon' } });

// Night City's page groups. Each lists the pages in its folder by itself; an empty folder shows nothing.
/** @param {string} label @param {string} folder */
const cityPages = (label, folder) => {
	const dir = `./src/content/docs/cyberpunk/night-city/${folder}`;
	const some = existsSync(dir) && readdirSync(dir).some((f) => /\.mdx?$/.test(f));
	return some ? [{ label, items: [{ autogenerate: { directory: `cyberpunk/night-city/${folder}` } }] }] : [];
};

export default defineConfig({
	site,
	base,
	markdown: {
		// Lets you write links like /dnd/ in any Markdown file.
		processor: satteri({ hastPlugins: [baseLinks(base)] }),
	},
	integrations: [
		starlight({
			title: 'Akkadia Secret Brew',
			description: 'The DM side of Akkadia Brew.',
			favicon: '/favicon.svg',
			// Keeps the site out of Google and other search engines. Anyone with the link can still open it.
			// Don't block the site in a robots.txt too: search engines must load a page to see this tag.
			head: [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, follow' } }],
			customCss: [
				'@fontsource-variable/inter/wght.css',
				'@fontsource/archivo-black/400.css',
				'@fontsource-variable/jost/wght.css',
				'@fontsource-variable/jost/wght-italic.css',
				'@fontsource-variable/exo/wght.css',
				'@fontsource/rubik-glitch/400.css',
				'@fontsource-variable/cinzel/wght.css',
				'@fontsource-variable/crimson-pro/wght.css',
				'@fontsource-variable/crimson-pro/wght-italic.css',
				'@fontsource/jetbrains-mono/500.css',
				'./src/styles/theme.css',
			],
			components: {
				ThemeProvider: './src/components/overrides/ThemeProvider.astro',
				ThemeSelect: './src/components/overrides/ThemeSelect.astro',
				Hero: './src/components/overrides/Hero.astro',
				Footer: './src/components/overrides/Footer.astro',
			},
			routeMiddleware: './src/route-middleware.ts',
			tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
			// No Previous/Next links at the bottom of pages.
			pagination: false,
			// Each top-level group is one game. A page only shows the sidebar of its own game.
			sidebar: [
				{
					label: 'D&D 5e',
					items: [
						{ label: 'Overview', slug: 'dnd' },
						{ label: 'Statblocks', slug: 'dnd/statblocks' },
						soon('Secret Lore', '/dnd/'),
					],
				},
				{
					label: 'Cyberpunk',
					items: [
						{ label: 'Overview', slug: 'cyberpunk' },
						{
							label: 'Night City',
							items: [
								{ label: 'Map', slug: 'cyberpunk/night-city' },
								...cityPages('Districts', 'districts'),
								...cityPages('Gangs', 'gangs'),
								...cityPages('Places', 'places'),
								...cityPages('People', 'people'),
							],
						},
						{ label: 'Encounters', slug: 'cyberpunk/encounters' },
						{ label: 'Night Markets', slug: 'cyberpunk/night-markets' },
						{ label: 'Apps', slug: 'cyberpunk/apps' },
						{ label: 'Tech Upgrades', slug: 'cyberpunk/tech-upgrades' },
						{ label: 'Weapons', slug: 'cyberpunk/weapons' },
						soon('NPCs', '/cyberpunk/'),
						{ label: 'Statblocks', slug: 'cyberpunk/statblocks' },
					],
				},
			],
		}),
	],
});
