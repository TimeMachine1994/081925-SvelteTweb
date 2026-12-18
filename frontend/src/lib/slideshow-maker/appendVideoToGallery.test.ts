/* eslint-disable @typescript-eslint/no-explicit-any -- minimal Firestore mock */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// In-memory Firestore stand-in for one memorial doc + transactions.
const store = vi.hoisted(() => ({ doc: null as Record<string, any> | null, updates: [] as any[] }));
vi.mock('$lib/server/firebase', () => {
	const ref = {};
	const adminDb = {
		collection: () => ({ doc: () => ref }),
		runTransaction: async (fn: (tx: any) => any) =>
			fn({
				get: async () => ({ exists: !!store.doc, data: () => store.doc }),
				update: (_ref: unknown, patch: Record<string, any>) => {
					store.updates.push(patch);
					store.doc = { ...store.doc, ...patch };
				}
			})
	};
	return { adminDb };
});

import { appendVideoToGallery } from '$lib/server/db/repos/memorials';

const item = { id: 'v1', title: 'Slides', embedCode: 'https://player.mux.com/abc' };

describe('appendVideoToGallery', () => {
	beforeEach(() => {
		store.updates = [];
	});

	it('returns null for a missing memorial', async () => {
		store.doc = null;
		expect(await appendVideoToGallery('m1', item)).toBeNull();
	});

	it('creates a Tribute Videos block when there is no gallery', async () => {
		store.doc = { contentBlocks: [{ id: 'b0', type: 'text', order: 0 }], contentBlocksVersion: 4 };
		const res = await appendVideoToGallery('m1', item);
		expect(res).toMatchObject({ created: true, added: true });
		const blocks = store.doc!.contentBlocks;
		expect(blocks).toHaveLength(2);
		expect(blocks[1]).toMatchObject({ type: 'video-gallery', order: 1 });
		expect(blocks[1].config).toMatchObject({
			title: 'Tribute Videos',
			videos: [{ ...item, order: 0 }]
		});
		expect(store.doc!.contentBlocksVersion).toBe(5);
	});

	it('appends to the existing gallery and is idempotent', async () => {
		store.doc = {
			contentBlocks: [
				{
					id: 'g1',
					type: 'video-gallery',
					order: 0,
					config: { title: 'Videos', videos: [{ id: 'old', embedCode: 'x', order: 0 }] }
				}
			]
		};
		const res = await appendVideoToGallery('m1', item);
		expect(res).toEqual({ blockId: 'g1', created: false, added: true });
		expect(store.doc!.contentBlocks[0].config.videos[1]).toMatchObject({ id: 'v1', order: 1 });

		store.updates = [];
		const again = await appendVideoToGallery('m1', { ...item, id: 'v2' });
		expect(again).toEqual({ blockId: 'g1', created: false, added: false });
		expect(store.updates).toHaveLength(0);
	});
});
