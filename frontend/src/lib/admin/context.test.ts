import { describe, it, expect } from 'vitest';
import { canFor } from './context';

describe('canFor', () => {
	it('denies everything without a user', () => {
		expect(canFor(null)('memorial', 'read')).toBe(false);
	});

	it('grants content_admin blog create', () => {
		expect(canFor({ uid: 'u', email: 'e', adminRole: 'content_admin' })('blog', 'create')).toBe(
			true
		);
	});

	it('denies readonly_admin updates', () => {
		expect(
			canFor({ uid: 'u', email: 'e', adminRole: 'readonly_admin' })('memorial', 'update')
		).toBe(false);
	});
});
