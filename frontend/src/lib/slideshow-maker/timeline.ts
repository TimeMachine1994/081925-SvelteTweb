/**
 * SLIDESHOW TIMELINE
 *
 * Pure timing for the admin Slideshow Maker. Each photo owns `photoSeconds`;
 * the crossfade into the next photo takes the LAST `fadeSeconds` of that slot
 * (so total length is exactly count × photoSeconds). The video fades in from
 * black over the first `edgeFadeSeconds` and out to black over the last.
 */
export interface TimelineOptions {
	count: number;
	photoSeconds: number;
	fadeSeconds: number;
	edgeFadeSeconds?: number;
	fps?: number;
}

export interface Timeline {
	count: number;
	photoSeconds: number;
	fadeSeconds: number;
	edgeFadeSeconds: number;
	fps: number;
	totalSeconds: number;
	totalFrames: number;
}

export interface FrameState {
	/** Index of the photo fully underneath. */
	current: number;
	/** Photo fading in on top, or null outside a crossfade. */
	next: number | null;
	/** Opacity of `next` (0..1). */
	mix: number;
	/** Opacity of the black overlay (0..1). */
	black: number;
}

export const MIN_FADE_SECONDS = 1;
export const MAX_FADE_SECONDS = 3;

export function validateTimeline(o: TimelineOptions): string | null {
	if (!Number.isInteger(o.count) || o.count < 1) return 'Add at least one photo.';
	if (!(o.fadeSeconds >= MIN_FADE_SECONDS && o.fadeSeconds <= MAX_FADE_SECONDS)) {
		return `Fade must be between ${MIN_FADE_SECONDS} and ${MAX_FADE_SECONDS} seconds.`;
	}
	if (!(o.photoSeconds >= o.fadeSeconds + 1)) {
		return `Each photo needs at least ${o.fadeSeconds + 1} seconds (fade + 1).`;
	}
	return null;
}

export function buildTimeline(o: TimelineOptions): Timeline {
	const error = validateTimeline(o);
	if (error) throw new Error(error);
	const fps = o.fps ?? 30;
	const totalSeconds = o.count * o.photoSeconds;
	return {
		count: o.count,
		photoSeconds: o.photoSeconds,
		fadeSeconds: o.fadeSeconds,
		edgeFadeSeconds: o.edgeFadeSeconds ?? 1,
		fps,
		totalSeconds,
		totalFrames: Math.round(totalSeconds * fps)
	};
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function frameState(t: Timeline, frameIndex: number): FrameState {
	// Sample the middle of the frame so fades are symmetric.
	const time = (frameIndex + 0.5) / t.fps;
	const current = Math.min(t.count - 1, Math.floor(time / t.photoSeconds));
	const intoSlot = time - current * t.photoSeconds;
	const fadeStart = t.photoSeconds - t.fadeSeconds;

	let next: number | null = null;
	let mix = 0;
	if (current < t.count - 1 && intoSlot > fadeStart) {
		next = current + 1;
		mix = clamp01((intoSlot - fadeStart) / t.fadeSeconds);
	}

	const edge = t.edgeFadeSeconds;
	let black = 0;
	if (edge > 0) {
		if (time < edge) black = 1 - time / edge;
		const remaining = t.totalSeconds - time;
		if (remaining < edge) black = Math.max(black, 1 - remaining / edge);
	}
	return { current, next, mix, black: clamp01(black) };
}

export function formatDuration(totalSeconds: number): string {
	const s = Math.max(0, Math.round(totalSeconds));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = String(s % 60).padStart(2, '0');
	return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
