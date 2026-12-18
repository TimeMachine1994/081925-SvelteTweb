/**
 * Builds one finished video frame for a photo (browser only): the whole
 * photo centred over a darkened, blurred, frame-filling copy of itself.
 * The blur is a downscale/upscale (works in every browser, very fast).
 */
import { containRect, coverRect } from './layout';

const BLUR_SCALE = 1 / 24;

export function composeFrame(photo: ImageBitmap, width: number, height: number): ImageBitmap {
	// Blurred background
	const small = new OffscreenCanvas(
		Math.max(1, Math.round(width * BLUR_SCALE)),
		Math.max(1, Math.round(height * BLUR_SCALE))
	);
	const sctx = small.getContext('2d');
	if (!sctx) throw new Error('Canvas not available');
	const bg = coverRect(photo.width, photo.height, small.width, small.height);
	sctx.drawImage(photo, bg.x, bg.y, bg.w, bg.h);

	const frame = new OffscreenCanvas(width, height);
	const ctx = frame.getContext('2d');
	if (!ctx) throw new Error('Canvas not available');
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(small, 0, 0, width, height);
	ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
	ctx.fillRect(0, 0, width, height);

	// Whole photo on top
	const fg = containRect(photo.width, photo.height, width, height);
	ctx.drawImage(photo, fg.x, fg.y, fg.w, fg.h);

	return frame.transferToImageBitmap();
}
