<script lang="ts">
	import {
		Alert,
		Button,
		Card,
		Field,
		SectionHeader,
		inputClass,
		selectClass,
		textareaClass
	} from './ui';
	interface Memorial {
		id: string;
		lovedOneName: string;
		fullSlug: string;
		createdAt: string | null;
		updatedAt: string | null;
		birthDate?: string | null;
		deathDate?: string | null;
		familyContactName?: string | null;
		familyContactEmail?: string | null;
		familyContactPhone?: string | null;
		familyContactPreference?: 'phone' | 'email' | null;
		additionalNotes?: string | null;
	}

	interface Props {
		memorial: Memorial;
		formatDate: (isoString: string | null) => string;
		onUpdate?: () => void | Promise<void>;
	}

	let { memorial, formatDate, onUpdate }: Props = $props();

	let isEditing = $state(false);
	let isSaving = $state(false);
	let error = $state<string | null>(null);
	let success = $state<string | null>(null);

	let lovedOneName = $state(memorial.lovedOneName || '');
	let birthDate = $state(memorial.birthDate || '');
	let deathDate = $state(memorial.deathDate || '');
	let familyContactName = $state(memorial.familyContactName || '');
	let familyContactEmail = $state(memorial.familyContactEmail || '');
	let familyContactPhone = $state(memorial.familyContactPhone || '');
	let familyContactPreference = $state<'phone' | 'email' | ''>(
		memorial.familyContactPreference || ''
	);
	let additionalNotes = $state(memorial.additionalNotes || '');

	function resetFromMemorial() {
		lovedOneName = memorial.lovedOneName || '';
		birthDate = memorial.birthDate || '';
		deathDate = memorial.deathDate || '';
		familyContactName = memorial.familyContactName || '';
		familyContactEmail = memorial.familyContactEmail || '';
		familyContactPhone = memorial.familyContactPhone || '';
		familyContactPreference = memorial.familyContactPreference || '';
		additionalNotes = memorial.additionalNotes || '';
	}

	function startEditing() {
		resetFromMemorial();
		error = null;
		isEditing = true;
	}

	function cancelEditing() {
		resetFromMemorial();
		error = null;
		isEditing = false;
	}

	async function save() {
		isSaving = true;
		error = null;
		success = null;

		try {
			const response = await fetch(`/api/admin/memorials/${memorial.id}/basic-info`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					lovedOneName,
					birthDate: birthDate || null,
					deathDate: deathDate || null,
					familyContactName,
					familyContactEmail,
					familyContactPhone,
					familyContactPreference: familyContactPreference || null,
					additionalNotes
				})
			});

			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || 'Failed to save basic information');
			}

			success = 'Basic information saved successfully!';
			isEditing = false;
			await onUpdate?.();

			setTimeout(() => {
				success = null;
			}, 3000);
		} catch (err: any) {
			error = err.message || 'Failed to save basic information';
		} finally {
			isSaving = false;
		}
	}
</script>

{#snippet item(label: string, value: string)}
	<div>
		<dt class="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</dt>
		<dd class="text-sm break-words text-slate-800">{value}</dd>
	</div>
{/snippet}

<Card class="mb-6">
	<SectionHeader title="Basic Information" icon="memorials">
		{#snippet actions()}
			{#if !isEditing}
				<Button size="sm" icon="edit" onclick={startEditing}>Edit</Button>
			{/if}
		{/snippet}
	</SectionHeader>

	{#if success}
		<Alert variant="success" class="mb-4">{success}</Alert>
	{/if}
	{#if error}
		<Alert variant="danger" class="mb-4">{error}</Alert>
	{/if}

	{#if isEditing}
		<div class="flex flex-col gap-4">
			<Field
				label="Loved One's Name"
				id="loved-one-name"
				required
				hint="This never changes the memorial's URL. Use &quot;Change URL&quot; in Settings if the link itself needs to change."
			>
				<input
					id="loved-one-name"
					type="text"
					class={inputClass}
					bind:value={lovedOneName}
					maxlength="200"
					disabled={isSaving}
					required
				/>
			</Field>

			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field label="Birth Date" id="birth-date">
					<input
						id="birth-date"
						type="date"
						class={inputClass}
						bind:value={birthDate}
						disabled={isSaving}
					/>
				</Field>
				<Field label="Death Date" id="death-date">
					<input
						id="death-date"
						type="date"
						class={inputClass}
						bind:value={deathDate}
						disabled={isSaving}
					/>
				</Field>
			</div>

			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field label="Family Contact Name" id="family-contact-name">
					<input
						id="family-contact-name"
						type="text"
						class={inputClass}
						bind:value={familyContactName}
						maxlength="200"
						disabled={isSaving}
					/>
				</Field>
				<Field label="Preferred Contact Method" id="family-contact-preference">
					<select
						id="family-contact-preference"
						class={selectClass}
						bind:value={familyContactPreference}
						disabled={isSaving}
					>
						<option value="">Not set</option>
						<option value="email">Email</option>
						<option value="phone">Phone</option>
					</select>
				</Field>
				<Field label="Family Contact Email" id="family-contact-email">
					<input
						id="family-contact-email"
						type="email"
						class={inputClass}
						bind:value={familyContactEmail}
						disabled={isSaving}
					/>
				</Field>
				<Field label="Family Contact Phone" id="family-contact-phone">
					<input
						id="family-contact-phone"
						type="tel"
						class={inputClass}
						bind:value={familyContactPhone}
						maxlength="40"
						disabled={isSaving}
					/>
				</Field>
			</div>

			<Field label="Additional Notes" id="additional-notes" hint="{additionalNotes.length}/2000">
				<textarea
					id="additional-notes"
					class={textareaClass}
					bind:value={additionalNotes}
					rows="4"
					maxlength="2000"
					disabled={isSaving}
					placeholder="Any special instructions or additional information..."
				></textarea>
			</Field>

			<div class="flex flex-wrap gap-2">
				<Button
					variant="primary"
					icon="save"
					onclick={save}
					loading={isSaving}
					disabled={!lovedOneName.trim()}
					class="min-h-11 sm:min-h-0"
				>
					Save Basic Information
				</Button>
				<Button onclick={cancelEditing} disabled={isSaving} class="min-h-11 sm:min-h-0"
					>Cancel</Button
				>
			</div>
		</div>
	{:else}
		<dl class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{@render item('Loved One', memorial.lovedOneName)}
			{@render item('Slug', memorial.fullSlug)}
			{@render item('Birth Date', memorial.birthDate || 'Not set')}
			{@render item('Death Date', memorial.deathDate || 'Not set')}
			{@render item('Created', formatDate(memorial.createdAt))}
			{@render item('Updated', formatDate(memorial.updatedAt))}
		</dl>
		<dl
			class="mt-4 grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-4"
		>
			{@render item('Family Contact', memorial.familyContactName || 'Not set')}
			{@render item('Email', memorial.familyContactEmail || 'Not set')}
			{@render item('Phone', memorial.familyContactPhone || 'Not set')}
			{@render item('Prefers', memorial.familyContactPreference || 'Not set')}
		</dl>
		{#if memorial.additionalNotes}
			<div class="mt-4 rounded-md bg-slate-50 p-3">
				<dt class="text-xs font-semibold tracking-wide text-slate-500 uppercase">
					Additional Notes
				</dt>
				<p class="mt-1 text-sm whitespace-pre-wrap text-slate-700">{memorial.additionalNotes}</p>
			</div>
		{/if}
	{/if}
</Card>
