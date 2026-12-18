import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { hasPermission } from '$lib/admin/permissions';
import { ensureMainLivestream } from '$lib/server/livestreamProvisioning';

/**
 * POST /api/admin/memorials/[memorialId]/provision-livestream
 *
 * Creates the main-service RTMP stream (+ livestream block) from the booking,
 * or reuses the existing one. Idempotent. Unlike the automatic payment
 * triggers, this also recreates a stream after all previous ones were deleted.
 */
export const POST: RequestHandler = async ({ params, locals }) => {
	if (!locals.user || locals.user.role !== 'admin') {
		throw error(403, 'Admin access required');
	}
	const adminUser = {
		uid: locals.user.uid,
		email: locals.user.email || '',
		adminRole: locals.user.adminRole
	};
	if (!hasPermission(adminUser, 'stream', 'create')) {
		throw error(403, 'You do not have permission to create streams');
	}

	const result = await ensureMainLivestream(params.memorialId, {
		trigger: 'admin',
		actorUid: locals.user.uid,
		actorEmail: locals.user.email,
		force: true
	});

	if (result.outcome === 'failed' || result.outcome === 'skipped') {
		return json(
			{ success: false, ...result, message: result.reason || 'Failed to create livestream' },
			{ status: result.reason === 'memorial_not_found' ? 404 : 500 }
		);
	}
	return json({ success: true, ...result });
};
