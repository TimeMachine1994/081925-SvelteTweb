/** File helpers for the Slideshow Maker. */

export function isHeic(file: { name: string; type?: string }): boolean {
	const type = (file.type || '').toLowerCase();
	return type === 'image/heic' || type === 'image/heif' || /\.(heic|heif)$/i.test(file.name);
}

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Natural sort by file name ("IMG_2" before "IMG_10"). Returns a new array. */
export function sortByName<T extends { name: string }>(items: T[]): T[] {
	return [...items].sort((a, b) => collator.compare(a.name, b.name));
}

/** "Mary's Celebration" → "marys-celebration-slideshow.mp4". */
export function slideshowFileName(title: string): string {
	const slug = title
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 80);
	if (!slug) return 'slideshow.mp4';
	return /(^|-)slideshow$/.test(slug) ? `${slug}.mp4` : `${slug}-slideshow.mp4`;
}
