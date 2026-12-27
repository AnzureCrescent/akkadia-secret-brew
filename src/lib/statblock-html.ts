/** Draws a stat block as HTML. No Astro in here: the build uses it, and so does the NPC picker in the browser. */
export interface Entry {
	name: string;
	text: string;
}
export interface Block {
	name: string;
	type: string;
	ac: string;
	hp: string;
	speed: string;
	scores: number[];
	saves?: string;
	skills?: string;
	vulnerable?: string;
	resist?: string;
	immune?: string;
	condition_immune?: string;
	senses: string;
	languages: string;
	challenge: string;
	xpText: string;
	traits?: Entry[];
	actions?: Entry[];
	reactions?: Entry[];
	legendary?: Entry[];
	legendary_intro?: string;
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** *italic*, **bold** and ***both***; \* is a plain asterisk. */
export const inline = (s: string) =>
	escape(s)
		.replace(/\\\*/g, '&#42;')
		.replace(/\*\*\*(.+?)\*\*\*/g, '<em><strong>$1</strong></em>')
		.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
		.replace(/\*(.+?)\*/g, '<em>$1</em>');

/** A text's lines as paragraphs, spell lists ("- ") and tables ("| a | b |"). A name goes at the start of the first paragraph. */
export function blocks(text: string, name?: string): string {
	const lines = text.split('\n').filter((l) => l.trim());
	const out: string[] = [];
	const lead = name ? `<em><strong>${escape(name)}.</strong></em> ` : '';
	for (let i = 0; i < lines.length; ) {
		const mark = /^(- |\|)/.exec(lines[i])?.[1];
		if (!mark) {
			out.push(`<p>${i === 0 ? lead : ''}${inline(lines[i++])}</p>`);
			continue;
		}
		const run: string[] = [];
		while (i < lines.length && lines[i].startsWith(mark)) run.push(lines[i++]);
		if (mark === '- ') {
			out.push(`<ul class="ab-statblock__spells">${run.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`);
		} else {
			const cells = (l: string, tag: string) => `<tr>${l.split('|').slice(1, -1).map((c) => `<${tag}>${inline(c.trim())}</${tag}>`).join('')}</tr>`;
			out.push(`<table class="ab-statblock__table"><thead>${cells(run[0], 'th')}</thead><tbody>${run.slice(1).map((l) => cells(l, 'td')).join('')}</tbody></table>`);
		}
	}
	return out.join('');
}

/** An ability score's modifier, and a bonus with its sign ("−1"). */
export const modifier = (score: number) => Math.floor((score - 10) / 2);
export const signed = (n: number) => `${n < 0 ? '−' : '+'}${Math.abs(n)}`;

/** The block itself. Its name is left out unless asked for: the page's title or the row in the list says it. */
export function blockHtml(c: Block, named = false): string {
	const lines = (rows: [string, string | undefined][]) => rows.filter((r) => r[1]).map(([k, v]) => `<p><strong>${k}</strong> ${inline(v!)}</p>`).join('');
	const entries = (list?: Entry[]) => (list ?? []).map((e) => blocks(e.text, e.name)).join('');
	const section = (title: string, list?: Entry[], intro?: string) => (list?.length ? `<p class="ab-statblock__section">${title}</p>${intro ? `<p>${inline(intro)}</p>` : ''}${entries(list)}` : '');
	return [
		'<div class="ab-statblock">',
		named ? `<p class="ab-statblock__name">${escape(c.name)}</p>` : '',
		`<p class="ab-statblock__type${named ? ' ab-statblock__type--named' : ''}">${escape(c.type)}</p><hr>`,
		lines([['Armor Class', c.ac], ['Hit Points', c.hp], ['Speed', c.speed]]),
		'<hr><table class="ab-statblock__scores"><thead><tr>',
		['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'].map((a) => `<th scope="col">${a}</th>`).join(''),
		`</tr></thead><tbody><tr>${c.scores.map((s) => `<td>${s} (${signed(modifier(s))})</td>`).join('')}</tr></tbody></table><hr>`,
		lines([
			['Saving Throws', c.saves],
			['Skills', c.skills],
			['Damage Vulnerabilities', c.vulnerable],
			['Damage Resistances', c.resist],
			['Damage Immunities', c.immune],
			['Condition Immunities', c.condition_immune],
			['Senses', c.senses],
			['Languages', c.languages],
			['Challenge', `${c.challenge} (${c.xpText} XP)`],
		]),
		`<hr>${entries(c.traits)}`,
		section('Actions', c.actions),
		section('Reactions', c.reactions),
		section('Legendary Actions', c.legendary, c.legendary_intro),
		'</div>',
	].join('');
}
