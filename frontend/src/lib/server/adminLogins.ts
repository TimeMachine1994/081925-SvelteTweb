/**
 * ADMIN EMAIL/PASSWORD LOGINS
 *
 * Lets a super admin give an admin account an email + password sign-in (for
 * browsers that block the Google sign-in popup) or create a new admin with a
 * specific role. Used only by the super-admin-guarded form actions in
 * `routes/admin/system/admin-logins` — never expose these without that guard.
 */
import { adminAuth } from '$lib/server/firebase';
import { ADMIN_ROLES } from '$lib/admin/permissions';

export const MIN_ADMIN_PASSWORD_LENGTH = 12;

export type AdminLoginResult =
	| { ok: true; uid: string; email: string; adminRole: string; created: boolean }
	| { ok: false; error: string };

export function validateAdminLoginInput(email: string, password: string): string | null {
	if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.';
	if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
		return `Password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.`;
	}
	return null;
}

async function findUser(email: string) {
	try {
		return await adminAuth.getUserByEmail(email);
	} catch (err) {
		if ((err as { code?: string })?.code === 'auth/user-not-found') return null;
		throw err;
	}
}

/** Adds or resets the password on an existing admin. Google sign-in keeps working. */
export async function setAdminPassword(email: string, password: string): Promise<AdminLoginResult> {
	const user = await findUser(email);
	if (!user) return { ok: false, error: `No account exists for ${email}.` };
	if (user.customClaims?.role !== 'admin') {
		return { ok: false, error: `${email} is not an admin. Use "Create admin login" instead.` };
	}
	await adminAuth.updateUser(user.uid, { password });
	return {
		ok: true,
		uid: user.uid,
		email,
		adminRole: (user.customClaims?.adminRole as string) || 'super_admin',
		created: false
	};
}

/**
 * Creates a new admin account with the given role. Refuses to touch existing
 * accounts so this can't be used to silently promote a customer.
 */
export async function createAdminLogin(
	email: string,
	password: string,
	adminRole: string
): Promise<AdminLoginResult> {
	if (!ADMIN_ROLES[adminRole]) return { ok: false, error: 'Choose a valid admin role.' };
	if (await findUser(email)) {
		return {
			ok: false,
			error: `An account already exists for ${email}. Use "Set password" for existing admins.`
		};
	}
	const user = await adminAuth.createUser({ email, password, emailVerified: true });
	await adminAuth.setCustomUserClaims(user.uid, { role: 'admin', adminRole });
	return { ok: true, uid: user.uid, email, adminRole, created: true };
}
