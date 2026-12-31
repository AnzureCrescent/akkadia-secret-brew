/** "Bax’s Shroud" as "baxs-shroud", for addresses. The same as in Akkadia Brew's src/lib/cyberpunk/city.ts. */
export const slug = (name: string) =>
	name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
