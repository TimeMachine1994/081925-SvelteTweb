/**
 * ADMIN NAVIGATION CONFIGURATION
 *
 * Domain-based navigation structure following ADMIN_REFACTOR_1_ARCHITECTURE.md
 */

import type { IconKey } from './icons';

export interface NavItem {
	id: string;
	label: string;
	href: string;
	icon: IconKey;
	description?: string;
	requiredPermission?: { resource: string; action: string };
}

export interface NavDomain {
	id: string;
	label: string;
	icon: IconKey;
	items: NavItem[];
}

/**
 * Primary admin navigation organized by domain
 */
export const ADMIN_NAV: NavDomain[] = [
	{
		id: 'dashboard',
		label: 'Dashboard',
		icon: 'dashboard',
		items: [
			{
				id: 'overview',
				label: 'Overview',
				href: '/admin',
				icon: 'overview',
				description: 'System overview and key metrics'
			}
		]
	},
	{
		id: 'services',
		label: 'Services',
		icon: 'services',
		items: [
			{
				id: 'memorials',
				label: 'Memorials',
				href: '/admin/services/memorials',
				icon: 'memorials',
				description: 'All memorial pages',
				requiredPermission: { resource: 'memorial', action: 'read' }
			},
			{
				id: 'streams',
				label: 'Streams',
				href: '/admin/services/streams',
				icon: 'streams',
				description: 'Livestreams across all memorials',
				requiredPermission: { resource: 'stream', action: 'read' }
			},
			{
				id: 'recordings',
				label: 'Recordings',
				href: '/admin/services/recordings',
				icon: 'recordings',
				description: 'Choose which recordings appear on memorial pages',
				requiredPermission: { resource: 'stream', action: 'read' }
			},
			{
				id: 'receipts',
				label: 'Receipts',
				href: '/admin/services/receipts',
				icon: 'receipts',
				description: 'Payment receipts and invoices',
				requiredPermission: { resource: 'memorial', action: 'read' }
			}
		]
	},
	{
		id: 'users',
		label: 'Users',
		icon: 'users',
		items: [
			{
				id: 'memorial-owners',
				label: 'Memorial Owners',
				href: '/admin/users/memorial-owners',
				icon: 'user',
				description: 'Family and individual users',
				requiredPermission: { resource: 'user', action: 'read' }
			},
			{
				id: 'funeral-directors',
				label: 'Funeral Directors',
				href: '/admin/users/funeral-directors',
				icon: 'funeral-directors',
				description: 'Funeral home accounts',
				requiredPermission: { resource: 'funeral_director', action: 'read' }
			}
		]
	},
	{
		id: 'content',
		label: 'Content',
		icon: 'content',
		items: [
			{
				id: 'blog',
				label: 'Blog Posts',
				href: '/admin/content/blog',
				icon: 'blog',
				description: 'Blog content management',
				requiredPermission: { resource: 'blog', action: 'read' }
			},
			{
				id: 'slideshow-maker',
				label: 'Slideshow Maker',
				href: '/admin/content/slideshow-maker',
				icon: 'image',
				description: 'Turn photos into a video with crossfades',
				requiredPermission: { resource: 'memorial', action: 'read' }
			}
		]
	},
	{
		id: 'system',
		label: 'System',
		icon: 'system',
		items: [
			{
				id: 'audit-logs',
				label: 'Audit Logs',
				href: '/admin/system/audit-logs',
				icon: 'audit-logs',
				description: 'System activity logs',
				requiredPermission: { resource: 'audit_log', action: 'read' }
			},
			{
				id: 'email-logs',
				label: 'Email Logs',
				href: '/admin/system/email-logs',
				icon: 'email-logs',
				description: 'Email audit trail — view all sent emails',
				requiredPermission: { resource: 'audit_log', action: 'read' }
			},
			{
				id: 'database',
				label: 'Database',
				href: '/admin/system/database',
				icon: 'database',
				description: 'Firestore collection CRUD console',
				requiredPermission: { resource: 'system', action: 'read' }
			},
			{
				id: 'admin-logins',
				label: 'Admin Logins',
				href: '/admin/system/admin-logins',
				icon: 'private',
				description: 'Email + password sign-in for admins (super admins only)',
				requiredPermission: { resource: 'system', action: 'update' }
			},
			{
				id: 'wiki',
				label: 'Wiki',
				href: '/admin/wiki',
				icon: 'wiki',
				description: 'Internal documentation',
				requiredPermission: { resource: 'system', action: 'read' }
			}
		]
	}
];

/**
 * Breadcrumb entry. Crumbs without an `href` render as plain text (e.g. the
 * nav domain, which has no page of its own).
 */
export interface Crumb {
	label: string;
	href?: string;
}

/** A header action button rendered by `AdminPage`. */
export interface AdminPageAction {
	label: string;
	icon?: IconKey;
	variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
	onclick?: () => void;
	href?: string;
	/** Open `href` in a new tab. */
	external?: boolean;
	disabled?: boolean;
	loading?: boolean;
}

/**
 * Routes rendered without the admin shell (sidebar/top bar) — full-screen
 * tools. These pages use a `+page@admin.svelte` layout reset.
 */
export const FULLSCREEN_ROUTE_IDS: readonly string[] = [
	'/admin/services/memorials/[memorialId]/switcher'
];

export function isFullscreenRoute(routeId: string | null | undefined): boolean {
	return !!routeId && FULLSCREEN_ROUTE_IDS.includes(routeId);
}

/**
 * Get nav items accessible to a user based on permissions
 */
export function getAccessibleNav(
	canAccess: (resource: string, action: string) => boolean
): NavDomain[] {
	return ADMIN_NAV.map((domain) => ({
		...domain,
		items: domain.items.filter((item) => {
			if (!item.requiredPermission) return true;
			return canAccess(item.requiredPermission.resource, item.requiredPermission.action);
		})
	})).filter((domain) => domain.items.length > 0);
}

/**
 * Whether a nav item should be highlighted for the current path. The
 * dashboard matches exactly; every other item also matches its sub-pages
 * (e.g. a memorial detail page highlights "Memorials").
 */
export function isNavItemActive(pathname: string, href: string): boolean {
	const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
	if (href === '/admin') return path === '/admin';
	return path === href || path.startsWith(href + '/');
}

/**
 * Find the nav item (and its domain) whose href is the longest prefix of
 * `pathname`.
 */
function findNavMatch(pathname: string): { domain: NavDomain; item: NavItem } | null {
	let best: { domain: NavDomain; item: NavItem } | null = null;
	for (const domain of ADMIN_NAV) {
		for (const item of domain.items) {
			if (item.href === '/admin') continue;
			if (isNavItemActive(pathname, item.href)) {
				if (!best || item.href.length > best.item.href.length) best = { domain, item };
			}
		}
	}
	return best;
}

/**
 * Build breadcrumb trail from current path. `currentLabel` (usually the page
 * title) is appended when the page is deeper than its nav item.
 */
export function getBreadcrumbs(pathname: string, currentLabel?: string): Crumb[] {
	const breadcrumbs: Crumb[] = [{ label: 'Admin', href: '/admin' }];
	const match = findNavMatch(pathname);
	if (!match) return breadcrumbs;

	breadcrumbs.push({ label: match.domain.label });
	breadcrumbs.push({ label: match.item.label, href: match.item.href });

	const path = pathname.replace(/\/$/, '');
	if (path !== match.item.href && currentLabel && currentLabel !== match.item.label) {
		breadcrumbs.push({ label: currentLabel, href: path });
	}
	return breadcrumbs;
}
