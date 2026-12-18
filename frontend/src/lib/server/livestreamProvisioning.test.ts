import { describe, it, expect, beforeEach, vi } from 'vitest';

const streamsRepo = vi.hoisted(() => ({
	listByMemorial: vi.fn(),
	claimStream: vi.fn(),
	acquireProvisioningLock: vi.fn(),
	updateStream: vi.fn()
}));
const memorialsRepo = vi.hoisted(() => ({
	getMemorial: vi.fn(),
	appendLivestreamBlockIfMissing: vi.fn(),
	updateMemorialFields: vi.fn()
}));
const mux = vi.hoisted(() => ({ createMuxLiveStream: vi.fn() }));

vi.mock('$lib/server/db/repos/streams', () => streamsRepo);
vi.mock('$lib/server/db/repos/memorials', () => memorialsRepo);
vi.mock('$lib/server/mux', () => mux);

import { ensureMainLivestream, mainStreamFields } from './livestreamProvisioning';

const memorial = {
	id: 'm1',
	lovedOneName: 'Jane Doe',
	services: {
		main: {
			location: { name: 'St. Mary', address: '1 Main St', isUnknown: false },
			time: { date: '2026-07-04', time: '10:30', isUnknown: false },
			hours: 2
		}
	}
};

describe('mainStreamFields', () => {
	it('builds title, description and a business-timezone start time', () => {
		expect(mainStreamFields(memorial)).toEqual({
			title: 'Celebration of Life for Jane Doe',
			description: 'Memorial service at St. Mary - 1 Main St',
			// 10:30 EDT == 14:30 UTC
			scheduledStartTime: '2026-07-04T14:30:00.000Z'
		});
	});

	it('handles standard time (EST)', () => {
		const m = { ...memorial, services: { main: { ...memorial.services.main, time: { date: '2026-12-01', time: '09:00' } } } };
		expect(mainStreamFields(m).scheduledStartTime).toBe('2026-12-01T14:00:00.000Z');
	});

	it('leaves the stream unscheduled when date or time is missing', () => {
		const m = { id: 'm1', lovedOneName: '', services: { main: { location: { name: '' }, time: { date: '2026-12-01', time: null } } } };
		expect(mainStreamFields(m)).toEqual({
			title: 'Location 1 Service',
			description: 'Memorial service at Location 1',
			scheduledStartTime: null
		});
	});

	it('falls back to calculator form data', () => {
		const m = {
			id: 'm1',
			lovedOneName: 'Bob',
			calculatorConfig: { formData: { mainService: { location: { name: 'Hall' }, time: { date: '2026-07-04', time: '13:00' } } } }
		};
		expect(mainStreamFields(m).scheduledStartTime).toBe('2026-07-04T17:00:00.000Z');
	});
});

describe('ensureMainLivestream', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		memorialsRepo.getMemorial.mockResolvedValue(memorial);
		memorialsRepo.appendLivestreamBlockIfMissing.mockResolvedValue(true);
		memorialsRepo.updateMemorialFields.mockResolvedValue(undefined);
		streamsRepo.listByMemorial.mockResolvedValue([]);
		streamsRepo.claimStream.mockResolvedValue(true);
		streamsRepo.acquireProvisioningLock.mockResolvedValue(true);
		streamsRepo.updateStream.mockResolvedValue(undefined);
		mux.createMuxLiveStream.mockResolvedValue({
			id: 'mux-ls-1',
			playbackId: 'pb-1',
			rtmpUrl: 'rtmps://global-live.mux.com:443/app',
			streamKey: 'sk-1'
		});
	});

	it('creates a stream with RTMP credentials and a block when none exist', async () => {
		const result = await ensureMainLivestream('m1', { trigger: 'stripe_checkout' });

		expect(result).toEqual({ outcome: 'created', streamId: 'm1-main', blockAdded: true });
		const [id, doc] = streamsRepo.claimStream.mock.calls[0];
		expect(id).toBe('m1-main');
		expect(doc).toMatchObject({
			memorialId: 'm1',
			title: 'Celebration of Life for Jane Doe',
			status: 'scheduled',
			scheduledStartTime: '2026-07-04T14:30:00.000Z',
			sourceType: 'rtmp',
			calculatorServiceType: 'main',
			createdBy: 'system'
		});
		expect(mux.createMuxLiveStream).toHaveBeenCalledTimes(1);
		expect(streamsRepo.updateStream).toHaveBeenCalledWith(
			'm1-main',
			expect.objectContaining({
				mux: expect.objectContaining({ liveStreamId: 'mux-ls-1', streamKey: 'sk-1' })
			})
		);
		expect(memorialsRepo.appendLivestreamBlockIfMissing).toHaveBeenCalledWith('m1', 'm1-main');
		expect(memorialsRepo.updateMemorialFields).toHaveBeenCalledWith(
			'm1',
			expect.objectContaining({
				livestreamProvisioning: expect.objectContaining({ status: 'created', streamId: 'm1-main' })
			})
		);
	});

	it('is idempotent: an existing provisioned stream is reused, no new Mux stream', async () => {
		streamsRepo.listByMemorial.mockResolvedValue([
			{ id: 'm1-main', title: 't', calculatorServiceType: 'main', autoProvisioning: {}, mux: { liveStreamId: 'x' } }
		]);
		const result = await ensureMainLivestream('m1', { trigger: 'stripe_checkout' });
		expect(result.outcome).toBe('existing');
		expect(streamsRepo.claimStream).not.toHaveBeenCalled();
		expect(mux.createMuxLiveStream).not.toHaveBeenCalled();
	});

	it('adopts a stream created by the schedule flow and attaches its block', async () => {
		streamsRepo.listByMemorial.mockResolvedValue([
			{ id: 'auto123', title: 't', calculatorServiceType: 'main', mux: { liveStreamId: 'x' } }
		]);
		const result = await ensureMainLivestream('m1', { trigger: 'invoice' });
		expect(result).toMatchObject({ outcome: 'existing', streamId: 'auto123', blockAdded: true });
		expect(memorialsRepo.appendLivestreamBlockIfMissing).toHaveBeenCalledWith('m1', 'auto123');
	});

	it('does not add a block to an admin-made stream', async () => {
		streamsRepo.listByMemorial.mockResolvedValue([{ id: 's1', title: 't', mux: { liveStreamId: 'x' } }]);
		const result = await ensureMainLivestream('m1', { trigger: 'manual_payment' });
		expect(result).toMatchObject({ outcome: 'existing', streamId: 's1', blockAdded: false });
		expect(memorialsRepo.appendLivestreamBlockIfMissing).not.toHaveBeenCalled();
	});

	it('completes a half-provisioned stream from an earlier failed attempt', async () => {
		streamsRepo.listByMemorial.mockResolvedValue([
			{ id: 'm1-main', title: 'T', calculatorServiceType: 'main', autoProvisioning: { status: 'failed' }, mux: {} }
		]);
		await ensureMainLivestream('m1', { trigger: 'admin' });
		expect(streamsRepo.acquireProvisioningLock).toHaveBeenCalledWith('m1-main', expect.any(Number));
		expect(mux.createMuxLiveStream).toHaveBeenCalledTimes(1);
	});

	it('does not double-create when another caller holds the lock', async () => {
		streamsRepo.listByMemorial.mockResolvedValue([
			{ id: 'm1-main', title: 'T', autoProvisioning: { status: 'pending' }, mux: {} }
		]);
		streamsRepo.acquireProvisioningLock.mockResolvedValue(false);
		await ensureMainLivestream('m1', { trigger: 'stripe_checkout' });
		expect(mux.createMuxLiveStream).not.toHaveBeenCalled();
	});

	it('returns existing when a concurrent call already claimed the id', async () => {
		streamsRepo.claimStream.mockResolvedValue(false);
		const result = await ensureMainLivestream('m1', { trigger: 'stripe_checkout' });
		expect(result).toEqual({ outcome: 'existing', streamId: 'm1-main' });
		expect(mux.createMuxLiveStream).not.toHaveBeenCalled();
	});

	it('respects admin deletion on automatic triggers', async () => {
		streamsRepo.listByMemorial.mockResolvedValue([{ id: 'm1-main', title: 't', isDeleted: true }]);
		const result = await ensureMainLivestream('m1', { trigger: 'stripe_checkout' });
		expect(result).toEqual({ outcome: 'skipped', reason: 'streams_deleted' });
		expect(streamsRepo.claimStream).not.toHaveBeenCalled();
	});

	it('admin force recreates after deletion using a fresh id', async () => {
		streamsRepo.listByMemorial.mockResolvedValue([{ id: 'm1-main', title: 't', isDeleted: true }]);
		const result = await ensureMainLivestream('m1', { trigger: 'admin', force: true, actorUid: 'u1' });
		expect(result.outcome).toBe('created');
		expect(streamsRepo.claimStream.mock.calls[0][0]).toMatch(/^m1-main-\d+$/);
		expect(streamsRepo.claimStream.mock.calls[0][1]).toMatchObject({ createdBy: 'u1' });
	});

	it('never throws; records the failure on the memorial', async () => {
		mux.createMuxLiveStream.mockRejectedValue(new Error('Mux down'));
		const result = await ensureMainLivestream('m1', { trigger: 'stripe_checkout' });
		expect(result).toEqual({ outcome: 'failed', reason: 'Mux down' });
		expect(streamsRepo.updateStream).toHaveBeenCalledWith(
			'm1-main',
			expect.objectContaining({ 'autoProvisioning.status': 'failed' })
		);
		expect(memorialsRepo.appendLivestreamBlockIfMissing).not.toHaveBeenCalled();
		expect(memorialsRepo.updateMemorialFields).toHaveBeenCalledWith(
			'm1',
			expect.objectContaining({
				livestreamProvisioning: expect.objectContaining({ status: 'failed', reason: 'Mux down' })
			})
		);
	});
});
