<script lang="ts">
	import type { WikiPage } from '$lib/types/wiki';

	interface Props {
		pages: WikiPage[];
		selectedCategory?: string | null;
		onCategoryChange?: (category: string | null) => void;
	}

	let { pages, selectedCategory = $bindable(null), onCategoryChange }: Props = $props();

	const categories = $derived(() => {
		const categoryMap = new Map<string, number>();

		pages.forEach((page) => {
			if (page.category) {
				categoryMap.set(page.category, (categoryMap.get(page.category) || 0) + 1);
			}
		});

		return Array.from(categoryMap.entries())
			.map(([name, count]) => ({ name, count }))
			.sort((a, b) => a.name.localeCompare(b.name));
	});

	function selectCategory(category: string | null) {
		selectedCategory = category;
		onCategoryChange?.(category);
	}
</script>

{#snippet categoryButton(name: string | null, label: string, count: number)}
	{@const active = selectedCategory === name}
	<button
		class="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors {active
			? 'bg-sky-50 font-medium text-sky-800'
			: 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}"
		aria-pressed={active}
		onclick={() => selectCategory(name)}
	>
		<span class="truncate">{label}</span>
		<span
			class="rounded-full px-2 py-0.5 text-xs font-semibold {active
				? 'bg-sky-100 text-sky-700'
				: 'bg-slate-100 text-slate-500'}">{count}</span
		>
	</button>
{/snippet}

<div class="rounded-lg border border-slate-200 bg-white p-3">
	<h3 class="px-3 pt-1 pb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
		Categories
	</h3>

	<ul class="flex flex-col gap-0.5">
		<li>{@render categoryButton(null, 'All Pages', pages.length)}</li>
		{#each categories() as category (category.name)}
			<li>{@render categoryButton(category.name, category.name, category.count)}</li>
		{/each}
	</ul>
</div>
