<script lang="ts">
	import type { MemorialBlock, ImageGalleryConfig, GalleryImage } from '$lib/types/memorial-blocks';
	import ImageGalleryEditor from '../blocks/ImageGalleryEditor.svelte';
	import { Button, Modal } from '../../ui';

	interface Props {
		block: MemorialBlock;
		memorialId: string;
		onClose: () => void;
		onSave: (updates: Partial<ImageGalleryConfig>) => void;
	}

	let { block, memorialId, onClose, onSave }: Props = $props();

	const config = block.config as ImageGalleryConfig;

	let title = $state(config.title || '');
	let images = $state<GalleryImage[]>(config.images || []);

	function handleSubmit() {
		onSave({ title: title.trim() || undefined, images });
	}
</script>

<Modal open title="Edit Image Gallery" size="xl" {onClose}>
	<ImageGalleryEditor
		{memorialId}
		{title}
		{images}
		onTitleChange={(t) => (title = t)}
		onImagesChange={(imgs) => (images = imgs)}
	/>
	{#snippet footer()}
		<Button onclick={onClose}>Cancel</Button>
		<Button variant="primary" icon="save" onclick={handleSubmit}>Save Changes</Button>
	{/snippet}
</Modal>
