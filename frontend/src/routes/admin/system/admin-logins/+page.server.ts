import { fail } from '@sveltejs/kit';
import { requireAdmin, requireAdminAction } from '$lib/server/adminGuard';
import { logAdminAction, extractUserContext } from '$lib/server/auditLogger';
import {
	MIN_ADMIN_PASSWORD_LENGTH,
	createAdminLogin,
	setAdminPassword,
	validateAdminLoginInput
} from '$lib/server/adminLogins';
import type { Actions, PageServerLoad } from './$types';

// Only super admins (the only role with `system:update`) can manage logins.
const GUARD = { resource: 'system', action: 'update' } as const;

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals, GUARD);
	return { minPasswordLength: MIN_ADMIN_PASSWORD_LENGTH };
};

function readForm(form: FormData) {
	return {
		email: String(form.get('email') || '')
			.trim()
			.toLowerCase(),
		password: String(form.get('password') || ''),
		adminRole: String(form.get('adminRole') || '')
	};
}

export const actions: Actions = {
	setPassword: async (event) => {
		const guard = requireAdminAction(event.locals, GUARD);
		if (!guard.ok) return guard.failure;

		const { email, password } = readForm(await event.request.formData());
		const invalid = validateAdminLoginInput(email, password);
		if (invalid) return fail(400, { action: 'setPassword', email, error: invalid });

		const result = await setAdminPassword(email, password);
		await logAdminAction(
			extractUserContext(event),
			'system_config_changed',
			result.ok ? result.uid : email,
			{ operation: 'admin_password_set', email },
			result.ok,
			result.ok ? undefined : result.error
		);
		if (!result.ok) return fail(400, { action: 'setPassword', email, error: result.error });
		return { action: 'setPassword', success: `Password set for ${email}.` };
	},

	createAdmin: async (event) => {
		const guard = requireAdminAction(event.locals, GUARD);
		if (!guard.ok) return guard.failure;

		const { email, password, adminRole } = readForm(await event.request.formData());
		const invalid = validateAdminLoginInput(email, password);
		if (invalid) return fail(400, { action: 'createAdmin', email, error: invalid });

		const result = await createAdminLogin(email, password, adminRole);
		await logAdminAction(
			extractUserContext(event),
			'system_config_changed',
			result.ok ? result.uid : email,
			{ operation: 'admin_login_created', email, adminRole },
			result.ok,
			result.ok ? undefined : result.error
		);
		if (!result.ok) return fail(400, { action: 'createAdmin', email, error: result.error });
		return {
			action: 'createAdmin',
			success: `Created ${email} as ${result.adminRole}. They can sign in with email + password.`
		};
	}
};
