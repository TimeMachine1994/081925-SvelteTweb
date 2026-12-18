/**
 * Automatic livestream provisioning.
 *
 * When a memorial becomes paid (Stripe checkout, invoice, or admin "Mark
 * Paid"), the main service should already have an RTMP stream + a livestream
 * content block — admins shouldn't have to add one by hand before they can
 * copy credentials into OBS.
 *
 * `ensureMainLivestream` is idempotent and safe to call repeatedly (Stripe
 * retries, webhook + receipt page racing, admin clicking the button):
 * - an existing non-deleted stream is reused, never duplicated;
 * - the new stream gets a deterministic id (`${memorialId}-main`) claimed with
 *   create-if-absent, so concurrent callers can't both create one;
 * - a stream whose Mux creation failed is completed on the next call;
 * - if every stream on the memorial was deleted, automatic triggers respect
 *   that and do nothing (the admin button passes `force`).
 *
 * It never throws: failures are recorded on the memorial
 * (`livestreamProvisioning`) and surfaced in the admin Broadcast section.
 */
import {
	acquireProvisioningLock,
	claimStream,
	listByMemorial,
	updateStream,
	type StreamRecord
} from '$lib/server/db/repos/streams';
import {
	appendLivestreamBlockIfMissing,
	getMemorial,
	updateMemorialFields,
	type MemorialRecord
} from '$lib/server/db/repos/memorials';
import { buildStreamDoc, createRtmpMuxConfig } from '$lib/server/streamDocs';
import { serviceStreamText } from '$lib/utils/streamTitles';
import { zonedToUtc } from '$lib/utils/scheduleTime';

export type ProvisionTrigger =
	| 'stripe_checkout'
	| 'stripe_payment_intent'
	| 'invoice'
	| 'manual_payment'
	| 'admin';

export interface ProvisionOptions {
	trigger: ProvisionTrigger;
	actorUid?: string | null;
	actorEmail?: string | null;
	/** Create even if all previous streams were deleted (admin button only). */
	force?: boolean;
}

export interface ProvisionResult {
	outcome: 'created' | 'existing' | 'skipped' | 'failed';
	streamId?: string;
	blockAdded?: boolean;
	reason?: string;
}

/** A provisioning lock older than this is assumed abandoned (crashed function). */
const LOCK_STALE_MS = 2 * 60 * 1000;

type ServiceLike = {
	location?: { name?: string | null; address?: string | null } | null;
	time?: { date?: string | null; time?: string | null; isUnknown?: boolean } | null;
};

function pick(obj: unknown, path: string): unknown {
	return path
		.split('.')
		.reduce<unknown>((cur, key) => (cur as Record<string, unknown> | undefined)?.[key], obj);
}

/** The booked main service, from wherever the schedule flow stored it. */
function mainService(memorial: MemorialRecord): ServiceLike | null {
	for (const path of [
		'services.main',
		'calculatorConfig.autoSave.formData.mainService',
		'calculatorConfig.formData.mainService'
	]) {
		const svc = pick(memorial, path) as ServiceLike | undefined;
		if (svc && (svc.location || svc.time)) return svc;
	}
	return null;
}

/** Title, description and UTC start time for the main-service stream. */
export function mainStreamFields(memorial: MemorialRecord): {
	title: string;
	description: string;
	scheduledStartTime: string | null;
} {
	const svc = mainService(memorial);
	const locationName = svc?.location?.name?.trim() || 'Location 1';
	const lovedOneName = typeof memorial.lovedOneName === 'string' ? memorial.lovedOneName : '';
	const { title, description } = serviceStreamText('main', locationName, lovedOneName);
	const address = svc?.location?.address?.trim();

	// Service date/time are business-local wall-clock values — convert in the
	// business timezone, not the server's (UTC).
	const date = svc?.time?.date;
	const time = svc?.time?.time;
	const start = date && time && !svc?.time?.isUnknown ? zonedToUtc(date, time) : null;

	return {
		title,
		description: address ? `${description} - ${address}` : description,
		scheduledStartTime: start ? start.toISOString() : null
	};
}

const isDeleted = (s: StreamRecord) => (s as { isDeleted?: boolean }).isDeleted === true;
const isAuto = (s: StreamRecord) => !!(s as { autoProvisioning?: unknown }).autoProvisioning;
const hasLiveStream = (s: StreamRecord) =>
	!!(s.mux as { liveStreamId?: string } | undefined)?.liveStreamId;

/** Creates the Mux live stream for an auto-provisioned stream doc and saves credentials. */
async function fillMux(streamId: string, title: string, lockHeld: boolean): Promise<boolean> {
	if (!lockHeld && !(await acquireProvisioningLock(streamId, LOCK_STALE_MS))) return false;
	try {
		const mux = await createRtmpMuxConfig(title);
		await updateStream(streamId, {
			mux,
			'autoProvisioning.status': 'done',
			'autoProvisioning.lockedAt': null,
			'autoProvisioning.error': null,
			updatedAt: new Date().toISOString()
		});
		return true;
	} catch (err) {
		await updateStream(streamId, {
			'autoProvisioning.status': 'failed',
			'autoProvisioning.lockedAt': null,
			'autoProvisioning.error': err instanceof Error ? err.message : String(err)
		}).catch(() => {});
		throw err;
	}
}

async function record(
	memorialId: string,
	opts: ProvisionOptions,
	result: ProvisionResult
): Promise<ProvisionResult> {
	try {
		await updateMemorialFields(memorialId, {
			livestreamProvisioning: {
				status: result.outcome,
				streamId: result.streamId ?? null,
				reason: result.reason ?? null,
				trigger: opts.trigger,
				at: new Date().toISOString()
			}
		});
	} catch (err) {
		console.error('❌ [PROVISION] Failed to record provisioning status:', err);
	}
	return result;
}

export async function ensureMainLivestream(
	memorialId: string,
	opts: ProvisionOptions
): Promise<ProvisionResult> {
	const tag = `[PROVISION ${memorialId} via ${opts.trigger}]`;
	try {
		const memorial = await getMemorial(memorialId);
		if (!memorial) return { outcome: 'skipped', reason: 'memorial_not_found' };

		const streams = await listByMemorial(memorialId);
		const active = streams.filter((s) => !isDeleted(s));

		if (active.length === 0 && streams.length > 0 && !opts.force) {
			console.log(`ℹ️ ${tag} All streams were deleted by an admin — not recreating`);
			return record(memorialId, opts, { outcome: 'skipped', reason: 'streams_deleted' });
		}

		const existing =
			active.find((s) => s.calculatorServiceType === 'main') ??
			active.find(isAuto) ??
			active[0];

		if (existing) {
			// Complete a stream left half-provisioned by an earlier failed attempt.
			if (isAuto(existing) && !hasLiveStream(existing)) {
				await fillMux(existing.id, existing.title, false);
			}
			// Only (re)attach blocks for streams generated from the booking; an
			// admin-made stream without a block was deliberately left off the page.
			const blockAdded =
				isAuto(existing) || existing.calculatorServiceType === 'main'
					? await appendLivestreamBlockIfMissing(memorialId, existing.id)
					: false;
			return record(memorialId, opts, { outcome: 'existing', streamId: existing.id, blockAdded });
		}

		const fields = mainStreamFields(memorial);
		const baseId = `${memorialId}-main`;
		const streamId = streams.some((s) => s.id === baseId) ? `${baseId}-${Date.now()}` : baseId;

		const claimed = await claimStream(streamId, {
			...buildStreamDoc({
				memorialId,
				...fields,
				sourceType: 'rtmp',
				mux: { recordingReady: false },
				createdBy: opts.actorUid || 'system',
				createdByEmail: opts.actorEmail
			}),
			calculatorServiceType: 'main',
			autoProvisioning: {
				trigger: opts.trigger,
				status: 'pending',
				lockedAt: Date.now(),
				createdAt: new Date().toISOString()
			}
		});

		if (!claimed) {
			// Another caller claimed it a moment ago and is creating the Mux stream.
			console.log(`ℹ️ ${tag} Stream ${streamId} already claimed by a concurrent call`);
			return { outcome: 'existing', streamId };
		}

		await fillMux(streamId, fields.title, true);
		const blockAdded = await appendLivestreamBlockIfMissing(memorialId, streamId);
		console.log(`✅ ${tag} Created stream ${streamId} (block added: ${blockAdded})`);
		return record(memorialId, opts, { outcome: 'created', streamId, blockAdded });
	} catch (err) {
		const reason = err instanceof Error ? err.message : String(err);
		console.error(`❌ ${tag} Failed:`, err);
		return record(memorialId, opts, { outcome: 'failed', reason });
	}
}
