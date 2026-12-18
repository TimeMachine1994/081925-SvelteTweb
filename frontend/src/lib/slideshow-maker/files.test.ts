import { describe, it, expect } from 'vitest';
import { isHeic, slideshowFileName, sortByName } from './files';

describe('isHeic', () => {
	it('detects by MIME type or extension', () => {
		expect(isHeic({ name: 'a.jpg', type: 'image/heic' })).toBe(true);
		expect(isHeic({ name: 'IMG_1234.HEIC', type: '' })).toBe(true);
		expect(isHeic({ name: 'x.heif' })).toBe(true);
		expect(isHeic({ name: 'photo.jpg', type: 'image/jpeg' })).toBe(false);
	});
});

describe('sortByName', () => {
	it('sorts naturally without mutating', () => {
		const input = [{ name: 'IMG_10.jpg' }, { name: 'img_2.jpg' }, { name: 'IMG_1.jpg' }];
		expect(sortByName(input).map((f) => f.name)).toEqual(['IMG_1.jpg', 'img_2.jpg', 'IMG_10.jpg']);
		expect(input[0].name).toBe('IMG_10.jpg');
	});
});

describe('slideshowFileName', () => {
	it('slugs the title', () => {
		expect(slideshowFileName("Mary's Celebration of Life")).toBe(
			'marys-celebration-of-life-slideshow.mp4'
		);
		expect(slideshowFileName('José  Núñez!')).toBe('jose-nunez-slideshow.mp4');
		expect(slideshowFileName('  ')).toBe('slideshow.mp4');
		expect(slideshowFileName('Handoff Test Slideshow')).toBe('handoff-test-slideshow.mp4');
	});
});
