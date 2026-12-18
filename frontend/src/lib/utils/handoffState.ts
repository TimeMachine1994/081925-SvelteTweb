/**
 * CAMERA HANDOFF STATE
 *
 * Derives what the admin "Camera handoff" panel should show from the Mux
 * live stream status plus our webhook-maintained fields. During a hard
 * handoff Mux keeps the stream `active` for `reconnect_window` seconds after
 * the first device disconnects, waiting for the next one.
 */
export type HandoffState =
	| { kind: 'offline' }
	| { kind: 'live' }
	| { kind: 'waiting'; secondsLeft: number }
	| { kind: 'ending' }
	| { kind: 'disabled' };

export interface HandoffInput {
	muxStatus: string | null | undefined;
	streamingStatus: string | null | undefined;
	disconnectedAt: string | null | undefined;
	reconnectWindow: number | null | undefined;
	now: Date;
}

export function deriveHandoffState(input: HandoffInput): HandoffState {
	const { muxStatus, streamingStatus, disconnectedAt, reconnectWindow, now } = input;
	if (muxStatus === 'disabled') return { kind: 'disabled' };
	if (muxStatus !== 'active') return { kind: 'offline' };
	if (streamingStatus !== 'disconnected') return { kind: 'live' };

	const window = reconnectWindow ?? 0;
	const since = disconnectedAt ? new Date(disconnectedAt).getTime() : NaN;
	if (Number.isNaN(since)) return { kind: 'waiting', secondsLeft: window };

	const secondsLeft = Math.ceil(window - (now.getTime() - since) / 1000);
	return secondsLeft > 0 ? { kind: 'waiting', secondsLeft } : { kind: 'ending' };
}

/** Formats seconds as m:ss for the countdown. */
export function formatCountdown(seconds: number): string {
	const s = Math.max(0, Math.floor(seconds));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
