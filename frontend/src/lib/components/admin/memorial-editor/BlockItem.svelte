<script lang="ts">
	import type {
		MemorialBlock,
		EmbedConfig,
		TextConfig,
		LivestreamConfig,
		ImageGalleryConfig,
		VideoGalleryConfig
	} from '$lib/types/memorial-blocks';
	import { getBlockTypeLabel } from '$lib/utils/block-utils';
	import { AdminIcon } from '../ui';
	import type { IconKey } from '$lib/admin/icons';
	import LivestreamBlock from './blocks/LivestreamBlock.svelte';
	import EmbedBlock from './blocks/EmbedBlock.svelte';
	import TextBlock from './blocks/TextBlock.svelte';
	import ImageGalleryBlock from './blocks/ImageGalleryBlock.svelte';
	import VideoGalleryBlock from './blocks/VideoGalleryBlock.svelte';

	interface Props {
		block: MemorialBlock;
		stream?: any;
		memorialId: string;
		onEdit: () => void;
		onToggle: (enabled: boolean) => void;
		onDelete: () => void;
		onMoveUp?: () => void;
		onMoveDown?: () => void;
		isFirst?: boolean;
		isLast?: boolean;
	}

	let {
		block,
		stream,
		memorialId,
		onEdit,
		onToggle,
		onDelete,
		onMoveUp,
		onMoveDown,
		isFirst = false,
		isLast = false
	}: Props = $props();

	const BLOCK_ICONS: Record<string, IconKey> = {
		livestream: 'live',
		embed: 'link',
		text: 'text',
		'image-gallery': 'image',
		'video-gallery': 'video'
	};

	function getBlockTitle(): string {
		switch (block.type) {
			case 'livestream':
				return stream?.title || 'Livestream';
			case 'embed':
				return (block.config as EmbedConfig).title || 'Embed';
			case 'text': {
				const content = (block.config as TextConfig).content;
				return content.length > 50 ? content.substring(0, 50) + '...' : content || 'Text';
			}
			case 'image-gallery': {
				const config = block.config as ImageGalleryConfig;
				const count = config.images?.length || 0;
				return config.title || `${count} photo${count === 1 ? '' : 's'}`;
			}
			case 'video-gallery': {
				const config = block.config as VideoGalleryConfig;
				const count = config.videos?.length || 0;
				return config.title || `${count} video${count === 1 ? '' : 's'}`;
			}
			default:
				return 'Block';
		}
	}
</script>

{#snippet actionButton(
	icon: IconKey,
	title: string,
	onclick: () => void,
	disabled: boolean,
	tone: string
)}
	<button
		type="button"
		class="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors disabled:cursor-not-allowed disabled:opacity-40 {tone}"
		{onclick}
		{disabled}
		{title}
		aria-label={title}
	>
		<AdminIcon name={icon} size={15} />
	</button>
{/snippet}

<div
	class="flex items-start gap-3 rounded-lg border bg-white p-3 transition-colors {block.enabled
		? 'border-slate-200 hover:border-slate-300'
		: 'border-dashed border-slate-300 bg-slate-50 opacity-70'}"
>
	<div class="cursor-grab pt-1 text-slate-400 active:cursor-grabbing" title="Drag to reorder">
		<AdminIcon name="grip" size={18} />
	</div>

	<div
		class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-sky-50 text-sky-700"
		aria-hidden="true"
	>
		<AdminIcon name={BLOCK_ICONS[block.type] ?? 'content-blocks'} size={18} />
	</div>

	<div class="min-w-0 flex-1">
		<div class="mb-1 flex flex-wrap items-center gap-2">
			<span class="text-xs font-semibold tracking-wide text-slate-500 uppercase"
				>{getBlockTypeLabel(block.type)}</span
			>
			<span class="truncate text-sm font-medium text-slate-900">{getBlockTitle()}</span>
			{#if !block.enabled}
				<span class="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-600"
					>Hidden</span
				>
			{/if}
		</div>

		<div class="text-sm text-slate-600">
			{#if block.type === 'livestream'}
				<LivestreamBlock {block} {stream} {memorialId} />
			{:else if block.type === 'embed'}
				<EmbedBlock {block} />
			{:else if block.type === 'text'}
				<TextBlock {block} />
			{:else if block.type === 'image-gallery'}
				<ImageGalleryBlock {block} />
			{:else if block.type === 'video-gallery'}
				<VideoGalleryBlock {block} />
			{/if}
		</div>
	</div>

	<div class="flex shrink-0 flex-wrap justify-end gap-1">
		{#if onMoveUp}
			{@render actionButton('arrow-up', 'Move up', onMoveUp, isFirst, 'hover:bg-slate-50')}
		{/if}
		{#if onMoveDown}
			{@render actionButton('arrow-down', 'Move down', onMoveDown, isLast, 'hover:bg-slate-50')}
		{/if}
		{@render actionButton(
			block.enabled ? 'view' : 'hidden',
			block.enabled ? 'Hide from public page' : 'Show on public page',
			() => onToggle(!block.enabled),
			false,
			'hover:bg-slate-50'
		)}
		{@render actionButton(
			'edit',
			'Edit block',
			onEdit,
			false,
			'hover:bg-sky-50 hover:text-sky-700'
		)}
		{@render actionButton(
			'delete',
			'Delete block',
			onDelete,
			false,
			'hover:bg-red-50 hover:text-red-600'
		)}
	</div>
</div>
