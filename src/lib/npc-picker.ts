/** The controls over an NPC's stat block (NpcPicker.astro draws them). The list's rows call this once their block arrives. */
import { DRAGONS, FULL, HALF_DRAGON_FROM, SKILLS, applyChoice, challengeOf, type Choice, type Key, type Race } from './npc-races';
import { blockHtml, type Block, type Entry } from './statblock-html';

export function setupPickers(scope: ParentNode, ownPage = false) {
	for (const root of scope.querySelectorAll<HTMLElement>('[data-npc]')) {
		if (root.dataset.ready) continue;
		root.dataset.ready = '';
		const { npc, races, breaths } = JSON.parse(root.querySelector('[data-npc-json]')!.textContent!) as { npc: Block; races: Race[]; breaths: Record<string, Entry> };
		const tools = root.querySelector<HTMLElement>('[data-npc-tools]')!;
		const slot = root.querySelector<HTMLElement>('[data-npc-block]')!;
		const raceSelect = tools.querySelector<HTMLSelectElement>('[data-npc-race]')!;
		const more = tools.querySelector<HTMLElement>('[data-npc-more]')!;
		const halfSelect = tools.querySelector<HTMLSelectElement>('[data-npc-half]')!;
		const link = root.closest('details')?.querySelector<HTMLAnchorElement>('[data-own-page]');
		const address = link?.href;
		const choice: Choice = {};

		const select = (label: string, options: [string, string][], value: string | undefined, pick: (v: string) => void) => {
			const box = document.createElement('label');
			box.className = 'ab-select';
			const name = document.createElement('span');
			name.textContent = label;
			const s = document.createElement('select');
			for (const [v, text] of options) s.add(new Option(text, v, false, v === value));
			s.addEventListener('change', () => {
				pick(s.value);
				draw();
			});
			box.append(name, s);
			more.append(box);
		};

		/** The race's own choices: a score, a dragon color, two skills. */
		function questions() {
			more.replaceChildren();
			const race = races.find((r) => r.name === choice.race);
			if (race?.choose) {
				choice.plus = race.choose.from.includes(choice.plus!) ? choice.plus : race.choose.from[0];
				select(`+${race.choose.add} to`, race.choose.from.map((k): [string, string] => [k, FULL[k]]), choice.plus, (v) => (choice.plus = v as Key));
			} else delete choice.plus;
			if (race?.ancestry) {
				choice.ancestry ??= 'Black';
				select('Ancestry', Object.entries(DRAGONS).map(([c, d]): [string, string] => [c, `${c} (${d.damage})`]), choice.ancestry, (v) => (choice.ancestry = v));
			} else delete choice.ancestry;
			if (race?.pick_skills) {
				choice.skills ??= [];
				const free = Object.keys(SKILLS).filter((s) => !npc.skills?.includes(s));
				for (let i = 0; i < race.pick_skills; i++) {
					select(`Skill ${i + 1}`, [['', 'Pick one'], ...free.map((s): [string, string] => [s, s])], choice.skills[i], (v) => (choice.skills![i] = v));
				}
			} else delete choice.skills;
		}

		function draw() {
			const block = applyChoice(npc, choice, races, breaths);
			slot.innerHTML = blockHtml(block, block !== npc);
			const params = new URLSearchParams();
			for (const k of ['race', 'plus', 'ancestry', 'half'] as const) if (choice[k]) params.set(k, choice[k]!.toLowerCase());
			const skills = choice.skills?.filter(Boolean);
			if (skills?.length) params.set('skills', skills.join(','));
			const query = params.size ? `?${params}` : '';
			if (link) {
				link.href = address + query;
				link.textContent = `Open ${block.name} on its own page`;
			}
			if (ownPage) {
				history.replaceState(null, '', location.pathname + query + location.hash);
				document.title = document.title.replace(/^.*?(?= \|)/, () => block.name);
			}
		}

		if (challengeOf(npc) < HALF_DRAGON_FROM) {
			halfSelect.disabled = true;
			halfSelect.options[0].text = `From challenge ${HALF_DRAGON_FROM}`;
		}
		raceSelect.addEventListener('change', () => {
			choice.race = raceSelect.value || undefined;
			questions();
			draw();
		});
		halfSelect.addEventListener('change', () => {
			choice.half = halfSelect.value || undefined;
			draw();
		});

		// A link to one, like ?race=drow.
		if (ownPage && location.search) {
			const params = new URLSearchParams(location.search);
			const same = (list: string[], v: string | null) => list.find((x) => x.toLowerCase() === v);
			choice.race = same(races.map((r) => r.name), params.get('race'));
			choice.plus = (params.get('plus') as Key) ?? undefined;
			choice.ancestry = same(Object.keys(DRAGONS), params.get('ancestry'));
			choice.half = halfSelect.disabled ? undefined : same(Object.keys(DRAGONS), params.get('half'));
			choice.skills = params.get('skills')?.split(',').filter((s) => SKILLS[s]);
			raceSelect.value = choice.race ?? '';
			halfSelect.value = choice.half ?? '';
			questions();
			draw();
		}
		tools.hidden = false;
	}
}
