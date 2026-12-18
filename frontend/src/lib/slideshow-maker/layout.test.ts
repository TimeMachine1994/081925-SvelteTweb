import { describe, it, expect } from 'vitest';
import { containRect, coverRect } from './layout';

describe('containRect', () => {
	it('pillarboxes a portrait photo', () => {
		expect(containRect(1080, 1920, 1920, 1080)).toEqual({ x: 656.25, y: 0, w: 607.5, h: 1080 });
	});
	it('letterboxes a panorama', () => {
		const r = containRect(4000, 1000, 1920, 1080);
		expect(r.w).toBe(1920);
		expect(r.h).toBe(480);
		expect(r.y).toBe(300);
	});
	it('fills exactly for a 16:9 photo', () => {
		expect(containRect(3840, 2160, 1920, 1080)).toEqual({ x: 0, y: 0, w: 1920, h: 1080 });
	});
});

describe('coverRect', () => {
	it('crops a square photo to fill the width', () => {
		const r = coverRect(1000, 1000, 1920, 1080);
		expect(r.w).toBe(1920);
		expect(r.h).toBe(1920);
		expect(r.y).toBe(-420);
	});
});
