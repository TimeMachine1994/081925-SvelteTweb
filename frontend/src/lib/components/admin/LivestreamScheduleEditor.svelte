<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { Badge, Button, Card, ConfirmDialog, SectionHeader, inputClass } from './ui';

	// Minimal shape needed here (the page's `streams` data doesn't always carry
	// every field required by the full `Stream` type, e.g. `createdBy`).
	interface ScheduleStream {
		id: string;
		title: string;
		status: string;
		scheduledStartTime?: string | null;
	}

	interface Props {
		streams: ScheduleStream[];
	}

	let { streams }: Props = $props();

	// Per-stream datetime-local input value, keyed by stream id
	let editedTimes = $state<Record<string, string>>(
		Object.fromEntries(streams.map((s) => [s.id, toLocalInputValue(s.scheduledStartTime)]))
	);

	// Streams added after mount (e.g. after invalidateAll) get an input value too.
	$effect(() => {
		for (const s of streams) {
			if (!(s.id in editedTimes)) editedTimes[s.id] = toLocalInputValue(s.scheduledStartTime);
		}
	});

	let savingId = $state<string | null>(null);
	let pendingClear = $state<ScheduleStream | null>(null);
	let errorId = $state<string | null>(null);
	let errorMessage = $state('');

	function toLocalInputValue(isoString: string | null | undefined): string {
		if (!isoString) return '';
		const date = new Date(isoString);
		if (isNaN(date.getTime())) return '';
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		const hours = String(date.getHours()).padStart(2, '0');
		const minutes = String(date.getMinutes()).padStart(2, '0');
		return `${year}-${month}-${day}T${hours}:${minutes}`;
	}

	function statusBadge(status: string): {
		label: string;
		variant: 'danger' | 'warning' | 'neutral' | 'info';
	} {
		switch (status) {
			case 'live':
				return { label: 'Live', variant: 'danger' };
			case 'scheduled':
				return { label: 'Scheduled', variant: 'warning' };
			case 'completed':
			case 'ended':
				return { label: 'Ended', variant: 'neutral' };
			default:
				return { label: 'Ready', variant: 'info' };
		}
	}

	async function saveTime(stream: ScheduleStream) {
		const value = editedTimes[stream.id];
		if (!value) {
			errorId = stream.id;
			errorMessage = 'Please select a date and time';
			return;
		}

		savingId = stream.id;
		errorId = null;
		try {
			const response = await fetch(`/api/streams/${stream.id}/schedule`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ scheduledStartTime: new Date(value).toISOString() })
			});

			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || data.error || 'Failed to save start time');
			}

			// Re-run every load so each consumer of `streams` on this page
			// (StreamCard, the block editor, etc.) picks up the change.
			await invalidateAll();
		} catch (err) {
			errorId = stream.id;
			errorMessage = err instanceof Error ? err.message : 'Failed to save start time';
		} finally {
			savingId = null;
		}
	}

	async function clearTime(stream: ScheduleStream) {
		pendingClear = null;
		savingId = stream.id;
		errorId = null;
		try {
			const response = await fetch(`/api/streams/${stream.id}/schedule`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ scheduledStartTime: null })
			});

			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				throw new Error(data.message || data.error || 'Failed to clear start time');
			}

			editedTimes[stream.id] = '';
			await invalidateAll();
		} catch (err) {
			errorId = stream.id;
			errorMessage = err instanceof Error ? err.message : 'Failed to clear start time';
		} finally {
			savingId = null;
		}
	}
</script>

{#if streams.length > 0}
	<Card class="mb-6">
		<SectionHeader title="Livestream Start Time" icon="clock" />
		<p class="-mt-2 mb-4 text-sm text-slate-500">
			Controls the countdown shown to visitors and when the page auto-switches to the live video
			player.
		</p>

		<div class="flex flex-col gap-3">
			{#each streams as stream (stream.id)}
				{@const badge = statusBadge(stream.status)}
				<div class="rounded-md border border-slate-200 p-4">
					<div class="mb-3 flex flex-wrap items-center gap-2">
						<span class="font-semibold text-slate-800">{stream.title}</span>
						<Badge variant={badge.variant}>{badge.label}</Badge>
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<input
							type="datetime-local"
							aria-label="Start time for {stream.title}"
							class="{inputClass} sm:w-auto"
							bind:value={editedTimes[stream.id]}
							disabled={savingId === stream.id}
						/>
						<Button
							variant="primary"
							icon="save"
							loading={savingId === stream.id}
							onclick={() => saveTime(stream)}
							class="min-h-11 sm:min-h-0"
						>
							Save
						</Button>
						{#if stream.scheduledStartTime}
							<Button
								variant="secondary"
								disabled={savingId === stream.id}
								onclick={() => (pendingClear = stream)}
								class="min-h-11 sm:min-h-0"
							>
								Clear
							</Button>
						{/if}
					</div>
					{#if errorId === stream.id}
						<p class="mt-2 text-sm text-red-600">{errorMessage}</p>
					{/if}
				</div>
			{/each}
		</div>
	</Card>
{/if}

<ConfirmDialog
	open={!!pendingClear}
	title="Clear start time"
	message={`Clear the scheduled start time for "${pendingClear?.title ?? ''}"?`}
	confirmLabel="Clear"
	onConfirm={() => pendingClear && clearTime(pendingClear)}
	onCancel={() => (pendingClear = null)}
/>
