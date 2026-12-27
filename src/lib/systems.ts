import { stripBase } from './url';

export type SystemId = 'dnd' | 'cyberpunk';
export type Section = SystemId | 'hub';

export interface SystemInfo {
	id: SystemId;
	/** Name on the landing page tile and in the header. */
	name: string;
	/** Small line under the name on the tile: what the section holds, or "Coming soon". */
	subtitle: string;
	/**
	 * Page colours for this game: always light, always dark, or "switchable".
	 * Switchable games follow your device (dark if your phone or PC is set to dark)
	 * and get a sun/moon button in the header that changes it. The choice is remembered.
	 * A switchable game needs both colour sets in src/styles/theme.css section 1.
	 */
	theme: 'light' | 'dark' | 'switchable';
}

/** The order here is the order of the tiles on the landing page. */
export const SYSTEMS: SystemInfo[] = [
	{ id: 'dnd', name: 'D&D 5e', subtitle: 'Statblocks · Secret Lore', theme: 'switchable' },
	{ id: 'cyberpunk', name: 'Cyberpunk', subtitle: 'NPCs · Statblocks', theme: 'dark' },
];

/** Which game a page belongs to, from its URL. The landing page is the "hub". */
export function sectionFromPath(pathname: string): Section {
	const first = stripBase(pathname).split('/')[0];
	return (SYSTEMS.find((s) => s.id === first)?.id ?? 'hub') as Section;
}

export function themeFor(section: Section): SystemInfo['theme'] {
	return SYSTEMS.find((s) => s.id === section)?.theme ?? 'dark';
}
