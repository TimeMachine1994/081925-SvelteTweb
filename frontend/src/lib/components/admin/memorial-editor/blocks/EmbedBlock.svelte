<script lang="ts">
	import type { MemorialBlock, EmbedConfig } from '$lib/types/memorial-blocks';
	import type { IconKey } from '$lib/admin/icons';
	import { AdminIcon } from '../../ui';

	interface Props {
		block: MemorialBlock;
	}

	let { block }: Props = $props();

	const config = $derived(block.config as EmbedConfig);

	function getEmbedTypeBadge(type: string): { label: string; icon: IconKey; class: string } {
		switch (type) {
			case 'video':
				return { label: 'Video', icon: 'video', class: 'bg-violet-100 text-violet-800' };
			case 'chat':
				return { label: 'Chat', icon: 'chat', class: 'bg-green-100 text-green-800' };
			default:
				return { label: 'Other', icon: 'link', class: 'bg-slate-100 text-slate-700' };
		}
	}

	function truncateCode(code: string, maxLength: number = 80) {
		if (code.length <= maxLength) return code;
		return code.substring(0, maxLength) + '...';
	}
</script>

<div class="flex flex-col gap-1.5">
	<div>
		<span
			class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium {getEmbedTypeBadge(
				config.embedType
			).class}"
		>
			<AdminIcon name={getEmbedTypeBadge(config.embedType).icon} size={12} />
			{getEmbedTypeBadge(config.embedType).label}
		</span>
	</div>
	<code class="block truncate rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600"
		>{truncateCode(config.embedCode)}</code
	>
</div>
