<script lang="ts">
	import type { MemorialBlock, VideoGalleryConfig } from '$lib/types/memorial-blocks';
	import { AdminIcon } from '../../ui';

	interface Props {
		block: MemorialBlock;
	}

	let { block }: Props = $props();

	const config = $derived(block.config as VideoGalleryConfig);
	const sortedVideos = $derived([...(config.videos || [])].sort((a, b) => a.order - b.order));
</script>

<div class="flex flex-col gap-1.5">
	{#if config.title}
		<div class="font-medium text-slate-800">{config.title}</div>
	{/if}
	{#if sortedVideos.length > 0}
		<ul class="flex flex-col gap-0.5 text-sm text-slate-600">
			{#each sortedVideos.slice(0, 4) as video (video.id)}
				<li class="flex items-center gap-1.5">
					<AdminIcon name="video" size={13} class="text-slate-400" />
					{video.title || 'Untitled video'}
				</li>
			{/each}
		</ul>
		<span class="text-xs text-slate-500"
			>{sortedVideos.length} video{sortedVideos.length === 1 ? '' : 's'}</span
		>
	{:else}
		<span class="text-xs text-slate-500 italic">No videos added yet</span>
	{/if}
</div>
