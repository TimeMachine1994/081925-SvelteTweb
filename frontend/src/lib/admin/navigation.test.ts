import { describe, it, expect } from 'vitest';
import {
	ADMIN_NAV,
	getAccessibleNav,
	getBreadcrumbs,
	isFullscreenRoute,
	isNavItemActive
} from './navigation';
import { canFor } from './context';

describe('isNavItemActive', () => {
	it('matches the dashboard exactly', () => {
		expect(isNavItemActive('/admin', '/admin')).toBe(true);
		expect(isNavItemActive('/admin/services/memorials', '/admin')).toBe(false);
	});

	it('matches sub-pages of an item', () => {
		expect(
			isNavItemActive('/admin/services/memorials/abc/settings', '/admin/services/memorials')
		).toBe(true);
		expect(isNavItemActive('/admin/services/memorials/', '/admin/services/memorials')).toBe(true);
	});

	it('does not match sibling paths sharing a prefix', () => {
		expect(isNavItemActive('/admin/services/memorialsX', '/admin/services/memorials')).toBe(false);
	});
});

describe('getBreadcrumbs', () => {
	it('builds Admin / Domain / Item for a top-level page', () => {
		expect(getBreadcrumbs('/admin/services/memorials')).toEqual([
			{ label: 'Admin', href: '/admin' },
			{ label: 'Services' },
			{ label: 'Memorials', href: '/admin/services/memorials' }
		]);
	});

	it('appends the current label on nested pages', () => {
		const crumbs = getBreadcrumbs('/admin/services/receipts/r1', 'Receipt Details');
		expect(crumbs.at(-1)).toEqual({
			label: 'Receipt Details',
			href: '/admin/services/receipts/r1'
		});
		expect(crumbs).toHaveLength(4);
	});

	it('never links the domain crumb', () => {
		for (const crumb of getBreadcrumbs('/admin/wiki/some-page', 'Some Page')) {
			if (crumb.label === 'System') expect(crumb.href).toBeUndefined();
		}
	});

	it('returns just Admin for unknown paths', () => {
		expect(getBreadcrumbs('/admin/unknown')).toEqual([{ label: 'Admin', href: '/admin' }]);
	});
});

describe('isFullscreenRoute', () => {
	it('flags the video switcher only', () => {
		expect(isFullscreenRoute('/admin/services/memorials/[memorialId]/switcher')).toBe(true);
		expect(isFullscreenRoute('/admin/services/memorials/[memorialId]/broadcast')).toBe(false);
		expect(isFullscreenRoute(null)).toBe(false);
	});
});

describe('getAccessibleNav', () => {
	const ids = (role: string) =>
		getAccessibleNav(canFor({ uid: 'u', email: 'e', adminRole: role })).flatMap((d) =>
			d.items.map((i) => i.id)
		);

	it('hides system pages from customer support', () => {
		const items = ids('customer_support');
		expect(items).not.toContain('database');
		expect(items).not.toContain('wiki');
		expect(items).toContain('memorials');
	});

	it('shows every read item, including recordings, to read-only admins', () => {
		const readItems = ADMIN_NAV.flatMap((d) =>
			d.items.filter((i) => i.requiredPermission?.action !== 'update').map((i) => i.id)
		);
		expect(ids('readonly_admin')).toEqual(readItems);
		expect(readItems).toContain('recordings');
	});

	it('shows Admin Logins to super admins only', () => {
		expect(ids('super_admin')).toContain('admin-logins');
		expect(ids('content_admin')).not.toContain('admin-logins');
		expect(ids('readonly_admin')).not.toContain('admin-logins');
	});
});
