// Stream Types for Tributestream
// Updated: January 22, 2026 - Added Mux platform integration

export type StreamStatus = 'scheduled' | 'ready' | 'live' | 'ended' | 'completed' | 'error';
export type StreamVisibility = 'public' | 'hidden' | 'archived';

// Mux-specific streaming status
export type MuxStreamingStatus = 'idle' | 'active' | 'disconnected';

/**
 * Status of the downloadable MP4 static rendition for a recording. Mux
 * generates MP4s asynchronously *after* the HLS/asset itself is ready, so
 * this tracks that separately (see `video.asset.static_renditions.*`
 * webhooks). Absent means the recording predates this tracking — treated as
 * unknown/preparing until resolved via the mp4-status safety-net endpoint.
 */
export type Mp4Status = 'preparing' | 'ready' | 'errored';

/** Individual VOD recording from a stream session */
export interface MuxRecording {
	assetId: string;              // Mux asset ID for this recording
	vodPlaybackId: string;        // Playback ID for this VOD
	duration?: number;            // Duration in seconds
	createdAt: string;            // ISO timestamp when recording was processed
	mp4Status?: Mp4Status;        // Readiness of the downloadable MP4 (see above)
}

export interface StreamCredentials {
	// For WHIP (Mobile Input & Mobile Streaming)
	whipUrl?: string;
	whepUrl?: string; // For playback
	
	// For RTMP (Stream Key)
	rtmpUrl?: string;
	streamKey?: string;
	
	// Cloudflare identifiers
	cloudflareInputId?: string;
	cloudflareStreamId?: string;
}

/**
 * Mux Live Stream Configuration
 * Contains all Mux-specific stream data including RTMP credentials,
 * playback IDs, and recording information
 */
export interface MuxStreamConfig {
	// Mux identifiers (RTMP/OBS streams only — absent for `sourceType: 'upload'`)
	liveStreamId?: string;        // Mux live stream ID
	playbackId?: string;          // HLS playback ID for live viewing

	// RTMP ingestion credentials (RTMP/OBS streams only)
	rtmpUrl?: string;             // RTMP ingest URL
	streamKey?: string;           // RTMP stream key for OBS

	// Direct Upload (premiere) streams only
	uploadId?: string;            // Mux Direct Upload ID
	uploadStatus?: 'awaiting_file' | 'waiting' | 'asset_created' | 'errored' | 'cancelled' | 'timed_out';

	// Recording — legacy single fields (latest recording wins, for backward compat)
	assetId?: string;             // Mux VOD asset ID
	vodPlaybackId?: string;       // VOD playback ID for recordings
	recordingReady: boolean;      // Is recording processed and ready?
	duration?: number;            // Recording duration in seconds
	mp4Status?: Mp4Status;        // Readiness of the latest recording's downloadable MP4
	
	// Multiple recordings (one per stream session, newest last)
	recordings?: MuxRecording[];

	// Admin-curated list of recording vodPlaybackIds to publish on the public page,
	// in display order. When empty/absent, the player falls back to the latest recording.
	publishedRecordings?: string[];
	
	// Stream status from Mux
	reconnectWindow?: number;     // Seconds before stream times out
	streamingStatus: MuxStreamingStatus; // Current streaming status
	disconnectedAt?: string | null; // When the encoder dropped (Mux is waiting for a reconnect)
	lastConnectedAt?: string;     // Last time a device connected to the stream key
}

/**
 * Stream Embed Configuration
 * Allows embedding external video content above or below the stream
 */
export type StreamEmbedPosition = 'above' | 'below' | 'replace';

export interface StreamEmbed {
	code: string;                 // iframe or embed HTML code
	title?: string;               // Optional display title
	position: StreamEmbedPosition; // Display position relative to video
	createdAt: string;            // ISO timestamp
	createdBy: string;            // User ID who created
}

/**
 * Stream Analytics Data
 * Cached analytics from Mux Data API
 */
export interface StreamAnalytics {
	lastUpdated: string;          // ISO timestamp of last update
	viewerCount: number;          // Current concurrent viewers
	peakViewerCount: number;      // Peak viewers during stream
	totalViews: number;           // Total view sessions
	averageWatchTime: number;     // Average watch time (seconds)
	totalWatchTime: number;       // Total watch time (seconds)
	engagement?: {
		playbackQuality: number;  // Average quality score (0-100)
		bufferingRate: number;    // % of time buffering
		seekingRate: number;      // % of time seeking
	};
}

/** How this stream's video gets to Mux. Absent/`'rtmp'` = today's OBS livestream flow. */
export type StreamSourceType = 'rtmp' | 'upload';

export interface Stream {
	id: string;
	title: string;
	description?: string;
	status: StreamStatus;
	visibility?: StreamVisibility;

	// Source of the video: a live OBS/RTMP broadcast, or a pre-recorded file
	// uploaded and scheduled as a "premiere". Absent means 'rtmp' (legacy streams).
	sourceType?: StreamSourceType;

	// Memorial association
	memorialId: string;
	
	// Scheduling
	scheduledStartTime?: string;
	
	// Legacy stream credentials (keeping for backward compatibility)
	streamCredentials?: StreamCredentials;
	
	// Mux Platform Integration (NEW)
	mux?: MuxStreamConfig;        // Mux live stream configuration
	// Note: chat is no longer per-stream — see $lib/types/chat.ts (ChatSettings / MemorialChatMessage),
	// which is scoped to the memorial as a whole.
	analytics?: StreamAnalytics;   // Cached analytics data
	embed?: StreamEmbed;           // Optional external embed (above/below video)
	
	// Playback
	playbackUrl?: string;
	embedUrl?: string;
	recordingReady?: boolean;
	
	// Live tracking
	liveStartedAt?: string;
	liveEndedAt?: string;
	
	// Legacy Cloudflare fields (for backward compatibility during migration)
	streamKey?: string;
	rtmpUrl?: string;
	cloudflareInputId?: string;
	cloudflareStreamId?: string;
	legacyCloudflareInputId?: string; // Preserved during migration
	
	// Metadata
	isVisible?: boolean;
	createdAt: string;
	updatedAt: string;
	createdBy: string;
	
	// Calculator integration
	calculatorServiceType?: string;
	calculatorServiceIndex?: number;
	serviceHash?: string;
	lastSyncedAt?: string;
	syncStatus?: string;
}
