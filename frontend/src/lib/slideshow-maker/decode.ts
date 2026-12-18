/**
 * Photo decoding for the Slideshow Maker (browser only).
 * Uses the browser decoder first (EXIF orientation applied); HEIC files the
 * browser can't read (Chrome/Edge) are converted with `heic-to`, which is
 * loaded lazily so it only downloads when a HEIC is actually added.
 */
import { isHeic } from './files';

export async function decodePhoto(file: File): Promise<ImageBitmap> {
	try {
		return await createImageBitmap(file, { imageOrientation: 'from-image' });
	} catch (nativeError) {
		if (!isHeic(file)) throw new Error(`Couldn't read ${file.name}`);
		try {
			const { heicTo } = await import('heic-to');
			return await heicTo({
				blob: file,
				type: 'bitmap',
				options: { imageOrientation: 'from-image' }
			});
		} catch (heicError) {
			console.error('HEIC conversion failed:', nativeError, heicError);
			throw new Error(`Couldn't read ${file.name}`);
		}
	}
}

/** Small JPEG object URL for the photo grid (caller revokes it). */
export async function makeThumbnail(bitmap: ImageBitmap, width = 240): Promise<string> {
	const scale = width / bitmap.width;
	const canvas = new OffscreenCanvas(width, Math.max(1, Math.round(bitmap.height * scale)));
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas not available');
	ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
	return URL.createObjectURL(blob);
}

/**
 * Prepares an added photo: makes sure the browser can decode it, converting
 * HEIC to JPEG once up front (so rendering never re-converts), and returns a
 * grid thumbnail. Throws a readable error for unreadable files.
 */
export async function preparePhoto(file: File): Promise<{ file: File; thumbnail: string }> {
	let usable = file;
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
	} catch {
		if (!isHeic(file)) throw new Error(`Couldn't read ${file.name}`);
		try {
			const { heicTo } = await import('heic-to');
			const jpeg = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.92 });
			usable = new File([jpeg], file.name.replace(/\.(heic|heif)$/i, '.jpg'), {
				type: 'image/jpeg',
				lastModified: file.lastModified
			});
			bitmap = await createImageBitmap(usable, { imageOrientation: 'from-image' });
		} catch (err) {
			console.error('HEIC conversion failed:', err);
			throw new Error(`Couldn't read ${file.name}`);
		}
	}
	try {
		return { file: usable, thumbnail: await makeThumbnail(bitmap) };
	} finally {
		bitmap.close();
	}
}
