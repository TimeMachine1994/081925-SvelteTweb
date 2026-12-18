<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/stores';
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import WikiEditor from '$lib/components/wiki/WikiEditor.svelte';
	import { Button, Card, Field, inputClass } from '$lib/components/admin/ui';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	// Pre-fill title from URL query parameter
	const titleFromUrl = $page.url.searchParams.get('title') || '';

	let title = $state(titleFromUrl);
	let content = $state('');
	let category = $state('');
	let tags = $state('');
	let isSubmitting = $state(false);

	const pageMap = $derived(new Map(Object.entries(data.pageMap)));

	// Common categories (can be customized)
	const suggestedCategories = [
		'Documentation',
		'Guides',
		'API Reference',
		'Troubleshooting',
		'Best Practices',
		'FAQ'
	];
</script>

<AdminPage title="New wiki page" subtitle="Add a page to the internal knowledge base">
	<form
		method="POST"
		use:enhance={() => {
			isSubmitting = true;
			return async ({ update }) => {
				await update();
				isSubmitting = false;
			};
		}}
	>
		<!-- Metadata Section -->
		<Card class="mb-6 space-y-4">
			<Field
				label="Page Title"
				id="title"
				required
				hint="This will be used as the page heading and URL"
			>
				<input
					type="text"
					id="title"
					name="title"
					class={inputClass}
					bind:value={title}
					placeholder="Enter page title..."
					required
				/>
			</Field>

			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Field label="Category" id="category">
					<input
						type="text"
						id="category"
						name="category"
						class={inputClass}
						bind:value={category}
						list="category-suggestions"
						placeholder="Select or create category..."
					/>
					<datalist id="category-suggestions">
						{#each suggestedCategories as cat (cat)}
							<option value={cat}></option>
						{/each}
					</datalist>
				</Field>

				<Field label="Tags" id="tags" hint="Separate tags with commas">
					<input
						type="text"
						id="tags"
						name="tags"
						class={inputClass}
						bind:value={tags}
						placeholder="tag1, tag2, tag3..."
					/>
				</Field>
			</div>
		</Card>

		<!-- Editor Section -->
		<Card class="mb-6">
			<span class="mb-2 block text-sm font-semibold text-slate-700">
				Content<span class="text-red-600"> *</span>
			</span>
			<input type="hidden" name="content" value={content} />
			<WikiEditor bind:content {pageMap} />
			<div class="mt-4 rounded-md bg-slate-50 p-4 text-sm text-slate-600">
				<h4 class="mb-2 font-semibold text-slate-800">Formatting Tips</h4>
				<ul class="grid grid-cols-1 gap-1 sm:grid-cols-2">
					<li><strong>Headers:</strong> # H1, ## H2, ### H3</li>
					<li><strong>Bold:</strong> **bold text**</li>
					<li><strong>Italic:</strong> *italic text*</li>
					<li><strong>Wiki Links:</strong> [[Page Title]] or [[Page Title|Display Text]]</li>
					<li><strong>External Links:</strong> [Link Text](https://url.com)</li>
					<li><strong>Code:</strong> `inline code` or ```code block```</li>
				</ul>
			</div>
		</Card>

		<!-- Actions -->
		<div class="flex flex-wrap justify-end gap-3">
			<Button href="/admin/wiki">Cancel</Button>
			<Button
				type="submit"
				variant="primary"
				icon="add"
				loading={isSubmitting}
				disabled={!title || !content}
			>
				{isSubmitting ? 'Creating...' : 'Create Page'}
			</Button>
		</div>
	</form>
</AdminPage>
