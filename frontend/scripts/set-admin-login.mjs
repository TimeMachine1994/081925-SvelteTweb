#!/usr/bin/env node
/**
 * Give an admin an email/password login (no Google popup needed).
 *
 * Local-only operator tool: runs on your machine with the Firebase service
 * account from frontend/.env (PRIVATE_FIREBASE_SERVICE_ACCOUNT_KEY). It is NOT
 * a route and never runs on the server.
 *
 * Usage (from frontend/):
 *   node scripts/set-admin-login.mjs you@example.com
 *       Adds/resets a password on an EXISTING admin account. Google sign-in
 *       keeps working. Refuses if the account isn't already an admin.
 *
 *   node scripts/set-admin-login.mjs tester@example.com --create --role readonly_admin
 *       Creates a NEW admin account (or promotes an existing non-admin one
 *       after confirmation) with the given adminRole. Use readonly_admin for
 *       a safe "look but don't touch" testing login.
 *
 * The password is typed at a hidden prompt — never pass it as an argument
 * (it would end up in shell history) and it is never printed.
 */
import { createInterface } from 'node:readline';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const ADMIN_ROLES = [
	'super_admin',
	'content_admin',
	'financial_admin',
	'customer_support',
	'readonly_admin'
];

function fail(message) {
	console.error(`\n✖ ${message}\n`);
	process.exit(1);
}

function parseArgs(argv) {
	const args = { email: null, create: false, role: null };
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a === '--create') args.create = true;
		else if (a === '--role') args.role = argv[++i];
		else if (!a.startsWith('--') && !args.email) args.email = a.trim().toLowerCase();
		else fail(`Unknown argument: ${a}`);
	}
	if (!args.email || !args.email.includes('@')) {
		fail('Usage: node scripts/set-admin-login.mjs <email> [--create --role <adminRole>]');
	}
	if (args.role && !ADMIN_ROLES.includes(args.role)) {
		fail(`--role must be one of: ${ADMIN_ROLES.join(', ')}`);
	}
	if (args.create && !args.role) fail('--create requires --role <adminRole>');
	return args;
}

function ask(question, { hidden = false } = {}) {
	return new Promise((resolve) => {
		const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
		if (hidden) {
			// Suppress echo of typed characters.
			rl._writeToOutput = (s) => {
				if (s.includes(question)) rl.output.write(s);
			};
		}
		rl.question(question, (answer) => {
			rl.close();
			if (hidden) process.stdout.write('\n');
			resolve(answer);
		});
	});
}

async function askPassword() {
	const password = await ask('New password (hidden): ', { hidden: true });
	if (password.length < 10) fail('Use at least 10 characters for an admin password.');
	const confirm = await ask('Repeat password (hidden): ', { hidden: true });
	if (password !== confirm) fail('Passwords did not match.');
	return password;
}

function initFirebase() {
	const envPath = fileURLToPath(new URL('../.env', import.meta.url));
	if (existsSync(envPath)) process.loadEnvFile(envPath);
	const raw = process.env.PRIVATE_FIREBASE_SERVICE_ACCOUNT_KEY;
	if (!raw) fail('PRIVATE_FIREBASE_SERVICE_ACCOUNT_KEY is not set (expected in frontend/.env).');
	let serviceAccount;
	try {
		serviceAccount = JSON.parse(raw);
	} catch {
		fail('PRIVATE_FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON.');
	}
	initializeApp({ credential: cert(serviceAccount) });
	return { auth: getAuth(), projectId: serviceAccount.project_id };
}

async function main() {
	const args = parseArgs(process.argv.slice(2));
	const { auth, projectId } = initFirebase();
	console.log(`\nFirebase project: ${projectId}`);

	let user = null;
	try {
		user = await auth.getUserByEmail(args.email);
	} catch (err) {
		if (err?.code !== 'auth/user-not-found') throw err;
	}

	const isAdmin = user?.customClaims?.role === 'admin';

	if (!args.create) {
		if (!user) fail(`No account exists for ${args.email}. Use --create --role <adminRole>.`);
		if (!isAdmin) fail(`${args.email} is not an admin. Refusing to change it.`);
		console.log(`Account: ${user.email} (admin, ${user.customClaims.adminRole || 'super_admin'})`);
		const password = await askPassword();
		await auth.updateUser(user.uid, { password });
		console.log(`\n✔ Password set. ${args.email} can now sign in with email + password.\n`);
		return;
	}

	if (user && !isAdmin) {
		const answer = await ask(
			`${args.email} exists but is NOT an admin. Promote to ${args.role}? Type "yes": `
		);
		if (answer.trim() !== 'yes') fail('Cancelled.');
	}

	const password = await askPassword();
	if (!user) {
		user = await auth.createUser({ email: args.email, password, emailVerified: true });
		console.log(`Created account ${args.email}`);
	} else {
		await auth.updateUser(user.uid, { password });
	}
	await auth.setCustomUserClaims(user.uid, {
		...(user.customClaims || {}),
		role: 'admin',
		adminRole: args.role
	});
	console.log(`\n✔ ${args.email} is an admin (${args.role}) with an email + password login.`);
	console.log('  Sign out and back in for new claims to take effect.\n');
}

main().catch((err) => fail(err?.message || String(err)));
