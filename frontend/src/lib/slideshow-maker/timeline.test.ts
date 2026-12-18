import { describe, it, expect } from 'vitest';
import { buildTimeline, formatDuration, frameState, validateTimeline } from './timeline';

const t = buildTimeline({ count: 3, photoSeconds: 6, fadeSeconds: 3, fps: 30 });

describe('buildTimeline', () => {
	it('is exactly count × photoSeconds long', () => {
		expect(t.totalSeconds).toBe(18);
		expect(t.totalFrames).toBe(540);
	});

	it('validates settings', () => {
		expect(validateTimeline({ count: 0, photoSeconds: 6, fadeSeconds: 3 })).toMatch(/at least one/);
		expect(validateTimeline({ count: 2, photoSeconds: 3.5, fadeSeconds: 3 })).toMatch(/at least 4/);
		expect(validateTimeline({ count: 2, photoSeconds: 6, fadeSeconds: 0.5 })).toMatch(/between/);
		expect(validateTimeline({ count: 2, photoSeconds: 6, fadeSeconds: 4 })).toMatch(/between/);
		expect(validateTimeline({ count: 2, photoSeconds: 4, fadeSeconds: 3 })).toBeNull();
	});
});

describe('frameState', () => {
	it('fades in from black at the start', () => {
		const first = frameState(t, 0);
		expect(first.current).toBe(0);
		expect(first.black).toBeGreaterThan(0.95);
		expect(frameState(t, 30).black).toBe(0);
	});

	it('holds a photo before its crossfade', () => {
		expect(frameState(t, 60)).toEqual({ current: 0, next: null, mix: 0, black: 0 });
	});

	it('crossfades over the last fadeSeconds of a slot', () => {
		const start = frameState(t, 90); // t ≈ 3.0s → fade just begun
		expect(start.next).toBe(1);
		expect(start.mix).toBeLessThan(0.05);
		const mid = frameState(t, 134); // t ≈ 4.5s
		expect(mid.mix).toBeCloseTo(0.5, 1);
		const end = frameState(t, 179); // t ≈ 5.98s
		expect(end.mix).toBeGreaterThan(0.95);
		expect(frameState(t, 181)).toMatchObject({ current: 1, next: null, mix: 0 });
	});

	it('does not crossfade after the last photo and fades to black at the end', () => {
		const late = frameState(t, 500); // t ≈ 16.7s, last photo
		expect(late.current).toBe(2);
		expect(late.next).toBeNull();
		expect(frameState(t, 539).black).toBeGreaterThan(0.95);
	});
});

describe('formatDuration', () => {
	it('formats m:ss and h:mm:ss', () => {
		expect(formatDuration(252)).toBe('4:12');
		expect(formatDuration(5)).toBe('0:05');
		expect(formatDuration(3725)).toBe('1:02:05');
	});
});
