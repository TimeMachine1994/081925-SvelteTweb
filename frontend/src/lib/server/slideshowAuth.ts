import { json } from '@sveltejs/kit';
import { hasPermission } from '$lib/admin/permissions';

/**
 * Auth for the Slideshow Maker API: admin with `memorial:update` (attaching
 * changes the memorial's content). Returns a JSON error response, or null.
 */
export function slideshowAuthError(locals: App.Locals): Response | null {
	const user = locals.user;
	if (!user) return json({ error: 'Authentication required' }, { status: 401 });
	const adminUser = { uid: user.uid, email: user.email || '', adminRole: user.adminRole };
	if (user.role !== 'admin' || !hasPermission(adminUser, 'memorial', 'update')) {
		return json({ error: 'Permission denied' }, { status: 403 });
	}
	return null;
}
