<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import StreamCard from '$lib/components/streaming/StreamCard.svelte';
	import LivestreamScheduleEditor from '$lib/components/admin/LivestreamScheduleEditor.svelte';
	import { Card, SectionHeader, Button, ConfirmDialog, EmptyState } from '$lib/components/admin/ui';
	import { adminToast } from '$lib/stores/adminToast';

	let { data } = $props();
	const memorial = $derived(data.memorial);
	const streams = $derived(data.streams);
	const provisioningFailed = $derived(memorial.livestreamProvisioning?.status === 'failed');

	let isProvisioning = $state(false);

	async function handleProvision() {
		isProvisioning = true;
		try {
			const response = await fetch(`/api/admin/memorials/${memorial.id}/provision-livestream`, {
				method: 'POST'
			});
			const result = await response.json().catch(() => ({}));
			if (!response.ok || !result.success) {
				throw new Error(result.message || 'Failed to create livestream');
			}
			adminToast.success('Livestream created — RTMP URL and stream key are ready');
			await invalidateAll();
		} catch (err) {
			console.error('❌ [PROVISION] Error:', err);
			adminToast.error(
				`Could not create livestream: ${err instanceof Error ? err.message : 'Unknown error'}`
			);
		} finally {
			isProvisioning = false;
		}
	}

	let isForceRefreshing = $state(false);
	let confirmForceRefresh = $state(false);

	async function handleForceRefresh() {
		confirmForceRefresh = false;
		isForceRefreshing = true;
		try {
			const response = await fetch(`/api/memorials/${memorial.id}/force-refresh`, {
				method: 'POST'
			});
			if (!response.ok) {
				const data = await response.json();
				throw new Error(data.message || 'Failed to trigger force refresh');
			}
			adminToast.success('Force refresh sent to all viewers');
		} catch (err: any) {
			console.error('❌ [FORCE REFRESH] Error:', err);
			adminToast.error(`Force refresh failed: ${err.message}`);
		} finally {
			isForceRefreshing = false;
		}
	}
</script>

<SectionHeader title="Broadcast" icon="live">
	{#snippet actions()}
		<Button
			variant="secondary"
			icon="live"
			onclick={() => goto(`/admin/services/memorials/${memorial.id}/switcher`)}
			class="min-h-11 sm:min-h-0"
		>
			Open Video Switcher
		</Button>
		<Button
			variant="danger"
			icon="refresh"
			loading={isForceRefreshing}
			onclick={() => (confirmForceRefresh = true)}
			class="min-h-11 sm:min-h-0"
		>
			Force Refresh Viewers
		</Button>
	{/snippet}
</SectionHeader>

<LivestreamScheduleEditor {streams} />

{#if streams.length === 0}
	<Card>
		<EmptyState
			icon="live"
			title="No livestreams yet"
			description={memorial.isPaid
				? 'This memorial is paid. Create the livestream from the booking to get an RTMP URL and stream key, or add one from the Content section.'
				: 'Create the livestream from the booking, or add one from the Content section to schedule a broadcast or premiere.'}
		>
			{#if provisioningFailed}
				<p class="max-w-sm text-sm text-red-600">
					Automatic setup failed: {memorial.livestreamProvisioning?.reason || 'unknown error'}
				</p>
			{/if}
			<Button
				variant="primary"
				icon="live"
				loading={isProvisioning}
				onclick={handleProvision}
				class="min-h-11 sm:min-h-0"
			>
				Create livestream from booking
			</Button>
		</EmptyState>
	</Card>
{:else}
	{#if provisioningFailed}
		<Card class="mb-4">
			<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<p class="text-sm text-red-600">
					Automatic livestream setup failed: {memorial.livestreamProvisioning?.reason ||
						'unknown error'}
				</p>
				<Button variant="secondary" icon="refresh" loading={isProvisioning} onclick={handleProvision}>
					Retry setup
				</Button>
			</div>
		</Card>
	{/if}
	<div class="flex flex-col gap-4">
		{#each streams as stream (stream.id)}
			<StreamCard {stream} canManage={true} memorialId={memorial.id} />
		{/each}
	</div>
{/if}

<ConfirmDialog
	open={confirmForceRefresh}
	title="Force refresh all viewers"
	message="This will force-reload the memorial page for every current visitor. Use this only if the page is showing stale/broken content. Continue?"
	confirmLabel="Force Refresh"
	variant="danger"
	onConfirm={handleForceRefresh}
	onCancel={() => (confirmForceRefresh = false)}
/>
