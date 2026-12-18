import { describe, it, expect } from 'vitest';
import { liveStreamEventUpdate } from './muxLiveEvents';

const now = '2026-12-18T12:00:00.000Z';

describe('liveStreamEventUpdate', () => {
	it('keeps the stream live on disconnect (handoff / network blip)', () => {
		const u = liveStreamEventUpdate(
			'video.live_stream.disconnected',
			{ status: 'live', mux: { streamingStatus: 'active' } },
			now
		)!;
		expect(u.status).toBeUndefined();
		expect(u.liveEndedAt).toBeUndefined();
		expect(u['mux.streamingStatus']).toBe('disconnected');
		expect(u['mux.disconnectedAt']).toBe(now);
	});

	it('flips back to active when the next device connects', () => {
		for (const type of ['video.live_stream.connected', 'video.live_stream.recording']) {
			const u = liveStreamEventUpdate(
				type,
				{ status: 'live', mux: { streamingStatus: 'disconnected' } },
				now
			)!;
			expect(u['mux.streamingStatus']).toBe('active');
			expect(u['mux.disconnectedAt']).toBeNull();
		}
	});

	it('does not mark a fresh connection live before Mux reports active', () => {
		const u = liveStreamEventUpdate(
			'video.live_stream.connected',
			{ status: 'scheduled', mux: { streamingStatus: 'idle' } },
			now
		)!;
		expect(u['mux.streamingStatus']).toBeUndefined();
		expect(u.status).toBeUndefined();
	});

	it('sets live on active without resetting the start time on reconnect', () => {
		const first = liveStreamEventUpdate('video.live_stream.active', { status: 'scheduled' }, now)!;
		expect(first.status).toBe('live');
		expect(first.liveStartedAt).toBe(now);

		const again = liveStreamEventUpdate(
			'video.live_stream.active',
			{ status: 'live', mux: { streamingStatus: 'disconnected' } },
			now
		)!;
		expect(again.liveStartedAt).toBeUndefined();
		expect(again['mux.streamingStatus']).toBe('active');
	});

	it('ends on idle without downgrading completed', () => {
		expect(liveStreamEventUpdate('video.live_stream.idle', { status: 'live' }, now)!.status).toBe(
			'ended'
		);
		expect(
			liveStreamEventUpdate('video.live_stream.idle', { status: 'completed' }, now)!.status
		).toBe('completed');
	});

	it('ignores unrelated events', () => {
		expect(liveStreamEventUpdate('video.asset.ready', {}, now)).toBeNull();
	});
});
