<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import {
		Alert,
		Button,
		Card,
		Field,
		SectionHeader,
		inputClass,
		textareaClass
	} from '$lib/components/admin/ui';
	import { adminToast } from '$lib/stores/adminToast';
	import { goto } from '$app/navigation';

	let formData = $state({
		lovedOneName: '',
		creatorEmail: '',
		creatorName: '',
		serviceDate: '',
		serviceTime: '',
		location: '',
		content: ''
	});

	let loading = $state(false);
	let error = $state('');

	// Mirrors the slug logic in /api/admin/create-memorial
	let slugPreview = $derived(
		formData.lovedOneName
			.toLowerCase()
			.replace(/[^a-z0-9\s-]/g, '')
			.replace(/\s+/g, '-')
			.replace(/-+/g, '-')
			.replace(/^-|-$/g, '')
	);

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		loading = true;
		error = '';

		try {
			const response = await fetch('/api/admin/create-memorial', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					...formData,
					serviceDate: formData.serviceDate || null,
					serviceTime: formData.serviceTime || null
				})
			});
			const result = await response.json();

			if (!response.ok) {
				error = result.error || 'Failed to create memorial';
				return;
			}

			adminToast.success(
				!result.hasOwner
					? 'Memorial created. No owner assigned yet.'
					: result.userCreated
						? 'Memorial created. Welcome email sent to the family contact.'
						: 'Memorial created and linked to the existing account.'
			);
			await goto(`/admin/services/memorials/${result.memorialId}`);
		} catch (err) {
			console.error('Failed to create memorial:', err);
			error = 'Network error. Please try again.';
		} finally {
			loading = false;
		}
	}
</script>

<AdminPage
	title="Create Memorial"
	subtitle="Set up a new memorial page on behalf of a family"
	actions={[{ label: 'Cancel', icon: 'close', href: '/admin/services/memorials' }]}
>
	<div class="mx-auto max-w-3xl">
		{#if error}
			<Alert variant="danger" class="mb-6">{error}</Alert>
		{/if}

		<form onsubmit={handleSubmit}>
			<Card class="mb-6">
				<SectionHeader title="Loved One" icon="memorials" />
				<div class="flex flex-col gap-4">
					<Field
						label="Loved One's Full Name"
						id="lovedOneName"
						required
						hint={`Memorial URL: /celebration-of-life-for-${slugPreview || 'loved-one-name'}`}
					>
						<input
							type="text"
							id="lovedOneName"
							class={inputClass}
							bind:value={formData.lovedOneName}
							required
							placeholder="e.g. Jane Marie Doe"
						/>
					</Field>

					<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<Field label="Service Date" id="serviceDate">
							<input
								type="date"
								id="serviceDate"
								class={inputClass}
								bind:value={formData.serviceDate}
							/>
						</Field>
						<Field label="Service Time" id="serviceTime">
							<input
								type="time"
								id="serviceTime"
								class={inputClass}
								bind:value={formData.serviceTime}
							/>
						</Field>
					</div>

					<Field label="Service Location" id="location">
						<input
							type="text"
							id="location"
							class={inputClass}
							bind:value={formData.location}
							placeholder="Funeral home, church, or venue"
						/>
					</Field>

					<Field label="Obituary / Description" id="content">
						<textarea
							id="content"
							class={textareaClass}
							bind:value={formData.content}
							rows="5"
							placeholder="Optional. Can be edited later by the family or an admin."
						></textarea>
					</Field>
				</div>
			</Card>

			<Card class="mb-6">
				<SectionHeader title="Family Contact (Memorial Owner) — optional" icon="user" />
				<p class="-mt-2 mb-4 text-sm text-slate-500">
					Leave blank to create the memorial without an owner. You can assign a family member later
					from the memorial's admin page.
				</p>

				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field
						label="Email"
						id="creatorEmail"
						hint="If no account exists for this email, one is created and a welcome email with a login link is sent."
					>
						<input
							type="email"
							id="creatorEmail"
							class={inputClass}
							bind:value={formData.creatorEmail}
							placeholder="family@example.com"
						/>
					</Field>
					<Field label="Name" id="creatorName">
						<input
							type="text"
							id="creatorName"
							class={inputClass}
							bind:value={formData.creatorName}
							placeholder="Defaults to “{formData.lovedOneName || 'Loved One'} Family”"
						/>
					</Field>
				</div>
			</Card>

			<div class="flex flex-wrap justify-end gap-3">
				<Button href="/admin/services/memorials" class="min-h-11 sm:min-h-0">Cancel</Button>
				<Button type="submit" variant="primary" icon="add" {loading} class="min-h-11 sm:min-h-0">
					{loading ? 'Creating...' : 'Create Memorial'}
				</Button>
			</div>
		</form>
	</div>
</AdminPage>
