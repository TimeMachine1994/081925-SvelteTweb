/**
 * ADMIN CONTEXT
 *
 * Per-request admin user + permission checker, provided by
 * `routes/admin/+layout.svelte` via Svelte context. Unlike a module-level
 * store this is SSR-safe (no cross-request leakage) and available during the
 * server render, so permission-filtered UI (sidebar, action buttons) renders
 * correctly on first paint.
 */
import { getContext, setContext } from 'svelte';
import { hasPermission, type AdminUser } from './permissions';

export type CanFn = (resource: string, action: string, target?: unknown) => boolean;

export interface AdminContext {
	readonly user: AdminUser | null;
	can: CanFn;
}

const KEY = Symbol('admin-context');

export function canFor(user: AdminUser | null | undefined): CanFn {
	return (resource, action, target) => !!user && hasPermission(user, resource, action, target);
}

export function setAdminContext(getUser: () => AdminUser | null | undefined): AdminContext {
	const ctx: AdminContext = {
		get user() {
			return getUser() ?? null;
		},
		can: (resource, action, target) => canFor(getUser())(resource, action, target)
	};
	setContext(KEY, ctx);
	return ctx;
}

export function getAdminContext(): AdminContext {
	const ctx = getContext<AdminContext | undefined>(KEY);
	if (!ctx) {
		// Rendered outside the admin layout — deny everything rather than throw.
		return { user: null, can: () => false };
	}
	return ctx;
}
