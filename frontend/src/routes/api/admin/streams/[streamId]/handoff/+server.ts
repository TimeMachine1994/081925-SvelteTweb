import { json } from '@sveltejs/kit';
import type { RequestEvent, RequestHandler } from './$types';
import { adminDb } from '$lib/server/firebase';
import { hasPermission } from '$lib/admin/permissions';
import {
	HANDOFF_RECONNECT_WINDOW,
	STANDBY_SLATE_URL,
	getMuxLiveStream,
	prepareMuxLiveStreamForHandoff
} from '$lib/server/mux';
import { deriveHandoffState } from '$lib/utils/handoffState';
import { extractUserContext, logAdminAction } from '$lib/server/auditLogger';

/**
 * Camera handoff status + preparation for one livestream (admin only).
 *
 * GET  → live Mux status, reconnect window, stand-by slate readiness and the
 *        derived handoff state (offline / live / waiting / ending). Never
 *        returns the stream key.
 * POST { action: 'prepare' } → sets the branded stand-by slate and a
 *        reconnect window of at least 60 s on the Mux live stream.
 */
function denied(event: RequestEvent, action: 'read' | 'update') {
	const user = event.locals.user;
	if (!user) return json({ error: 'Authentication required' }, { status: 401 });
	const adminUser = { uid: user.uid, email: user.email || '', adminRole: user.adminRole };
	if (user.role !== 'admin' || !hasPermission(adminUser, 'stream', action)) {
		return json({ error: 'Permission denied' }, { status: 403 });
	}
	return null;
}

async function loadMuxStream(streamId: string) {
	const doc = await adminDb.collection('streams').doc(streamId).get();
	const data = doc.data();
	if (!doc.exists || !data || data.isDeleted === true || !data.mux?.liveStreamId) return null;
	return data;
}

export const GET: RequestHandler = async (event) => {
	const blocked = denied(event, 'read');
	if (blocked) return blocked;

	const data = await loadMuxStream(event.params.streamId);
	if (!data) return json({ error: 'Mux livestream not found' }, { status: 404 });

	try {
		const live = await getMuxLiveStream(data.mux.liveStreamId);
		const now = new Date();
		const reconnectWindow = live.reconnect_window ?? 0;
		return json({
			muxStatus: live.status,
			reconnectWindow,
			reconnectWindowOk: reconnectWindow >= HANDOFF_RECONNECT_WINDOW,
			slateReady: live.reconnect_slate_url === STANDBY_SLATE_URL,
			streamingStatus: data.mux.streamingStatus ?? null,
			disconnectedAt: data.mux.disconnectedAt ?? null,
			lastConnectedAt: data.mux.lastConnectedAt ?? null,
			activeIngestProtocol: live.active_ingest_protocol ?? null,
			state: deriveHandoffState({
				muxStatus: live.status,
				streamingStatus: data.mux.streamingStatus,
				disconnectedAt: data.mux.disconnectedAt,
				reconnectWindow,
				now
			}),
			serverTime: now.toISOString()
		});
	} catch (err) {
		console.error('❌ [HANDOFF] Failed to read Mux live stream:', err);
		return json({ error: 'Could not reach Mux' }, { status: 502 });
	}
};

export const POST: RequestHandler = async (event) => {
	const blocked = denied(event, 'update');
	if (blocked) return blocked;

	const body = await event.request.json().catch(() => ({}));
	if (body?.action !== 'prepare') return json({ error: 'Unknown action' }, { status: 400 });

	const data = await loadMuxStream(event.params.streamId);
	if (!data) return json({ error: 'Mux livestream not found' }, { status: 404 });

	try {
		const live = await prepareMuxLiveStreamForHandoff(data.mux.liveStreamId);
		await logAdminAction(
			extractUserContext(event),
			'system_config_changed',
			event.params.streamId,
			{ operation: 'prepare_handoff', reconnectWindow: live.reconnect_window },
			true
		);
		return json({
			success: true,
			reconnectWindow: live.reconnect_window,
			appliesNextGoLive: live.status === 'active'
		});
	} catch (err) {
		console.error('❌ [HANDOFF] Failed to prepare Mux live stream:', err);
		return json({ error: 'Could not update the Mux livestream' }, { status: 502 });
	}
};
