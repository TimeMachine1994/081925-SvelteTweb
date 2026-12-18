import { describe, it, expect } from 'vitest';
import { buildMuxGalleryItem } from './galleryItem';

describe('buildMuxGalleryItem', () => {
	it('uses the Mux player embed and thumbnail', () => {
		const item = buildMuxGalleryItem({ id: 'v1', playbackId: 'abc', title: ' Mom ' });
		expect(item).toMatchObject({
			id: 'v1',
			title: 'Mom',
			embedCode: 'https://player.mux.com/abc',
			thumbnailKind: 'derived'
		});
		expect(item.thumbnailUrl).toContain('image.mux.com/abc/');
	});
	it('defaults the title', () => {
		expect(buildMuxGalleryItem({ id: 'v', playbackId: 'p', title: '' }).title).toBe('Slideshow');
	});
});
