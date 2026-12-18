<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import RecordingPicker from '$lib/components/admin/RecordingPicker.svelte';
	import { Button, Card, EmptyState, AdminIcon, inputClass } from '$lib/components/admin/ui';
	import { invalidateAll } from '$app/navigation';

	let { data } = $props();

	let search = $state('');

	const filtered = $derived(
		data.memorials.filter((m) => m.lovedOneName.toLowerCase().includes(search.trim().toLowerCase()))
	);
</script>

<AdminPage
	title="Recordings"
	subtitle="Select which Mux recordings are published on each memorial page"
>
	{#if data.selectedMemorial}
		<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
			<Button variant="ghost" size="sm" icon="back" href="/admin/services/recordings">
				All memorials
			</Button>
			<div class="flex flex-wrap items-center gap-3 text-sm">
				<strong class="text-slate-900">{data.selectedMemorial.lovedOneName}</strong>
				{#if data.selectedMemorial.fullSlug}
					<a
						class="inline-flex items-center gap-1 text-sky-700 hover:underline"
						href={`/${data.selectedMemorial.fullSlug}`}
						target="_blank"
						rel="noopener noreferrer"
					>
						View public page <AdminIcon name="external" size={13} />
					</a>
				{/if}
				<a
					class="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline"
					href={`/admin/services/memorials/${data.selectedMemorial.id}`}
				>
					Open memorial admin <AdminIcon name="chevron-right" size={14} />
				</a>
			</div>
		</div>

		<Card>
			{#if data.streams.length === 0}
				<EmptyState icon="recordings" title="This memorial has no streams" />
			{:else}
				<RecordingPicker
					memorialId={data.selectedMemorial.id}
					memorialName={data.selectedMemorial.lovedOneName}
					streams={data.streams}
					onSaved={() => invalidateAll()}
				/>
			{/if}
		</Card>
	{:else}
		<Card>
			<input
				class="{inputClass} mb-4"
				type="search"
				aria-label="Search memorials"
				placeholder="Search memorials by name…"
				bind:value={search}
			/>

			{#if filtered.length === 0}
				<EmptyState icon="memorials" title="No memorials match your search" />
			{:else}
				<ul class="divide-y divide-slate-100 overflow-hidden rounded-md border border-slate-200">
					{#each filtered as memorial (memorial.id)}
						<li>
							<a
								class="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-slate-50"
								href={`/admin/services/recordings?memorialId=${memorial.id}`}
							>
								<span class="font-medium text-slate-800">{memorial.lovedOneName}</span>
								{#if memorial.fullSlug}
									<span class="truncate text-xs text-slate-500">/{memorial.fullSlug}</span>
								{/if}
								<span class="ml-auto text-slate-400"
									><AdminIcon name="chevron-right" size={16} /></span
								>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</Card>
	{/if}
</AdminPage>
