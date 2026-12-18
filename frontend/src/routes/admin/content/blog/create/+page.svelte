<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import {
		AdminIcon,
		Alert,
		Button,
		Card,
		Field,
		SectionHeader,
		checkboxClass,
		inputClass,
		selectClass,
		textareaClass
	} from '$lib/components/admin/ui';
	import { enhance } from '$app/forms';

	let { data } = $props();

	// Form state
	let formData = $state({
		title: '',
		slug: '',
		excerpt: '',
		content: '',
		authorName: data.author.name,
		authorEmail: data.author.email,
		authorBio: '',
		authorAvatar: '',
		featuredImage: '',
		featuredImageAlt: '',
		category: 'memorial-planning',
		tags: '',
		status: 'draft',
		featured: false,
		metaTitle: '',
		metaDescription: '',
		keywords: ''
	});

	let showAdvanced = $state(false);
	let loading = $state(false);
	let error = $state('');

	// Auto-generate slug from title
	function generateSlug() {
		if (!formData.slug && formData.title) {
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
</script>

<AdminPage
	title="Create Blog Post"
	subtitle="Write a new article for the blog"
	actions={[{ label: 'Cancel', icon: 'close', href: '/admin/content/blog' }]}
>
	<div class="mx-auto max-w-4xl">
		{#if error}
			<Alert variant="danger" class="mb-6">{error}</Alert>
		{/if}

		<form
			method="POST"
			action="?/create"
			use:enhance={() => {
				loading = true;
				error = '';
				return async ({ result, update }) => {
					loading = false;
					if (result.type === 'failure') {
						error = String(result.data?.error || 'Failed to create blog post');
					}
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
						onblur={generateSlug}
						required
						placeholder="Enter blog post title"
					/>
				</Field>

				<Field
					label="URL Slug"
					id="slug"
					required
					hint={`Preview: /blog/${formData.slug || 'your-slug-here'}`}
				>
					<input
						class={inputClass}
						type="text"
						id="slug"
						name="slug"
						bind:value={formData.slug}
						placeholder="auto-generated-from-title"
					/>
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
			</Card>

			<Card class="mb-6 space-y-4">
				<SectionHeader title="Featured Image" />

				<Field
					label="Image URL"
					id="featuredImage"
					hint="Upload images to Firebase Storage or use external URL"
				>
					<input
						class={inputClass}
						type="url"
						id="featuredImage"
						name="featuredImage"
						bind:value={formData.featuredImage}
						placeholder="https://example.com/image.jpg"
					/>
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
				SEO Settings (Optional)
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
				<Button type="submit" variant="primary" icon="add" {loading} class="min-h-11 sm:min-h-0">
					{loading ? 'Creating...' : 'Create Blog Post'}
				</Button>
			</div>
		</form>
	</div>
</AdminPage>
