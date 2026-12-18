<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import {
		AdminIcon,
		Alert,
		Button,
		Card,
		Field,
		Modal,
		SectionHeader,
		Spinner,
		checkboxClass,
		inputClass,
		selectClass,
		textareaClass
	} from '$lib/components/admin/ui';
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	// Form state
	let formData = $state({
		title: data.post.title,
		slug: data.post.slug,
		excerpt: data.post.excerpt,
		content: data.post.content,
		authorName: data.post.authorName,
		authorEmail: data.post.authorEmail,
		authorBio: data.post.authorBio,
		authorAvatar: data.post.authorAvatar,
		featuredImage: data.post.featuredImage,
		featuredImageAlt: data.post.featuredImageAlt,
		category: data.post.category,
		tags: data.post.tags.join(', '),
		status: data.post.status,
		featured: data.post.featured,
		metaTitle: data.post.metaTitle,
		metaDescription: data.post.metaDescription,
		keywords: data.post.keywords.join(', ')
	});

	let showAdvanced = $state(false);
	let showDeleteConfirm = $state(false);
	let showSuccessModal = $state(false);
	let loading = $state(false);
	let deleteLoading = $state(false);
	let uploadingImage = $state(false);
	let uploadingAvatar = $state(false);
	let error = $state('');
	let successMessage = $state('');

	// Auto-generate slug from title
	function generateSlug() {
		if (formData.title) {
			formData.slug = formData.title
				.toLowerCase()
				.replace(/[^a-z0-9\s-]/g, '')
				.replace(/\s+/g, '-')
				.replace(/-+/g, '-')
				.trim();
		}
	}

	// Category options
	const categories = [
		{ value: 'memorial-planning', label: 'Memorial Planning' },
		{ value: 'grief-support', label: 'Grief Support' },
		{ value: 'technology', label: 'Technology' },
		{ value: 'funeral-industry', label: 'Funeral Industry' },
		{ value: 'livestreaming', label: 'Livestreaming' },
		{ value: 'company-news', label: 'Company News' },
		{ value: 'customer-stories', label: 'Customer Stories' }
	];

	// Status options
	const statuses = [
		{ value: 'draft', label: 'Draft' },
		{ value: 'published', label: 'Published' },
		{ value: 'scheduled', label: 'Scheduled' },
		{ value: 'archived', label: 'Archived' }
	];

	// Show form response messages
	$effect(() => {
		if (form?.success) {
			showSuccessModal = true;
			successMessage = form.message || 'Changes saved successfully';
			error = '';
			setTimeout(() => {
				showSuccessModal = false;
			}, 2500);
		} else if (form?.error) {
			error = form.error;
			successMessage = '';
		}
	});

	// Handle image upload to Firebase Storage
	async function uploadImage(file: File, type: 'featured' | 'avatar'): Promise<string> {
		const formData = new FormData();
		formData.append('file', file);
		formData.append('path', `blog-${type}`);

		const response = await fetch('/api/upload-image', {
			method: 'POST',
			body: formData
		});

		if (!response.ok) {
			const errorData = await response.json();
			throw new Error(errorData.error || 'Failed to upload image');
		}

		const data = await response.json();
		return data.url;
	}

	// Handle featured image upload
	async function handleFeaturedImageUpload(event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		try {
			uploadingImage = true;
			error = '';
			const url = await uploadImage(file, 'featured');
			formData.featuredImage = url;
			successMessage = 'Featured image uploaded successfully';
			setTimeout(() => (successMessage = ''), 2000);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to upload image';
		} finally {
			uploadingImage = false;
		}
	}

	// Handle author avatar upload
	async function handleAvatarUpload(event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		try {
			uploadingAvatar = true;
			error = '';
			const url = await uploadImage(file, 'avatar');
			formData.authorAvatar = url;
			successMessage = 'Author avatar uploaded successfully';
			setTimeout(() => (successMessage = ''), 2000);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to upload avatar';
		} finally {
			uploadingAvatar = false;
		}
	}
</script>

<AdminPage
	title="Edit Blog Post"
	subtitle="Update article content and settings"
	actions={[
		{
			label: 'View on Site',
			icon: 'external',
			href: `/blog/${data.post.slug}`,
			external: true
		},
		{
			label: 'Delete',
			icon: 'delete',
			variant: 'danger',
			onclick: () => (showDeleteConfirm = true)
		}
	]}
>
	<div class="mx-auto max-w-4xl">
		{#if error}
			<Alert variant="danger" class="mb-6">{error}</Alert>
		{/if}

		{#if successMessage}
			<Alert variant="success" class="mb-6">{successMessage}</Alert>
		{/if}

		<div
			class="mb-6 flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm"
		>
			<div>
				<span class="text-slate-500">Post ID:</span>
				<span class="font-mono text-xs text-slate-800">{data.post.id}</span>
			</div>
			<div>
				<span class="text-slate-500">Views:</span>
				<span class="font-medium text-slate-800">{data.post.viewCount}</span>
			</div>
			<div>
				<span class="text-slate-500">Reading Time:</span>
				<span class="font-medium text-slate-800">{data.post.readingTime} min</span>
			</div>
			{#if data.post.publishedAt}
				<div>
					<span class="text-slate-500">Published:</span>
					<span class="font-medium text-slate-800"
						>{new Date(data.post.publishedAt).toLocaleDateString()}</span
					>
				</div>
			{/if}
		</div>

		<form
			method="POST"
			action="?/update"
			use:enhance={() => {
				loading = true;
				error = '';
				successMessage = '';
				return async ({ result, update }) => {
					loading = false;
					await update();
				};
			}}
		>
			<Card class="mb-6 space-y-4">
				<SectionHeader title="Basic Information" />

				<Field label="Title" id="title" required>
					<input
						class={inputClass}
						type="text"
						id="title"
						name="title"
						bind:value={formData.title}
						required
						placeholder="Enter blog post title"
					/>
				</Field>

				<Field label="URL Slug" id="slug" required hint={`Preview: /blog/${formData.slug}`}>
					<div class="flex gap-2">
						<input
							class={inputClass}
							type="text"
							id="slug"
							name="slug"
							bind:value={formData.slug}
							required
							placeholder="url-friendly-slug"
						/>
						<Button onclick={generateSlug}>Generate</Button>
					</div>
				</Field>

				<Field label="Excerpt" id="excerpt" required>
					<textarea
						class={textareaClass}
						id="excerpt"
						name="excerpt"
						bind:value={formData.excerpt}
						required
						rows="3"
						placeholder="Brief summary (150-200 characters recommended)"
					></textarea>
				</Field>

				<Field
					label="Content (Markdown)"
					id="content"
					required
					hint="Markdown supported: **bold**, *italic*, [links](url), # headings, etc."
				>
					<textarea
						class={textareaClass}
						id="content"
						name="content"
						bind:value={formData.content}
						required
						rows="15"
						placeholder="Write your blog post content in Markdown format..."
					></textarea>
				</Field>

				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label="Category" id="category" required>
						<select
							class={selectClass}
							id="category"
							name="category"
							bind:value={formData.category}
							required
						>
							{#each categories as cat (cat.value)}
								<option value={cat.value}>{cat.label}</option>
							{/each}
						</select>
					</Field>

					<Field label="Status" id="status" required>
						<select
							class={selectClass}
							id="status"
							name="status"
							bind:value={formData.status}
							required
						>
							{#each statuses as status (status.value)}
								<option value={status.value}>{status.label}</option>
							{/each}
						</select>
					</Field>
				</div>

				<Field label="Tags" id="tags" hint="Separate multiple tags with commas">
					<input
						class={inputClass}
						type="text"
						id="tags"
						name="tags"
						bind:value={formData.tags}
						placeholder="memorial, livestreaming, grief (comma-separated)"
					/>
				</Field>

				<label class="inline-flex items-center gap-2 text-sm text-slate-700">
					<input
						type="checkbox"
						class={checkboxClass}
						name="featured"
						value="true"
						bind:checked={formData.featured}
					/>
					<span>Feature this post on homepage</span>
				</label>
			</Card>

			<Card class="mb-6 space-y-4">
				<SectionHeader title="Author Information" />

				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<Field label="Author Name" id="authorName" required>
						<input
							class={inputClass}
							type="text"
							id="authorName"
							name="authorName"
							bind:value={formData.authorName}
							required
						/>
					</Field>

					<Field label="Author Email" id="authorEmail" required>
						<input
							class={inputClass}
							type="email"
							id="authorEmail"
							name="authorEmail"
							bind:value={formData.authorEmail}
							required
						/>
					</Field>
				</div>

				<Field label="Author Bio" id="authorBio">
					<textarea
						class={textareaClass}
						id="authorBio"
						name="authorBio"
						bind:value={formData.authorBio}
						rows="2"
						placeholder="Brief author biography"
					></textarea>
				</Field>

				<Field
					label="Author Avatar"
					id="authorAvatarFile"
					hint="Recommended: Square image, 200x200px minimum"
				>
					<div class="flex flex-wrap items-center gap-4">
						<input
							type="file"
							id="authorAvatarFile"
							accept="image/*"
							onchange={handleAvatarUpload}
							disabled={uploadingAvatar}
							class="sr-only"
						/>
						<label
							for="authorAvatarFile"
							class="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
						>
							{#if uploadingAvatar}
								<Spinner size={14} /> Uploading...
							{:else}
								<AdminIcon name="upload" size={16} /> Choose Avatar Image
							{/if}
						</label>
						{#if formData.authorAvatar}
							<div class="relative">
								<img
									src={formData.authorAvatar}
									alt="Author avatar"
									class="h-16 w-16 rounded-full border border-slate-200 object-cover"
								/>
								<button
									type="button"
									class="absolute -top-1 -right-1 rounded-full bg-red-600 p-0.5 text-white hover:bg-red-700"
									aria-label="Remove avatar"
									onclick={() => (formData.authorAvatar = '')}
								>
									<AdminIcon name="close" size={12} />
								</button>
							</div>
						{/if}
					</div>
					<input type="hidden" name="authorAvatar" value={formData.authorAvatar} />
				</Field>
			</Card>

			<Card class="mb-6 space-y-4">
				<SectionHeader title="Featured Image" />

				<Field
					label="Upload Featured Image"
					id="featuredImageFile"
					hint="Recommended: 1200x630px for best display"
				>
					<div class="flex flex-col items-start gap-3">
						<input
							type="file"
							id="featuredImageFile"
							accept="image/*"
							onchange={handleFeaturedImageUpload}
							disabled={uploadingImage}
							class="sr-only"
						/>
						<label
							for="featuredImageFile"
							class="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
						>
							{#if uploadingImage}
								<Spinner size={14} /> Uploading...
							{:else}
								<AdminIcon name="upload" size={16} /> Choose Featured Image
							{/if}
						</label>
						{#if formData.featuredImage}
							<div class="flex flex-col items-start gap-2">
								<img
									src={formData.featuredImage}
									alt="Featured"
									class="max-h-60 rounded-md border border-slate-200 object-cover"
								/>
								<Button
									size="sm"
									variant="ghost"
									icon="close"
									onclick={() => (formData.featuredImage = '')}
								>
									Remove
								</Button>
							</div>
						{/if}
					</div>
					<input type="hidden" name="featuredImage" value={formData.featuredImage} />
				</Field>

				<Field label="Alt Text" id="featuredImageAlt">
					<input
						class={inputClass}
						type="text"
						id="featuredImageAlt"
						name="featuredImageAlt"
						bind:value={formData.featuredImageAlt}
						placeholder="Describe the image for accessibility"
					/>
				</Field>
			</Card>

			<button
				type="button"
				class="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
				aria-expanded={showAdvanced}
				onclick={() => (showAdvanced = !showAdvanced)}
			>
				<AdminIcon name={showAdvanced ? 'chevron-down' : 'chevron-right'} size={16} />
				SEO Settings
			</button>

			{#if showAdvanced}
				<Card class="mb-6 space-y-4">
					<SectionHeader title="SEO Metadata" />

					<Field label="Meta Title" id="metaTitle" hint="60 characters max for best display">
						<input
							class={inputClass}
							type="text"
							id="metaTitle"
							name="metaTitle"
							bind:value={formData.metaTitle}
							placeholder="Leave blank to use post title"
						/>
					</Field>

					<Field
						label="Meta Description"
						id="metaDescription"
						hint="160 characters max for best display"
					>
						<textarea
							class={textareaClass}
							id="metaDescription"
							name="metaDescription"
							bind:value={formData.metaDescription}
							rows="2"
							placeholder="Leave blank to use excerpt"
						></textarea>
					</Field>

					<Field label="SEO Keywords" id="keywords">
						<input
							class={inputClass}
							type="text"
							id="keywords"
							name="keywords"
							bind:value={formData.keywords}
							placeholder="memorial planning, livestream service (comma-separated)"
						/>
					</Field>
				</Card>
			{/if}

			<div class="flex flex-wrap justify-end gap-3">
				<Button href="/admin/content/blog" class="min-h-11 sm:min-h-0">Cancel</Button>
				<Button type="submit" variant="primary" icon="save" {loading} class="min-h-11 sm:min-h-0">
					{loading ? 'Saving...' : 'Save Changes'}
				</Button>
			</div>
		</form>
	</div>
</AdminPage>

<Modal
	open={showDeleteConfirm}
	title="Delete Blog Post?"
	size="sm"
	dismissible={!deleteLoading}
	onClose={() => (showDeleteConfirm = false)}
>
	<p class="text-sm text-slate-600">
		Are you sure you want to delete "<strong class="text-slate-900">{data.post.title}</strong>"?
		This action cannot be undone.
	</p>
	{#snippet footer()}
		<Button onclick={() => (showDeleteConfirm = false)} disabled={deleteLoading}>Cancel</Button>
		<form
			method="POST"
			action="?/delete"
			use:enhance={() => {
				deleteLoading = true;
				return async ({ result, update }) => {
					deleteLoading = false;
					await update();
				};
			}}
		>
			<Button type="submit" variant="danger" icon="delete" loading={deleteLoading}
				>Delete Post</Button
			>
		</form>
	{/snippet}
</Modal>

{#if showSuccessModal}
	<div
		class="pointer-events-none fixed inset-0 z-[200] flex items-center justify-center p-4"
		role="status"
	>
		<div
			class="flex flex-col items-center gap-2 rounded-lg bg-white px-10 py-8 text-center shadow-xl"
		>
			<span class="text-green-600"><AdminIcon name="complete" size={48} /></span>
			<h3 class="text-lg font-semibold text-slate-900">Changes Saved!</h3>
			<p class="text-sm text-slate-600">Your blog post has been updated successfully.</p>
		</div>
	</div>
{/if}
