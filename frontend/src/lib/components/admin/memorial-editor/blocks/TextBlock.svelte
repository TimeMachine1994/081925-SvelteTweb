<script lang="ts">
	import type { MemorialBlock, TextConfig } from '$lib/types/memorial-blocks';

	interface Props {
		block: MemorialBlock;
	}

	let { block }: Props = $props();

	const config = $derived(block.config as TextConfig);

	function getStyleBadge(style: string) {
		switch (style) {
			case 'heading':
				return { label: 'H', class: 'bg-sky-100 text-sky-800' };
			case 'note':
				return { label: 'N', class: 'bg-amber-100 text-amber-800' };
			default:
				return { label: '¶', class: 'bg-slate-100 text-slate-700' };
		}
	}

	function truncateContent(content: string, maxLength: number = 150) {
		if (content.length <= maxLength) return content;
		return content.substring(0, maxLength) + '...';
	}

	const hasCustomStyling = $derived(
		!!config.fontSize || !!config.fontColor || !!config.lineHeight || !!config.textAlign
	);
</script>

<div class="flex flex-col gap-1.5">
	<div class="flex flex-wrap items-center gap-2">
		<span
			class="inline-flex h-5 min-w-5 items-center justify-center rounded px-1 text-xs font-bold {getStyleBadge(
				config.style
			).class}"
		>
			{getStyleBadge(config.style).label}
		</span>
		<span class="text-xs text-slate-500 capitalize">{config.style}</span>
		{#if hasCustomStyling}
			<span class="inline-flex items-center gap-1.5">
				{#if config.fontColor}
					<span
						class="inline-block h-3.5 w-3.5 rounded-full border border-slate-300"
						style="background: {config.fontColor};"
						title="Color: {config.fontColor}"
					></span>
				{/if}
				{#if config.fontSize}
					<span
						class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600"
						title="Font size: {config.fontSize}">{config.fontSize}</span
					>
				{/if}
			</span>
		{/if}
	</div>
	<div
		class="line-clamp-3 whitespace-pre-wrap {config.style === 'heading'
			? 'text-base font-semibold text-slate-900'
			: 'text-sm text-slate-600'}"
	>
		{truncateContent(config.content)}
	</div>
</div>
