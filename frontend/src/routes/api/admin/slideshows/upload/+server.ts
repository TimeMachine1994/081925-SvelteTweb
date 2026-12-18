import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getMemorial } from '$lib/server/db/repos/memorials';
import { createMuxDirectUpload } from '$lib/server/mux';
import { slideshowAuthError } from '$lib/server/slideshowAuth';

/**
 * POST /api/admin/slideshows/upload  { memorialId }
 * Creates a Mux direct upload for a Slideshow Maker MP4. The browser PUTs the
 * file straight to Mux (never through our server); passthrough
 * `slideshow:{memorialId}` makes the Mux webhook ignore the asset.
 */
export const POST: RequestHandler = async ({ request, locals, url }) => {
	const denied = slideshowAuthError(locals);
	if (denied) return denied;

	const { memorialId } = await request.json().catch(() => ({}));
	if (typeof memorialId !== 'string' || !memorialId) {
		return json({ error: 'memorialId is required' }, { status: 400 });
	}
	if (!(await getMemorial(memorialId))) {
		return json({ error: 'Memorial not found' }, { status: 404 });
	}

	try {
		const { uploadId, url: uploadUrl } = await createMuxDirectUpload(
			`slideshow:${memorialId}`,
			url.origin,
			{ mp4Support: false }
		);
		return json({ uploadId, uploadUrl });
	} catch (err) {
		console.error('❌ [SLIDESHOW] Failed to create Mux upload:', err);
		const detail = err instanceof Error ? err.message : String(err);
		return json({ error: `Could not start the upload: ${detail}` }, { status: 502 });
	}
};
