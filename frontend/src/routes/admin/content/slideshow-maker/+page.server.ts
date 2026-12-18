import { error } from '@sveltejs/kit';
import { requireAdmin } from '$lib/server/adminGuard';
import { hasPermission } from '$lib/admin/permissions';
import { getMemorial } from '$lib/server/db/repos/memorials';
import type { PageServerLoad } from './$types';

/**
 * Slideshow Maker. Rendering happens entirely in the browser; the optional
 * memorial (`?memorialId=`) enables "Attach" to its Tribute Videos gallery.
 */
export const load: PageServerLoad = async ({ locals, url }) => {
	const admin = requireAdmin(locals, { resource: 'memorial', action: 'read' });

	const memorialId = url.searchParams.get('memorialId');
	let memorial: { id: string; lovedOneName: string; fullSlug: string } | null = null;
	if (memorialId) {
		const record = await getMemorial(memorialId);
		if (!record) throw error(404, 'Memorial not found');
		memorial = {
			id: record.id,
			lovedOneName: String(record.lovedOneName || 'Memorial'),
			fullSlug: String(record.fullSlug || '')
		};
	}

	return { memorial, canAttach: hasPermission(admin, 'memorial', 'update') };
};
