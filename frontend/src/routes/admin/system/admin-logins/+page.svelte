<!--
ADMIN LOGINS (super admins only)

Give an admin an email + password sign-in — for browsers that block the
Google sign-in popup — or create a new admin account with a chosen role.
-->
<script lang="ts">
	import { enhance } from '$app/forms';
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import {
		Alert,
		Button,
		Card,
		Field,
		SectionHeader,
		inputClass,
		selectClass
	} from '$lib/components/admin/ui';
	import { ADMIN_ROLES } from '$lib/admin/permissions';
	import { adminToast } from '$lib/stores/adminToast';
	import type { SubmitFunction } from '@sveltejs/kit';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let submitting = $state<string | null>(null);

	const roleOptions = Object.values(ADMIN_ROLES);

	const errorFor = (action: string) =>
		form && 'action' in form && form.action === action && 'error' in form ? form.error : null;
	const emailFor = (action: string) =>
		form && 'action' in form && form.action === action && 'email' in form
			? (form.email as string)
			: '';

	// Clears the password field after every submit and toasts success.
	function submit(action: string): SubmitFunction {
		return () => {
			submitting = action;
			return async ({ result, update, formElement }) => {
				submitting = null;
				await update({ reset: false });
				const pw = formElement.querySelector('input[name="password"]') as HTMLInputElement | null;
				if (pw) pw.value = '';
				if (result.type === 'success' && typeof result.data?.success === 'string') {
					adminToast.success(result.data.success);
					formElement.reset();
				}
			};
		};
	}
</script>

<AdminPage
	title="Admin Logins"
	subtitle="Email + password sign-in for admins whose browser blocks the Google popup"
>
	<div class="mx-auto flex max-w-3xl flex-col gap-6">
		<Alert variant="info">
			Google sign-in keeps working for accounts you add a password to. Passwords must be at least
			{data.minPasswordLength} characters and are never shown again — share them over a secure channel.
			Every change is recorded in the audit log.
		</Alert>

		<!-- Existing admin -->
		<Card>
			<SectionHeader title="Set password for an existing admin" icon="private" />
			<form
				method="POST"
				action="?/setPassword"
				class="flex flex-col gap-4"
				use:enhance={submit('setPassword')}
			>
				{#if errorFor('setPassword')}
					<Alert variant="danger">{errorFor('setPassword')}</Alert>
				{/if}
				<Field label="Admin email" id="set-email" required>
					<input
						id="set-email"
						name="email"
						type="email"
						autocomplete="off"
						class={inputClass}
						value={emailFor('setPassword')}
						required
					/>
				</Field>
				<Field label="New password" id="set-password" required>
					<input
						id="set-password"
						name="password"
						type="password"
						autocomplete="new-password"
						minlength={data.minPasswordLength}
						class={inputClass}
						required
					/>
				</Field>
				<div>
					<Button
						type="submit"
						variant="primary"
						icon="save"
						loading={submitting === 'setPassword'}
					>
						Set password
					</Button>
				</div>
			</form>
		</Card>

		<!-- New admin -->
		<Card>
			<SectionHeader title="Create admin login" icon="add" />
			<p class="-mt-2 mb-4 text-sm text-slate-500">
				Creates a brand-new account. Use <strong>Read-Only Administrator</strong> for a safe testing
				login that can view everything but change nothing.
			</p>
			<form
				method="POST"
				action="?/createAdmin"
				class="flex flex-col gap-4"
				use:enhance={submit('createAdmin')}
			>
				{#if errorFor('createAdmin')}
					<Alert variant="danger">{errorFor('createAdmin')}</Alert>
				{/if}
				<Field label="Email" id="create-email" required>
					<input
						id="create-email"
						name="email"
						type="email"
						autocomplete="off"
						class={inputClass}
						value={emailFor('createAdmin')}
						required
					/>
				</Field>
				<Field label="Password" id="create-password" required>
					<input
						id="create-password"
						name="password"
						type="password"
						autocomplete="new-password"
						minlength={data.minPasswordLength}
						class={inputClass}
						required
					/>
				</Field>
				<Field label="Admin role" id="create-role" required>
					<select id="create-role" name="adminRole" class={selectClass} required>
						{#each roleOptions as role (role.id)}
							<option value={role.id} selected={role.id === 'readonly_admin'}>
								{role.name} — {role.description}
							</option>
						{/each}
					</select>
				</Field>
				<div>
					<Button type="submit" variant="primary" icon="add" loading={submitting === 'createAdmin'}>
						Create admin login
					</Button>
				</div>
			</form>
		</Card>
	</div>
</AdminPage>
