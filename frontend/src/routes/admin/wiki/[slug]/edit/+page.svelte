<script lang="ts">
	import { enhance } from '$app/forms';
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import WikiEditor from '$lib/components/wiki/WikiEditor.svelte';
	import { Button, Card, Field, Modal, inputClass } from '$lib/components/admin/ui';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let title = $state(data.page.title);
	let content = $state(data.page.content);
	let category = $state(data.page.category || '');
	let tags = $state(data.page.tags.join(', '));
	let isSubmitting = $state(false);
	let isDeleting = $state(false);
	let showDeleteConfirm = $state(false);

	const pageMap = $derived(new Map(Object.entries(data.pageMap)));

	const suggestedCategories = [
		'Documentation',
		'Guides',
		'API Reference',
		'Troubleshooting',
		'Best Practices',
		'FAQ'
	];
</script>

<AdminPage
	title="Edit: {data.page.title}"
	subtitle="Version {data.page.version}"
	breadcrumbs={[
		{ label: 'Admin', href: '/admin' },
		{ label: 'System' },
		{ label: 'Wiki', href: '/admin/wiki' },
		{ label: data.page.title, href: `/admin/wiki/${data.page.slug}` },
		{ label: 'Edit' }
	]}
>
	<form
		method="POST"
		action="?/update"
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
			<Field label="Page Title" id="title" required>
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
		</Card>

		<!-- Actions -->
		<div class="flex flex-wrap items-center justify-between gap-3">
			<Button variant="danger" icon="delete" onclick={() => (showDeleteConfirm = true)}>
				Delete
			</Button>

			<div class="flex flex-wrap gap-3">
				<Button href="/admin/wiki/{data.page.slug}">Cancel</Button>
				<Button
					type="submit"
					variant="primary"
					icon="save"
					loading={isSubmitting}
					disabled={!title || !content}
				>
					{isSubmitting ? 'Saving...' : 'Save Changes'}
				</Button>
			</div>
		</div>
	</form>
</AdminPage>

<!-- Delete Confirmation Modal -->
<Modal
	open={showDeleteConfirm}
	title="Delete Page"
	size="sm"
	dismissible={!isDeleting}
	onClose={() => (showDeleteConfirm = false)}
>
	<p class="text-sm text-slate-600">
		Are you sure you want to delete "<strong class="text-slate-900">{data.page.title}</strong>"?
	</p>
	<p class="mt-2 text-sm font-medium text-red-700">This action cannot be undone.</p>
	{#snippet footer()}
		<Button onclick={() => (showDeleteConfirm = false)} disabled={isDeleting}>Cancel</Button>
		<form
			method="POST"
			action="?/delete"
			use:enhance={() => {
				isDeleting = true;
				return async ({ update }) => {
					await update();
					isDeleting = false;
				};
			}}
		>
			<Button type="submit" variant="danger" icon="delete" loading={isDeleting}>Delete Page</Button>
		</form>
	{/snippet}
</Modal>
