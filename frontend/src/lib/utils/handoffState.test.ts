import { describe, it, expect } from 'vitest';
import { deriveHandoffState, formatCountdown } from './handoffState';

const now = new Date('2026-12-18T12:00:00.000Z');
const base = { reconnectWindow: 60, disconnectedAt: null, now };

describe('deriveHandoffState', () => {
	it('is offline when Mux is idle', () => {
		expect(deriveHandoffState({ ...base, muxStatus: 'idle', streamingStatus: 'idle' })).toEqual({
			kind: 'offline'
		});
	});

	it('is live when Mux is active and connected', () => {
		expect(
			deriveHandoffState({ ...base, muxStatus: 'active', streamingStatus: 'active' }).kind
		).toBe('live');
	});

	it('counts down while waiting for the next device', () => {
		expect(
			deriveHandoffState({
				...base,
				muxStatus: 'active',
				streamingStatus: 'disconnected',
				disconnectedAt: '2026-12-18T11:59:40.000Z'
			})
		).toEqual({ kind: 'waiting', secondsLeft: 40 });
	});

	it('is ending once the window has elapsed but Mux is not idle yet', () => {
		expect(
			deriveHandoffState({
				...base,
				muxStatus: 'active',
				streamingStatus: 'disconnected',
				disconnectedAt: '2026-12-18T11:58:00.000Z'
			}).kind
		).toBe('ending');
	});

	it('reports disabled streams', () => {
		expect(deriveHandoffState({ ...base, muxStatus: 'disabled', streamingStatus: null }).kind).toBe(
			'disabled'
		);
	});
});

describe('formatCountdown', () => {
	it('formats m:ss and clamps at zero', () => {
		expect(formatCountdown(52)).toBe('0:52');
		expect(formatCountdown(65)).toBe('1:05');
		expect(formatCountdown(-3)).toBe('0:00');
	});
});
