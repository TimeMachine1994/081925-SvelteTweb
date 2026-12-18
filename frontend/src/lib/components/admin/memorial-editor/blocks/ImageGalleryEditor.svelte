<script lang="ts">
	import { flip } from 'svelte/animate';
	import { dndzone } from 'svelte-dnd-action';
	import type { GalleryImage } from '$lib/types/memorial-blocks';
	import { uploadGalleryImageToFirebaseStorage } from '$lib/utils/clientFirebaseStorage';
	import { addGalleryItem, removeGalleryItem, moveGalleryItem } from '$lib/utils/block-utils';
	import { AdminIcon, Field, inputClass } from '../../ui';

	interface Props {
		memorialId: string;
		title?: string;
		images: GalleryImage[];
		onTitleChange: (title: string) => void;
		onImagesChange: (images: GalleryImage[]) => void;
	}

	let { memorialId, title = '', images, onTitleChange, onImagesChange }: Props = $props();

	let isUploading = $state(false);
	let uploadProgress = $state<{ current: number; total: number } | null>(null);
	let uploadError = $state<string | null>(null);
	let captionOpenFor = $state<string | null>(null);

	const sortedImages = $derived([...images].sort((a, b) => a.order - b.order));

	// Local dnd copy — kept in sync with the sorted prop, mutated during
	// drag, and committed back via onImagesChange on finalize.
	let dndItems = $state<GalleryImage[]>([]);
	$effect(() => {
		dndItems = sortedImages;
	});

	const flipDurationMs = 200;

	// Disabled while an input is focused (so text selection/typing isn't
	// hijacked by the drag handler) or while an upload is in flight.
	let dragDisabled = $state(false);

	function handleDndConsider(e: CustomEvent<{ items: GalleryImage[] }>) {
		dndItems = e.detail.items;
	}

	function handleDndFinalize(e: CustomEvent<{ items: GalleryImage[] }>) {
		dndItems = e.detail.items;
		onImagesChange(dndItems.map((img, index) => ({ ...img, order: index })));
	}

	async function handleFiles(e: Event) {
		const input = e.target as HTMLInputElement;
		const files = Array.from(input.files || []);
		if (files.length === 0) return;

		isUploading = true;
		uploadError = null;
		let current = images;

		try {
			for (let i = 0; i < files.length; i++) {
				uploadProgress = { current: i + 1, total: files.length };
				const { downloadURL, storagePath, width, height } =
					await uploadGalleryImageToFirebaseStorage(files[i], memorialId);
				current = addGalleryItem(current, {
					id: crypto.randomUUID(),
					url: downloadURL,
					storagePath,
					width,
					height
				});
				onImagesChange(current);
			}
		} catch (err: any) {
			console.error('Error uploading gallery image:', err);
			uploadError = err?.message || 'Failed to upload image';
		} finally {
			isUploading = false;
			uploadProgress = null;
			input.value = '';
		}
	}

	function handleRemove(id: string) {
		onImagesChange(removeGalleryItem(images, id));
	}

	function handleMove(id: string, direction: 'up' | 'down') {
		onImagesChange(moveGalleryItem(images, id, direction));
	}

	function handleCaptionInput(id: string, caption: string) {
		onImagesChange(images.map((img) => (img.id === id ? { ...img, caption } : img)));
	}

	// Backfill intrinsic dimensions for images added before this feature, so
	// the public masonry can size them correctly without a visible reflow.
	function handleThumbLoad(image: GalleryImage, e: Event) {
		if (image.width && image.height) return;
		const img = e.target as HTMLImageElement;
		if (!img.naturalWidth || !img.naturalHeight) return;
		onImagesChange(
			images.map((i) =>
				i.id === image.id ? { ...i, width: img.naturalWidth, height: img.naturalHeight } : i
			)
		);
	}
</script>

<div class="flex flex-col gap-4">
	<Field label="Gallery Title (optional)" id="gallery-title">
		<input
			id="gallery-title"
			type="text"
			class={inputClass}
			value={title}
			oninput={(e) => onTitleChange((e.target as HTMLInputElement).value)}
			placeholder="e.g., Photos Through the Years"
		/>
	</Field>

	<Field
		label="Add Images"
		id="gallery-images"
		error={uploadError}
		hint={isUploading && uploadProgress
			? `Uploading ${uploadProgress.current} of ${uploadProgress.total}…`
			: undefined}
	>
		<input
			id="gallery-images"
			type="file"
			accept="image/*"
			multiple
			class="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-sky-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-sky-700 hover:file:bg-sky-100"
			onchange={handleFiles}
			disabled={isUploading}
		/>
	</Field>

	{#if dndItems.length > 0}
		<p class="text-xs text-slate-500">Drag to reorder, or use the arrow buttons.</p>
		<div
			class="grid grid-cols-2 gap-3 sm:grid-cols-3"
			use:dndzone={{
				items: dndItems,
				flipDurationMs,
				dragDisabled: dragDisabled || isUploading,
				dropTargetStyle: { outline: '2px dashed #0284c7', outlineOffset: '4px' }
			}}
			onconsider={handleDndConsider}
			onfinalize={handleDndFinalize}
		>
			{#each dndItems as image, index (image.id)}
				<div
					class="flex flex-col gap-1.5 rounded-md border border-slate-200 bg-white p-2"
					animate:flip={{ duration: flipDurationMs }}
				>
					<div class="aspect-square overflow-hidden rounded bg-slate-100">
						<img
							class="h-full w-full object-cover"
							src={image.url}
							alt={image.caption || 'Gallery image'}
							onload={(e) => handleThumbLoad(image, e)}
						/>
					</div>
					<div class="flex items-center justify-between gap-1">
						<div class="flex gap-1">
							<button
								type="button"
								class="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
								onclick={() => handleMove(image.id, 'up')}
								disabled={index === 0}
								title="Move earlier"
								aria-label="Move image earlier"
							>
								<AdminIcon name="back" size={13} />
							</button>
							<button
								type="button"
								class="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
								onclick={() => handleMove(image.id, 'down')}
								disabled={index === dndItems.length - 1}
								title="Move later"
								aria-label="Move image later"
							>
								<AdminIcon name="chevron-right" size={13} />
							</button>
						</div>
						<button
							type="button"
							class="rounded border border-slate-200 p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
							onclick={() => handleRemove(image.id)}
							title="Remove image"
							aria-label="Remove image"
						>
							<AdminIcon name="close" size={13} />
						</button>
					</div>
					{#if captionOpenFor === image.id}
						<input
							type="text"
							class="{inputClass} py-1 text-xs"
							aria-label="Caption"
							value={image.caption || ''}
							oninput={(e) => handleCaptionInput(image.id, (e.target as HTMLInputElement).value)}
							onfocus={() => (dragDisabled = true)}
							onblur={() => {
								dragDisabled = false;
								captionOpenFor = image.caption ? captionOpenFor : null;
							}}
							placeholder="Caption (optional)"
						/>
					{:else}
						<button
							type="button"
							class="truncate text-left text-xs text-sky-700 hover:underline"
							onclick={() => (captionOpenFor = image.id)}
						>
							{image.caption ? `"${image.caption}"` : '+ Add caption'}
						</button>
					{/if}
				</div>
			{/each}
		</div>
		<p class="text-xs text-slate-500">
			{dndItems.length} photo{dndItems.length === 1 ? '' : 's'} added
		</p>
	{/if}
</div>
