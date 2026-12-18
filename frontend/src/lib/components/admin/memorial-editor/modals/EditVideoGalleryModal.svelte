<script lang="ts">
	import type {
		MemorialBlock,
		VideoGalleryConfig,
		GalleryVideoItem
	} from '$lib/types/memorial-blocks';
	import VideoGalleryEditor from '../blocks/VideoGalleryEditor.svelte';
	import { Button, Modal } from '../../ui';

	interface Props {
		block: MemorialBlock;
		memorialId: string;
		streams?: any[];
		onClose: () => void;
		onSave: (updates: Partial<VideoGalleryConfig>) => void;
	}

	let { block, memorialId, streams = [], onClose, onSave }: Props = $props();

	const config = block.config as VideoGalleryConfig;

	let title = $state(config.title || '');
	let videos = $state<GalleryVideoItem[]>(config.videos || []);

	function handleSubmit() {
		onSave({ title: title.trim() || undefined, videos });
	}
</script>

<Modal open title="Edit Tribute Video Gallery" size="xl" {onClose}>
	<VideoGalleryEditor
		{memorialId}
		{streams}
		{title}
		{videos}
		onTitleChange={(t) => (title = t)}
		onVideosChange={(v) => (videos = v)}
	/>
	{#snippet footer()}
		<Button onclick={onClose}>Cancel</Button>
		<Button variant="primary" icon="save" onclick={handleSubmit}>Save Changes</Button>
	{/snippet}
</Modal>
