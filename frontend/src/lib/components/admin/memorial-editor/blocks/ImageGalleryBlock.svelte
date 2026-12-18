<script lang="ts">
	import type { MemorialBlock, ImageGalleryConfig } from '$lib/types/memorial-blocks';

	interface Props {
		block: MemorialBlock;
	}

	let { block }: Props = $props();

	const config = $derived(block.config as ImageGalleryConfig);
	const sortedImages = $derived([...(config.images || [])].sort((a, b) => a.order - b.order));
	const previewImages = $derived(sortedImages.slice(0, 6));
</script>

<div class="flex flex-col gap-1.5">
	{#if config.title}
		<div class="font-medium text-slate-800">{config.title}</div>
	{/if}
	{#if previewImages.length > 0}
		<div class="flex flex-wrap gap-1.5">
			{#each previewImages as image (image.id)}
				<div class="h-12 w-12 overflow-hidden rounded bg-slate-100">
					<img
						class="h-full w-full object-cover"
						src={image.url}
						alt={image.caption || 'Gallery thumbnail'}
					/>
				</div>
			{/each}
			{#if sortedImages.length > previewImages.length}
				<div
					class="flex h-12 w-12 items-center justify-center rounded bg-slate-100 text-xs font-semibold text-slate-600"
				>
					+{sortedImages.length - previewImages.length}
				</div>
			{/if}
		</div>
		<span class="text-xs text-slate-500"
			>{sortedImages.length} photo{sortedImages.length === 1 ? '' : 's'}</span
		>
	{:else}
		<span class="text-xs text-slate-500 italic">No photos added yet</span>
	{/if}
</div>
