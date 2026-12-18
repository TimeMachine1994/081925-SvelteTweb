/**
 * Mux Service Utilities
 *
 * Provides wrapper functions for Mux API operations including:
 * - Live stream creation and management
 * - Video analytics retrieval
 *
 * Note: Mux does not have a native chat API. Chat is implemented via Firestore.
 *
 * All functions include comprehensive logging for debugging and monitoring.
 */

import Mux from '@mux/mux-node';
import { env } from '$env/dynamic/private';
import { PUBLIC_SITE_ORIGIN } from '$lib/utils/memorial-url';

/**
 * Branded "Switching cameras — please stand by" image Mux shows viewers while
 * it waits for a device to (re)connect within `reconnect_window` (camera
 * handoffs, network blips). Mux downloads it when recording starts, so it
 * must stay reachable at this URL (frontend/static/mux/standby-slate.png).
 */
export const STANDBY_SLATE_URL = `${PUBLIC_SITE_ORIGIN}/mux/standby-slate.png`;

/** Minimum reconnect window (seconds) needed for a camera hard handoff. */
export const HANDOFF_RECONNECT_WINDOW = 60;

// Lazy-initialized Mux client
let muxClient: Mux | null = null;

function getMux(): Mux {
	if (!muxClient) {
		muxClient = new Mux({
			tokenId: env.MUX_TOKEN_ID,
			tokenSecret: env.MUX_TOKEN_SECRET
		});
		console.log('🎬 [MUX SERVICE] Mux client initialized');
	}
	return muxClient;
}

// Proxy for backwards compatibility - exposes all Mux client properties
const mux = {
	get video() {
		return getMux().video;
	},
	get data() {
		return getMux().data;
	}
};

/**
 * Create a new Mux Live Stream
 *
 * @param title - Stream title for metadata
 * @param options - Optional configuration
 * @returns Mux live stream object with RTMP credentials
 */
export async function createMuxLiveStream(
	title: string,
	options: {
		reconnectWindow?: number;
		reducedLatency?: boolean;
	} = {}
) {
	console.log('🎬 [MUX SERVICE] Creating new live stream:', title);
	console.log('🎬 [MUX SERVICE] Options:', JSON.stringify(options, null, 2));

	try {
		// Create live stream with automatic recording enabled
		const liveStream = await mux.video.liveStreams.create({
			// Public playback policy - no authentication required.
			// `playback_policies` (plural) is the current field name;
			// `playback_policy` is deprecated in the Mux API.
			playback_policies: ['public'],

			// Automatic asset creation settings for recording
			new_asset_settings: {
				playback_policies: ['public'],
				mp4_support: 'standard' // Enable MP4 downloads
			},

			// Reconnection window (seconds before stream times out)
			reconnect_window: options.reconnectWindow || 60,

			// Branded stand-by screen shown during reconnects / camera handoffs
			reconnect_slate_url: STANDBY_SLATE_URL,

			// Low latency mode for real-time streaming
			reduced_latency: options.reducedLatency !== false
		});

		console.log('✅ [MUX SERVICE] Live stream created successfully');
		console.log('🎬 [MUX SERVICE] Stream ID:', liveStream.id);
		console.log('🎬 [MUX SERVICE] Playback ID:', liveStream.playback_ids?.[0]?.id);
		console.log('🎬 [MUX SERVICE] Stream Key:', liveStream.stream_key?.substring(0, 20) + '...');

		// Extract RTMP URL and stream key from the full stream key
		const fullStreamKey = liveStream.stream_key || '';
		const rtmpUrl = 'rtmps://global-live.mux.com:443/app';
		const streamKey = fullStreamKey;

		console.log('🎬 [MUX SERVICE] RTMP URL:', rtmpUrl);

		return {
			id: liveStream.id,
			playbackId: liveStream.playback_ids?.[0]?.id || '',
			rtmpUrl,
			streamKey,
			reconnectWindow: liveStream.reconnect_window,
			status: liveStream.status
		};
	} catch (error) {
		console.error('❌ [MUX SERVICE] Failed to create live stream:', error);
		throw error;
	}
}

/**
 * Create a Mux Direct Upload for a "premiere" stream (upload a file instead
 * of broadcasting live via RTMP). Returns a one-time signed URL the client
 * PUTs the file to directly (see @mux/upchunk usage in StreamCard.svelte) —
 * this never proxies the file through our server.
 *
 * @param passthrough - round-tripped via Mux's `passthrough` field so the
 *   webhook handler can link the resulting asset back without relying on
 *   event ordering: our Firestore stream ID for premiere streams, or
 *   `slideshow:{memorialId}` for Slideshow Maker uploads (ignored by the webhook).
 * @param corsOrigin - origin allowed to PUT to the upload URL (our own site)
 * @param options.mp4Support - request MP4 downloads (default true). Mux
 *   rejects the deprecated `mp4_support: 'standard'` on basic-quality assets
 *   (the account default for uploads), so these uploads are created as
 *   `plus` quality — keeping the same `high.mp4` download + webhook flow live
 *   recordings use. Slideshow Maker uploads (already downloaded locally) pass
 *   false and stay basic.
 */
export async function createMuxDirectUpload(
	passthrough: string,
	corsOrigin: string,
	{ mp4Support = true }: { mp4Support?: boolean } = {}
) {
	console.log('🎬 [MUX SERVICE] Creating direct upload, passthrough:', passthrough);
	console.log('🎬 [MUX SERVICE] cors_origin:', corsOrigin);

	try {
		const upload = await mux.video.uploads.create({
			cors_origin: corsOrigin,
			new_asset_settings: {
				// `playback_policies` (plural) is the current field name;
				// `playback_policy` is deprecated in the Mux API.
				playback_policies: ['public'],
				// Enable MP4 downloads — matches createMuxLiveStream()
				...(mp4Support ? { mp4_support: 'standard' as const, video_quality: 'plus' as const } : {}),
				passthrough
			}
		});

		console.log('✅ [MUX SERVICE] Direct upload created:', upload.id);

		return {
			uploadId: upload.id,
			url: upload.url
		};
	} catch (error) {
		// Mux validation errors nest the useful detail under error.error.messages,
		// which Node's console collapses to "messages: [Array]" at default log
		// depth — log it explicitly so the real cause is always visible.
		const nestedError = error as { error?: { error?: { messages?: unknown }; messages?: unknown } };
		const muxMessages = nestedError?.error?.error?.messages ?? nestedError?.error?.messages;
		console.error('❌ [MUX SERVICE] Failed to create direct upload:', error);
		if (muxMessages) {
			console.error('❌ [MUX SERVICE] Mux validation messages:', JSON.stringify(muxMessages));
		}

		if (Array.isArray(muxMessages) && muxMessages.length > 0) {
			throw new Error(`Mux rejected the upload request: ${muxMessages.join('; ')}`);
		}
		throw error;
	}
}

// NOTE: Mux does not have a native chat API.
// Chat is a single thread per memorial (not per stream) — see
// $lib/server/db/repos/chat.ts and /api/memorials/[memorialId]/chat/+server.ts.

/**
 * Get live stream details from Mux
 *
 * @param liveStreamId - Mux live stream ID
 * @returns Live stream details
 */
export async function getMuxLiveStream(liveStreamId: string) {
	console.log('🎬 [MUX SERVICE] Fetching live stream details:', liveStreamId);

	try {
		const liveStream = await mux.video.liveStreams.retrieve(liveStreamId);

		console.log('✅ [MUX SERVICE] Live stream retrieved');
		console.log('🎬 [MUX SERVICE] Status:', liveStream.status);
		console.log('🎬 [MUX SERVICE] Stream key exists:', !!liveStream.stream_key);

		return liveStream;
	} catch (error) {
		console.error('❌ [MUX SERVICE] Failed to get live stream:', error);
		throw error;
	}
}

/**
 * Make an existing live stream ready for camera hard handoffs: branded
 * stand-by slate and a reconnect window of at least 60 seconds. Mux reads the
 * slate when recording starts, so changes apply from the next go-live.
 */
export async function prepareMuxLiveStreamForHandoff(liveStreamId: string) {
	const current = await mux.video.liveStreams.retrieve(liveStreamId);
	return mux.video.liveStreams.update(liveStreamId, {
		reconnect_slate_url: STANDBY_SLATE_URL,
		reconnect_window: Math.max(current.reconnect_window ?? 0, HANDOFF_RECONNECT_WINDOW)
	});
}

/**
 * Look up the asset created from a Mux direct upload. The playback ID exists
 * as soon as the asset is created (before processing finishes).
 */
export async function getMuxUploadAsset(uploadId: string): Promise<{
	status: string;
	assetId: string | null;
	playbackId: string | null;
}> {
	const upload = await mux.video.uploads.retrieve(uploadId);
	if (!upload.asset_id) return { status: upload.status, assetId: null, playbackId: null };
	const asset = await mux.video.assets.retrieve(upload.asset_id);
	return {
		status: upload.status,
		assetId: upload.asset_id,
		playbackId: asset.playback_ids?.find((p) => p.policy === 'public')?.id ?? null
	};
}

/**
 * Delete a Mux live stream
 *
 * @param liveStreamId - Mux live stream ID
 */
export async function deleteMuxLiveStream(liveStreamId: string) {
	console.log('🎬 [MUX SERVICE] Deleting live stream:', liveStreamId);

	try {
		await mux.video.liveStreams.delete(liveStreamId);
		console.log('✅ [MUX SERVICE] Live stream deleted successfully');
	} catch (error) {
		console.error('❌ [MUX SERVICE] Failed to delete live stream:', error);
		throw error;
	}
}

/**
 * Get analytics metrics for a stream
 *
 * @param assetId - Mux asset ID or live stream ID
 * @returns Analytics metrics
 */
export async function getMuxAnalytics(assetId: string) {
	console.log('📊 [MUX SERVICE] Fetching analytics for:', assetId);

	try {
		// Note: Mux Data API requires a separate subscription
		// For now, return placeholder values
		// TODO: Implement when Mux Data is configured
		console.log('📊 [MUX SERVICE] Analytics not yet configured for asset:', assetId);

		return {
			viewerCount: 0,
			qualityData: []
		};
	} catch (error) {
		console.error('❌ [MUX SERVICE] Failed to get analytics:', error);
		return {
			viewerCount: 0,
			qualityData: []
		};
	}
}

/**
 * Look up the readiness of an asset's MP4 static rendition(s) (requested via
 * the deprecated-but-functional `mp4_support: 'standard'` option — see
 * new_asset_settings above). Used as a safety net when the
 * `video.asset.static_renditions.*` webhook was missed, or for recordings
 * created before this tracking existed.
 *
 * @param assetId - Mux asset ID
 * @returns 'ready' | 'preparing' | 'errored' | 'disabled' (mirrors Mux's
 *   `static_renditions.status` field; 'disabled' means mp4_support was never
 *   requested for this asset)
 */
export async function getMuxAssetMp4Status(
	assetId: string
): Promise<'ready' | 'preparing' | 'errored' | 'disabled'> {
	console.log('🎬 [MUX SERVICE] Checking MP4 rendition status for asset:', assetId);

	try {
		const asset = await mux.video.assets.retrieve(assetId);
		const status = asset.static_renditions?.status ?? 'disabled';
		console.log('🎬 [MUX SERVICE] MP4 rendition status:', status);
		return status;
	} catch (error) {
		console.error('❌ [MUX SERVICE] Failed to check MP4 rendition status:', error);
		throw error;
	}
}

export type MuxMasterStatus = 'none' | 'preparing' | 'ready' | 'errored';

export interface MuxMasterState {
	status: MuxMasterStatus;
	/** Temporary (~24h) URL to the original master MP4. Only present when `status` is 'ready'. */
	url?: string;
}

function toMasterState(asset: {
	master_access?: 'temporary' | 'none';
	master?: { status?: 'ready' | 'preparing' | 'errored'; url?: string };
}): MuxMasterState {
	if (!asset.master) {
		return { status: asset.master_access === 'temporary' ? 'preparing' : 'none' };
	}
	const status = asset.master.status ?? 'preparing';
	return status === 'ready' && asset.master.url ? { status, url: asset.master.url } : { status };
}

/**
 * Current state of an asset's original ("master") MP4 download. Master access
 * is temporary: Mux reverts it to `none` ~24h after it is requested.
 */
export async function getMuxAssetMaster(assetId: string): Promise<MuxMasterState> {
	const asset = await mux.video.assets.retrieve(assetId);
	return toMasterState(asset);
}

/**
 * Ensure temporary master access is requested for an asset and return its
 * current state. Idempotent: a no-op when access is already granted.
 */
export async function requestMuxAssetMaster(assetId: string): Promise<MuxMasterState> {
	console.log('🎬 [MUX SERVICE] Requesting master access for asset:', assetId);
	try {
		const asset = await mux.video.assets.retrieve(assetId);
		if (asset.master_access === 'temporary' && asset.master?.status !== 'errored') {
			return toMasterState(asset);
		}
		return toMasterState(
			await mux.video.assets.updateMasterAccess(assetId, { master_access: 'temporary' })
		);
	} catch (error) {
		console.error('❌ [MUX SERVICE] Failed to request master access:', error);
		throw error;
	}
}

/**
 * Verify Mux webhook signature (Updated for @mux/mux-node v12+)
 *
 * @param body - Raw request body string
 * @param headers - Full request headers object
 * @param secret - Webhook signing secret from Mux Dashboard
 * @returns True if signature is valid
 */
export function verifyMuxWebhookSignature(body: string, headers: Headers, secret: string): boolean {
	console.log('🔐 [MUX SERVICE] Verifying webhook signature (v12+ API)');
	console.log('🔐 [MUX SERVICE] Body length:', body.length);
	console.log('🔐 [MUX SERVICE] Has mux-signature header:', headers.has('mux-signature'));

	try {
		// Create Mux instance with webhook secret for verification
		const muxInstance = new Mux({ webhookSecret: secret });

		// v12+ API: verifySignature takes body, headers object, and secret
		// This method THROWS on invalid signature, doesn't return boolean
		muxInstance.webhooks.verifySignature(body, headers, secret);

		console.log('✅ [MUX SERVICE] Webhook signature valid');
		return true;
	} catch (error: any) {
		console.error(
			'❌ [MUX SERVICE] Webhook signature verification failed:',
			error?.message || error
		);
		return false;
	}
}

export default mux;
