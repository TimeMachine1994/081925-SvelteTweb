import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { appendVideoToGallery } from '$lib/server/db/repos/memorials';
import { getMuxUploadAsset } from '$lib/server/mux';
import { slideshowAuthError } from '$lib/server/slideshowAuth';
import { buildMuxGalleryItem } from '$lib/slideshow-maker/galleryItem';
import { extractUserContext, logAdminAction } from '$lib/server/auditLogger';

/**
 * POST /api/admin/slideshows/attach  { memorialId, uploadId, title }
 * Once Mux has created the asset for an uploaded slideshow, appends it to the
 * memorial's Tribute Videos gallery. Returns 202 { pending: true } until the
 * asset exists — the client retries.
 */
export const POST: RequestHandler = async (event) => {
	const denied = slideshowAuthError(event.locals);
	if (denied) return denied;

	const body = await event.request.json().catch(() => ({}));
	const { memorialId, uploadId, title } = body as Record<string, unknown>;
	if (typeof memorialId !== 'string' || typeof uploadId !== 'string' || !memorialId || !uploadId) {
		return json({ error: 'memorialId and uploadId are required' }, { status: 400 });
	}

	let asset;
	try {
		asset = await getMuxUploadAsset(uploadId);
	} catch (err) {
		console.error('❌ [SLIDESHOW] Failed to read Mux upload:', err);
		return json({ error: 'Could not reach Mux' }, { status: 502 });
	}
	if (asset.status === 'errored' || asset.status === 'cancelled' || asset.status === 'timed_out') {
		return json({ error: `Mux upload ${asset.status}` }, { status: 422 });
	}
	if (!asset.playbackId) return json({ pending: true }, { status: 202 });

	const item = buildMuxGalleryItem({
		id: crypto.randomUUID(),
		playbackId: asset.playbackId,
		title: typeof title === 'string' ? title : ''
	});
	const result = await appendVideoToGallery(memorialId, item);
	if (!result) return json({ error: 'Memorial not found' }, { status: 404 });

	await logAdminAction(
		extractUserContext(event),
		'system_config_changed',
		memorialId,
		{
			operation: 'slideshow_attached',
			uploadId,
			assetId: asset.assetId,
			playbackId: asset.playbackId
		},
		true
	);

	return json({ playbackId: asset.playbackId, ...result });
};
