<script lang="ts">
	import { AdminIcon, Badge, inputClass } from '$lib/components/admin/ui';
	import type { WikiPage } from '$lib/types/wiki';
	import { searchPages } from '$lib/utils/wiki/search';

	interface Props {
		pages: WikiPage[];
		onResultClick?: () => void;
	}

	let { pages, onResultClick }: Props = $props();

	let query = $state('');
	let showResults = $state(false);

	const results = $derived(query.length >= 2 ? searchPages(pages, query) : []);

	function handleInput() {
		showResults = query.length >= 2;
	}

	function handleResultClick() {
		query = '';
		showResults = false;
		onResultClick?.();
	}

	function handleBlur() {
		// Delay to allow click events to fire
		setTimeout(() => {
			showResults = false;
		}, 200);
	}
</script>

<div class="relative">
	<div class="relative">
		<span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400">
			<AdminIcon name="search" size={16} />
		</span>
		<input
			type="search"
			class="{inputClass} pr-9 pl-9"
			aria-label="Search wiki pages"
			placeholder="Search wiki pages..."
			bind:value={query}
			oninput={handleInput}
			onfocus={handleInput}
			onblur={handleBlur}
		/>
		{#if query}
			<button
				type="button"
				class="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
				aria-label="Clear search"
				onclick={() => (query = '')}
			>
				<AdminIcon name="close" size={14} />
			</button>
		{/if}
	</div>

	{#if showResults}
		<div
			class="absolute inset-x-0 top-full z-30 mt-1 max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"
		>
			{#if results.length === 0}
				<p class="p-4 text-sm text-slate-500">No pages found for "{query}"</p>
			{:else}
				<div class="border-b border-slate-100 px-4 py-2 text-xs font-medium text-slate-500">
					{results.length} result{results.length === 1 ? '' : 's'}
				</div>
				<ul class="divide-y divide-slate-100">
					{#each results as result (result.slug)}
						<li>
							<a
								href="/admin/wiki/{result.slug}"
								onclick={handleResultClick}
								class="block px-4 py-3 hover:bg-slate-50"
							>
								<div class="flex items-center justify-between gap-2">
									<span class="font-medium text-slate-900">{result.title}</span>
									{#if result.category}
										<Badge variant="info">{result.category}</Badge>
									{/if}
								</div>
								<p class="mt-1 line-clamp-2 text-sm text-slate-600">{result.excerpt}</p>
								{#if result.tags.length > 0}
									<div class="mt-1.5 flex flex-wrap gap-1">
										{#each result.tags.slice(0, 3) as tag (tag)}
											<span class="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600"
												>{tag}</span
											>
										{/each}
									</div>
								{/if}
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}
</div>
