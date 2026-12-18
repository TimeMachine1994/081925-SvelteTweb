/**
 * MUX LIVE STREAM WEBHOOK STATE TRANSITIONS
 *
 * Pure mapping from a Mux live-stream webhook event to the Firestore update
 * for our stream doc. Key rule: a `disconnected` event is NOT the end of a
 * stream — Mux keeps it active for `reconnect_window` seconds (camera
 * handoffs, network blips) and only `idle` means it's over. Marking the
 * stream ended on disconnect drops viewers off the live player.
 */
export type LiveStreamEventType =
	| 'video.live_stream.connected'
	| 'video.live_stream.recording'
	| 'video.live_stream.active'
	| 'video.live_stream.disconnected'
	| 'video.live_stream.idle';

export const LIVE_STREAM_EVENTS: readonly string[] = [
	'video.live_stream.connected',
	'video.live_stream.recording',
	'video.live_stream.active',
	'video.live_stream.disconnected',
	'video.live_stream.idle'
];

export interface CurrentStreamState {
	status?: string;
	mux?: { streamingStatus?: string } | null;
}

export function liveStreamEventUpdate(
	eventType: string,
	current: CurrentStreamState,
	nowIso: string
): Record<string, unknown> | null {
	const wasDisconnected = current.mux?.streamingStatus === 'disconnected';

	switch (eventType) {
		case 'video.live_stream.active': {
			const update: Record<string, unknown> = {
				status: 'live',
				'mux.streamingStatus': 'active',
				'mux.disconnectedAt': null,
				'mux.lastConnectedAt': nowIso,
				updatedAt: nowIso
			};
			// A reconnect within the window must not reset the service start time.
			if (current.status !== 'live') update.liveStartedAt = nowIso;
			return update;
		}

		case 'video.live_stream.connected':
		case 'video.live_stream.recording':
			// Only a REconnect flips back to active; a fresh start waits for
			// `active` (when playback is actually available).
			return wasDisconnected
				? {
						'mux.streamingStatus': 'active',
						'mux.disconnectedAt': null,
						'mux.lastConnectedAt': nowIso,
						updatedAt: nowIso
					}
				: { 'mux.lastConnectedAt': nowIso, updatedAt: nowIso };

		case 'video.live_stream.disconnected':
			return {
				'mux.streamingStatus': 'disconnected',
				'mux.disconnectedAt': nowIso,
				updatedAt: nowIso
			};

		case 'video.live_stream.idle':
			return {
				status: current.status === 'completed' ? 'completed' : 'ended',
				'mux.streamingStatus': 'idle',
				'mux.disconnectedAt': null,
				liveEndedAt: nowIso,
				updatedAt: nowIso
			};

		default:
			return null;
	}
}
