import { createMuxLiveStream } from '$lib/server/mux';

/** Mux settings for an RTMP stream, from a freshly created Mux live stream. */
export async function createRtmpMuxConfig(title: string): Promise<Record<string, unknown>> {
	const live = await createMuxLiveStream(title, { reconnectWindow: 60, reducedLatency: true });
	return {
		liveStreamId: live.id,
		playbackId: live.playbackId,
		rtmpUrl: live.rtmpUrl,
		streamKey: live.streamKey,
		recordingReady: false,
		streamingStatus: 'idle',
		reconnectWindow: 60
	};
}

/**
 * Base stream document. Used by the admin "add livestream block" route and by
 * automatic provisioning after payment so both produce identical streams.
 */
export function buildStreamDoc(input: {
	memorialId: string;
	title: string;
	description?: string;
	scheduledStartTime?: string | null;
	sourceType: 'rtmp' | 'upload';
	mux: Record<string, unknown>;
	createdBy: string;
	createdByEmail?: string | null;
}): Record<string, unknown> {
	const now = new Date().toISOString();
	return {
		title: input.title,
		description: input.description || '',
		scheduledStartTime: input.scheduledStartTime || null,
		status: input.scheduledStartTime ? 'scheduled' : 'ready',
		visibility: 'public',
		memorialId: input.memorialId,
		sourceType: input.sourceType,
		createdAt: now,
		updatedAt: now,
		createdBy: input.createdBy,
		createdByEmail: input.createdByEmail ?? null,
		mux: input.mux,
		// Firestore Chat Configuration
		chat: {
			enabled: true,
			locked: false,
			archived: false,
			messageCount: 0,
			participantCount: 0,
			moderationMode: 'manual'
		},
		isVisible: true
	};
}
