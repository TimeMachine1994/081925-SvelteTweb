<script lang="ts">
	import WikiSearch from '$lib/components/wiki/WikiSearch.svelte';
	import WikiCategoryFilter from '$lib/components/wiki/WikiCategoryFilter.svelte';
	import WikiPageCard from '$lib/components/wiki/WikiPageCard.svelte';
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import { StatCard, EmptyState, Button } from '$lib/components/admin/ui';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let selectedCategory = $state<string | null>(null);

	const filteredPages = $derived(() => {
		let filtered = data.pages;

		// Filter by category
		if (selectedCategory) {
			filtered = filtered.filter((page) => page.category === selectedCategory);
		}

		return filtered;
	});

	const stats = $derived(() => {
		const totalPages = data.pages.length;
		const categories = new Set(data.pages.map((p) => p.category).filter(Boolean)).size;
		const totalViews = data.pages.reduce((sum, p) => sum + p.viewCount, 0);

		return { totalPages, categories, totalViews };
	});
</script>

<AdminPage
	title="Wiki"
	subtitle="Internal knowledge base and documentation"
	actions={[{ label: 'New page', icon: 'add', variant: 'primary', href: '/admin/wiki/new' }]}
>
	<!-- Stats -->
	<div class="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
		<StatCard label="Total Pages" value={stats().totalPages} icon="wiki" variant="info" />
		<StatCard label="Categories" value={stats().categories} icon="content" variant="neutral" />
		<StatCard label="Total Views" value={stats().totalViews} icon="view" variant="success" />
	</div>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
		<!-- Sidebar -->
		<aside class="lg:sticky lg:top-20 lg:self-start">
			<WikiCategoryFilter pages={data.pages} bind:selectedCategory />
		</aside>

		<!-- Page List -->
		<div class="min-w-0">
			<!-- Search -->
			<div class="mb-4">
				<WikiSearch pages={data.pages} />
			</div>

			<!-- Pages Grid -->
			{#if filteredPages().length === 0}
				{#if selectedCategory}
					<EmptyState
						icon="wiki"
						title="No pages in this category"
						description="Try selecting a different category or create a new page."
					/>
				{:else}
					<EmptyState
						icon="wiki"
						title="No wiki pages yet"
						description="Get started by creating your first page."
					>
						<Button variant="primary" icon="add" href="/admin/wiki/new">Create First Page</Button>
					</EmptyState>
				{/if}
			{:else}
				<div class="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
					{#each filteredPages() as page (page.id)}
						<WikiPageCard {page} />
					{/each}
				</div>
			{/if}
		</div>
	</div>
</AdminPage>
