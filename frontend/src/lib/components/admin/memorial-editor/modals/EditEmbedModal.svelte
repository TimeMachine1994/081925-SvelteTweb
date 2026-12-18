<script lang="ts">
	import type { MemorialBlock, EmbedConfig } from '$lib/types/memorial-blocks';
	import { Button, Field, Modal, inputClass, selectClass, textareaClass } from '../../ui';

	interface Props {
		block: MemorialBlock;
		onClose: () => void;
		onSave: (updates: Partial<EmbedConfig>) => void;
	}

	let { block, onClose, onSave }: Props = $props();

	const config = block.config as EmbedConfig;

	// Form state
	let title = $state(config.title || '');
	let embedCode = $state(config.embedCode || '');
	let embedType = $state<'video' | 'chat' | 'other'>(config.embedType || 'video');

	let embedError = $state<string | null>(null);

	function handleSubmit() {
		if (!embedCode.trim()) {
			embedError = 'Please enter embed code';
			return;
		}
		embedError = null;

		onSave({
			title: title.trim(),
			embedCode: embedCode.trim(),
			embedType
		});
	}
</script>

<Modal open title="Edit Embed Block" size="lg" {onClose}>
	<div class="flex flex-col gap-4">
		<Field label="Title (optional)" id="embed-title">
			<input
				id="embed-title"
				type="text"
				class={inputClass}
				bind:value={title}
				placeholder="e.g., YouTube Live Stream"
			/>
		</Field>

		<Field label="Embed Type" id="embed-type">
			<select id="embed-type" class={selectClass} bind:value={embedType}>
				<option value="video">Video</option>
				<option value="chat">Chat</option>
				<option value="other">Other</option>
			</select>
		</Field>

		<Field
			label="Embed Code or URL"
			id="embed-code"
			required
			error={embedError}
			hint="Supports YouTube, Vimeo, and other video platforms"
		>
			<textarea
				id="embed-code"
				class="{textareaClass} font-mono text-xs"
				bind:value={embedCode}
				placeholder="Paste iframe embed code or video URL..."
				rows="6"
			></textarea>
		</Field>

		{#if embedCode.trim()}
			<div>
				<h4 class="mb-2 text-sm font-semibold text-slate-700">Preview</h4>
				<div
					class="overflow-hidden rounded-md border border-slate-200 bg-slate-50 [&_iframe]:aspect-video [&_iframe]:h-auto [&_iframe]:w-full"
				>
					{@html embedCode}
				</div>
			</div>
		{/if}
	</div>
	{#snippet footer()}
		<Button onclick={onClose}>Cancel</Button>
		<Button variant="primary" icon="save" onclick={handleSubmit}>Save Changes</Button>
	{/snippet}
</Modal>
