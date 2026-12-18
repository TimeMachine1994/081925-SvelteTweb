<script lang="ts">
	import type { MemorialBlock, LivestreamConfig } from '$lib/types/memorial-blocks';
	import { Alert, Button, Modal } from '../../ui';

	interface Props {
		block: MemorialBlock;
		stream?: any;
		onClose: () => void;
		onSave: (updates: Partial<LivestreamConfig>) => void;
	}

	let { block, stream, onClose, onSave }: Props = $props();

	const config = block.config as LivestreamConfig;

	// Note: Livestream block config only contains streamId reference
	// The actual stream data is edited separately via StreamCard
	// This modal mainly provides information and link to stream management

	function formatDateTime(isoString: string | null) {
		if (!isoString) return 'Not scheduled';
		return new Date(isoString).toLocaleString();
	}

	function getStatusLabel(status: string) {
		switch (status) {
			case 'live':
				return 'Currently Live';
			case 'completed':
				return 'Completed';
			case 'scheduled':
			default:
				return 'Scheduled';
		}
	}
</script>

{#snippet row(label: string, value: string)}
	<div class="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
		<dt class="w-28 shrink-0 text-xs font-semibold tracking-wide text-slate-500 uppercase">
			{label}
		</dt>
		<dd class="text-sm text-slate-800">{value}</dd>
	</div>
{/snippet}

<Modal open title="Livestream Block" size="md" {onClose}>
	{#if stream}
		<dl class="mb-4 flex flex-col gap-3">
			{@render row('Title', stream.title)}
			{@render row('Status', getStatusLabel(stream.status))}
			{@render row('Scheduled', formatDateTime(stream.scheduledStartTime))}
			{#if stream.description}
				{@render row('Description', stream.description)}
			{/if}
		</dl>

		<Alert variant="info">
			Stream credentials (RTMP URL, Stream Key) and controls are displayed directly in the
			livestream block. Use the stream card controls to manage credentials, chat, visibility, and
			embeds.
		</Alert>
	{:else}
		<Alert variant="warning" title="Stream not found">
			<p class="font-mono text-xs">Stream ID: {config.streamId}</p>
			<p>This stream may have been deleted. Consider removing this block.</p>
		</Alert>
	{/if}
	{#snippet footer()}
		<Button onclick={onClose}>Close</Button>
	{/snippet}
</Modal>
