<script lang="ts">
	import { AdminIcon, Badge } from '$lib/components/admin/ui';
	import type { WikiPage } from '$lib/types/wiki';
	import { extractExcerpt, estimateReadingTime } from '$lib/utils/wiki/markdown';

	interface Props {
		page: WikiPage;
	}

	let { page }: Props = $props();

	const excerpt = $derived(extractExcerpt(page.content, 150));
	const readingTime = $derived(estimateReadingTime(page.content));
	const formattedDate = $derived(
		new Date(page.updatedAt).toLocaleDateString('en-US', {
			month: 'short',
			day: 'numeric',
			year: 'numeric'
		})
	);
</script>

<a
	href="/admin/wiki/{page.slug}"
	class="flex h-full flex-col gap-3 rounded-lg border border-slate-200 bg-white p-5 transition-all hover:border-sky-300 hover:shadow-sm"
>
	<div class="flex items-start justify-between gap-2">
		<h3 class="font-semibold text-slate-900">{page.title}</h3>
		{#if page.category}
			<Badge variant="info" class="shrink-0">{page.category}</Badge>
		{/if}
	</div>

	<p class="line-clamp-3 flex-1 text-sm text-slate-600">{excerpt}</p>

	<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
		<div class="flex items-center gap-3">
			<span class="inline-flex items-center gap-1">
				<AdminIcon name="clock" size={13} />
				{readingTime} min read
			</span>
			<span class="inline-flex items-center gap-1">
				<AdminIcon name="calendar" size={13} />
				{formattedDate}
			</span>
		</div>

		{#if page.tags.length > 0}
			<div class="flex flex-wrap gap-1">
				{#each page.tags.slice(0, 3) as tag (tag)}
					<span class="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">{tag}</span>
				{/each}
			</div>
		{/if}
	</div>
</a>
