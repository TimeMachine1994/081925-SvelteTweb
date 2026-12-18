<script lang="ts">
	import { parseMarkdown } from '$lib/utils/wiki/markdown';
	import { replaceWikiLinksClient } from '$lib/utils/wiki/wiki-links';
	import { generateTableOfContents } from '$lib/utils/wiki/toc';
	import WikiTableOfContents from '$lib/components/wiki/WikiTableOfContents.svelte';
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import { AdminIcon, Badge, Card } from '$lib/components/admin/ui';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const page = $derived(data.page);
	const pageMap = $derived(new Map(Object.entries(data.pageMap)));

	const htmlContent = $derived(() => {
		let html = parseMarkdown(page.content);
		if (pageMap.size > 0) {
			html = replaceWikiLinksClient(html, pageMap);
		}
		return html;
	});

	const toc = $derived(generateTableOfContents(page.content));

	const formattedDate = $derived(
		new Date(page.updatedAt).toLocaleDateString('en-US', {
			month: 'long',
			day: 'numeric',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		})
	);
</script>

<AdminPage
	title={page.title}
	breadcrumbs={[
		{ label: 'Admin', href: '/admin' },
		{ label: 'System' },
		{ label: 'Wiki', href: '/admin/wiki' },
		{ label: page.title }
	]}
	actions={[
		{ label: 'Edit', icon: 'edit', variant: 'primary', href: `/admin/wiki/${page.slug}/edit` }
	]}
>
	{#snippet meta()}
		{#if page.category}
			<Badge variant="info">{page.category}</Badge>
		{/if}
		<span class="inline-flex items-center gap-1 text-xs">
			<AdminIcon name="clock" size={13} /> Updated {formattedDate}
		</span>
		<span class="inline-flex items-center gap-1 text-xs">
			<AdminIcon name="view" size={13} />
			{page.viewCount} views
		</span>
		<span class="inline-flex items-center gap-1 text-xs">
			<AdminIcon name="user" size={13} />
			{page.updatedByEmail}
		</span>
	{/snippet}

	{#if page.tags.length > 0}
		<div class="mb-4 flex flex-wrap gap-2">
			{#each page.tags as tag (tag)}
				<Badge icon="tag">{tag}</Badge>
			{/each}
		</div>
	{/if}

	<!-- Content Layout -->
	<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
		<!-- Main Content -->
		<Card>
			<article
				class="prose max-w-none prose-slate prose-headings:scroll-mt-24 prose-a:text-sky-700 prose-code:before:content-none prose-code:after:content-none prose-img:rounded-md [&_a.wiki-link]:border-b [&_a.wiki-link]:border-sky-300 [&_a.wiki-link]:no-underline [&_a.wiki-link-broken]:border-b [&_a.wiki-link-broken]:border-dashed [&_a.wiki-link-broken]:border-red-400 [&_a.wiki-link-broken]:text-red-600 [&_a.wiki-link-broken]:no-underline"
			>
				{@html htmlContent()}
			</article>
		</Card>

		<!-- Table of Contents -->
		{#if toc.length > 0}
			<aside class="lg:sticky lg:top-20 lg:self-start">
				<WikiTableOfContents items={toc} />
			</aside>
		{/if}
	</div>
</AdminPage>
