import { describe, it, expect, vi, beforeEach } from 'vitest';

const auth = vi.hoisted(() => ({
	getUserByEmail: vi.fn(),
	updateUser: vi.fn(),
	createUser: vi.fn(),
	setCustomUserClaims: vi.fn()
}));
vi.mock('$lib/server/firebase', () => ({ adminAuth: auth }));

import { createAdminLogin, setAdminPassword, validateAdminLoginInput } from './adminLogins';

const notFound = Object.assign(new Error('nope'), { code: 'auth/user-not-found' });

describe('adminLogins', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('validates email and password length', () => {
		expect(validateAdminLoginInput('bad', 'x'.repeat(20))).toMatch(/email/);
		expect(validateAdminLoginInput('a@b.co', 'short')).toMatch(/at least/);
		expect(validateAdminLoginInput('a@b.co', 'x'.repeat(12))).toBeNull();
	});

	it('sets a password only on existing admins', async () => {
		auth.getUserByEmail.mockResolvedValueOnce({ uid: 'u1', customClaims: { role: 'owner' } });
		expect((await setAdminPassword('a@b.co', 'x'.repeat(12))).ok).toBe(false);
		expect(auth.updateUser).not.toHaveBeenCalled();

		auth.getUserByEmail.mockResolvedValueOnce({
			uid: 'u2',
			customClaims: { role: 'admin', adminRole: 'content_admin' }
		});
		const res = await setAdminPassword('a@b.co', 'x'.repeat(12));
		expect(res).toMatchObject({ ok: true, uid: 'u2', adminRole: 'content_admin' });
		expect(auth.updateUser).toHaveBeenCalledWith('u2', { password: 'x'.repeat(12) });
	});

	it('creates new admins but never modifies existing accounts', async () => {
		auth.getUserByEmail.mockResolvedValueOnce({ uid: 'u3', customClaims: {} });
		expect((await createAdminLogin('a@b.co', 'x'.repeat(12), 'readonly_admin')).ok).toBe(false);
		expect(auth.setCustomUserClaims).not.toHaveBeenCalled();

		auth.getUserByEmail.mockRejectedValueOnce(notFound);
		auth.createUser.mockResolvedValueOnce({ uid: 'u4' });
		const res = await createAdminLogin('new@b.co', 'x'.repeat(12), 'readonly_admin');
		expect(res).toMatchObject({ ok: true, uid: 'u4', created: true });
		expect(auth.setCustomUserClaims).toHaveBeenCalledWith('u4', {
			role: 'admin',
			adminRole: 'readonly_admin'
		});
	});

	it('rejects unknown roles', async () => {
		expect((await createAdminLogin('a@b.co', 'x'.repeat(12), 'god_mode')).ok).toBe(false);
		expect(auth.getUserByEmail).not.toHaveBeenCalled();
	});
});
