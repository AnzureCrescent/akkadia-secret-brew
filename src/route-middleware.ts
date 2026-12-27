import { defineRouteMiddleware, type StarlightRouteData } from '@astrojs/starlight/route-data';
import { sectionFromPath } from './lib/systems';
import { normalizePath, withBase } from './lib/url';

type Entry = StarlightRouteData['sidebar'][number];
type Link = Extract<Entry, { type: 'link' }>;

const links = (entries: Entry[]): Link[] => entries.flatMap((e) => (e.type === 'link' ? [e] : links(e.entries)));

/**
 * Shows only the sidebar of the game the page belongs to, never marks a "soon" entry as the current page,
 * and marks Statblocks on a creature's own page.
 */
export const onRequest = defineRouteMiddleware((context) => {
	const route = context.locals.starlightRoute;
	const section = sectionFromPath(context.url.pathname);
	if (section === 'hub') {
		route.sidebar = [];
		return;
	}
	const prefix = normalizePath(withBase(`${section}/`));
	const mine = route.sidebar.find((e) => e.type === 'group' && links(e.entries).some((l) => normalizePath(l.href).startsWith(prefix)));
	if (mine?.type === 'group') route.sidebar = mine.entries;
	for (const l of links(route.sidebar)) if (l.attrs?.class === 'soon') l.isCurrent = false;
	const statblocks = normalizePath(withBase('dnd/statblocks/'));
	if (normalizePath(context.url.pathname).startsWith(statblocks)) {
		for (const l of links(route.sidebar)) if (normalizePath(l.href) === statblocks) l.isCurrent = true;
	}
});
