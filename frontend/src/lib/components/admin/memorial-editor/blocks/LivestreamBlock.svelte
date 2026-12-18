<script lang="ts">
	import type { MemorialBlock, LivestreamConfig } from '$lib/types/memorial-blocks';
	import StreamCard from '$lib/components/streaming/StreamCard.svelte';
	import { Alert } from '../../ui';

	interface Props {
		block: MemorialBlock;
		stream?: any;
		memorialId: string;
	}

	let { block, stream, memorialId }: Props = $props();

	const config = $derived(block.config as LivestreamConfig);
</script>

<div>
	{#if stream}
		<StreamCard {stream} canManage={true} {memorialId} />
	{:else}
		<Alert variant="warning" title="Stream not found">
			<p class="font-mono text-xs">Stream ID: {config.streamId}</p>
			<p>This stream may have been deleted. Consider removing this block.</p>
		</Alert>
	{/if}
</div>
