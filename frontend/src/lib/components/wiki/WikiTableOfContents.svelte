<script lang="ts">
	import type { TableOfContentsItem } from '$lib/types/wiki';

	interface Props {
		items: TableOfContentsItem[];
		currentId?: string;
	}

	let { items, currentId = $bindable('') }: Props = $props();

	function scrollToHeading(id: string) {
		const element = document.getElementById(id);
		if (element) {
			// Get element position and scroll with offset
			const offset = 80; // Account for any fixed headers
			const elementPosition = element.getBoundingClientRect().top;
			const offsetPosition = elementPosition + window.pageYOffset - offset;

			window.scrollTo({
				top: offsetPosition,
				behavior: 'smooth'
			});

			currentId = id;
		}
	}
</script>

{#snippet entry(item: { id: string; text: string; level: number }, nested: boolean)}
	<button
		class="block w-full rounded px-2 py-1 text-left text-sm transition-colors {nested
			? 'pl-5 text-xs'
			: ''} {currentId === item.id
			? 'bg-sky-50 font-medium text-sky-800'
			: 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}"
		onclick={() => scrollToHeading(item.id)}
	>
		{item.text}
	</button>
{/snippet}

<nav class="rounded-lg border border-slate-200 bg-white p-4" aria-label="Table of contents">
	<h3 class="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
		Table of Contents
	</h3>

	{#if items.length === 0}
		<p class="text-sm text-slate-500 italic">No headings found</p>
	{:else}
		<ul class="flex flex-col gap-0.5">
			{#each items as item (item.id)}
				<li>
					{@render entry(item, false)}
					{#if item.children.length > 0}
						<ul class="flex flex-col gap-0.5">
							{#each item.children as child (child.id)}
								<li>{@render entry(child, true)}</li>
							{/each}
						</ul>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</nav>
