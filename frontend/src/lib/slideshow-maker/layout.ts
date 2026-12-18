/** Rectangle math for fitting a photo into the video frame. */
export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

function fit(
	srcW: number,
	srcH: number,
	dstW: number,
	dstH: number,
	mode: 'contain' | 'cover'
): Rect {
	const scale =
		mode === 'contain' ? Math.min(dstW / srcW, dstH / srcH) : Math.max(dstW / srcW, dstH / srcH);
	const w = srcW * scale;
	const h = srcH * scale;
	return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h };
}

/** Whole photo visible, centred (may leave space at the sides or top/bottom). */
export const containRect = (srcW: number, srcH: number, dstW: number, dstH: number) =>
	fit(srcW, srcH, dstW, dstH, 'contain');

/** Fills the frame, centred (edges may be cropped). */
export const coverRect = (srcW: number, srcH: number, dstW: number, dstH: number) =>
	fit(srcW, srcH, dstW, dstH, 'cover');
