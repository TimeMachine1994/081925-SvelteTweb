import type { GalleryVideoItem } from '$lib/types/memorial-blocks';
import { muxThumbnailUrl } from '$lib/utils/video-thumbnails';

/**
 * Video-gallery item for a slideshow uploaded to Mux — same embed format the
 * VideoGalleryEditor uses for "Add from this memorial's recordings".
 */
export function buildMuxGalleryItem({
	id,
	playbackId,
	title
}: {
	id: string;
	playbackId: string;
	title: string;
}): Omit<GalleryVideoItem, 'order'> {
	return {
		id,
		title: title.trim() || 'Slideshow',
		embedCode: `https://player.mux.com/${playbackId}`,
		thumbnailUrl: muxThumbnailUrl(playbackId, 1),
		thumbnailKind: 'derived',
		thumbnailTime: 1
	};
}
