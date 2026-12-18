<script lang="ts">
	import type { MemorialBlock, TextConfig, TextStyle } from '$lib/types/memorial-blocks';
	import { AdminIcon, Button, Field, Modal, selectClass, textareaClass } from '../../ui';

	interface Props {
		block: MemorialBlock;
		onClose: () => void;
		onSave: (updates: Partial<TextConfig>) => void;
	}

	let { block, onClose, onSave }: Props = $props();

	const config = block.config as TextConfig;

	// Font size presets
	const fontSizeOptions = [
		{ label: 'Small', value: '0.875rem' },
		{ label: 'Normal', value: '1rem' },
		{ label: 'Medium', value: '1.125rem' },
		{ label: 'Large', value: '1.25rem' },
		{ label: 'XL', value: '1.5rem' },
		{ label: '2XL', value: '2rem' },
		{ label: '3XL', value: '2.5rem' }
	];

	// Line height presets
	const lineHeightOptions = [
		{ label: 'Tight', value: '1.2' },
		{ label: 'Normal', value: '1.4' },
		{ label: 'Relaxed', value: '1.7' },
		{ label: 'Loose', value: '2.0' }
	];

	// Smart defaults based on style
	function getDefaultFontSize(s: TextStyle): string {
		return s === 'heading' ? '2rem' : '1.125rem';
	}
	function getDefaultFontColor(s: TextStyle): string {
		return s === 'note' ? '#92400e' : '#ffffff';
	}
	function getDefaultLineHeight(s: TextStyle): string {
		return s === 'heading' ? '1.3' : '1.7';
	}

	// Form state
	let content = $state(config.content || '');
	let style = $state<TextStyle>(config.style || 'paragraph');
	let fontSize = $state(config.fontSize || getDefaultFontSize(config.style || 'paragraph'));
	let fontColor = $state(config.fontColor || getDefaultFontColor(config.style || 'paragraph'));
	let lineHeight = $state(config.lineHeight || getDefaultLineHeight(config.style || 'paragraph'));
	let textAlign = $state<'left' | 'center' | 'right'>(config.textAlign || 'center');

	// When style changes, update defaults if current values match the old defaults
	let prevStyle = $state<TextStyle>(config.style || 'paragraph');
	function handleStyleChange() {
		if (fontSize === getDefaultFontSize(prevStyle)) fontSize = getDefaultFontSize(style);
		if (fontColor === getDefaultFontColor(prevStyle)) fontColor = getDefaultFontColor(style);
		if (lineHeight === getDefaultLineHeight(prevStyle)) lineHeight = getDefaultLineHeight(style);
		prevStyle = style;
	}

	let contentError = $state<string | null>(null);

	function handleSubmit() {
		if (!content.trim()) {
			contentError = 'Please enter text content';
			return;
		}
		contentError = null;

		onSave({
			content: content.trim(),
			style,
			fontSize,
			fontColor,
			lineHeight,
			textAlign
		});
	}
</script>

<Modal open title="Edit Text Block" size="lg" {onClose}>
	<div class="flex flex-col gap-4">
		<Field label="Style" id="text-style">
			<select id="text-style" class={selectClass} bind:value={style} onchange={handleStyleChange}>
				<option value="paragraph">Paragraph — Normal body text</option>
				<option value="heading">Heading — Larger, bold text</option>
				<option value="note">Note — Styled card with background</option>
			</select>
		</Field>

		<!-- Styling Controls -->
		<div class="grid grid-cols-1 gap-4 rounded-md bg-slate-50 p-4 sm:grid-cols-2">
			<Field label="Font Color" id="font-color">
				<div class="flex items-center gap-2">
					<input
						id="font-color"
						type="color"
						bind:value={fontColor}
						class="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
					/>
					<span class="font-mono text-xs text-slate-600">{fontColor}</span>
					<button
						type="button"
						class="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-800"
						title="Reset to default"
						aria-label="Reset font color to default"
						onclick={() => (fontColor = getDefaultFontColor(style))}
					>
						<AdminIcon name="reset" size={14} />
					</button>
				</div>
			</Field>

			<Field label="Font Size" id="font-size">
				<select id="font-size" class={selectClass} bind:value={fontSize}>
					{#each fontSizeOptions as opt (opt.value)}
						<option value={opt.value}>{opt.label} ({opt.value})</option>
					{/each}
				</select>
			</Field>

			<Field label="Line Height" id="line-height">
				<select id="line-height" class={selectClass} bind:value={lineHeight}>
					{#each lineHeightOptions as opt (opt.value)}
						<option value={opt.value}>{opt.label} ({opt.value})</option>
					{/each}
				</select>
			</Field>

			<div class="flex flex-col gap-1.5">
				<span class="text-sm font-semibold text-slate-700">Text Align</span>
				<div
					class="inline-flex w-fit overflow-hidden rounded-md border border-slate-300 bg-white"
					role="group"
					aria-label="Text align"
				>
					{#each [{ v: 'left', icon: 'align-left' }, { v: 'center', icon: 'align-center' }, { v: 'right', icon: 'align-right' }] as opt (opt.v)}
						<button
							type="button"
							class="px-3 py-2 {textAlign === opt.v
								? 'bg-sky-600 text-white'
								: 'text-slate-600 hover:bg-slate-50'}"
							aria-pressed={textAlign === opt.v}
							title={opt.v}
							onclick={() => (textAlign = opt.v as 'left' | 'center' | 'right')}
						>
							<AdminIcon name={opt.icon} size={16} />
						</button>
					{/each}
				</div>
			</div>
		</div>

		<Field
			label="Content"
			id="text-content"
			required
			error={contentError}
			hint="{content.length} characters"
		>
			<textarea
				id="text-content"
				class={textareaClass}
				bind:value={content}
				placeholder="Enter your text content..."
				rows="8"
			></textarea>
		</Field>

		<div>
			<h4 class="mb-2 text-sm font-semibold text-slate-700">
				Preview (approximate — shown on dark background)
			</h4>
			<div
				class="min-h-[60px] rounded-md p-5 whitespace-pre-wrap {style === 'note'
					? 'border border-amber-300 bg-gradient-to-br from-amber-50 to-amber-100'
					: 'bg-[#0a0a1a]'}"
				style="font-size: {fontSize}; color: {fontColor}; line-height: {lineHeight}; text-align: {textAlign}; font-weight: {style ===
				'heading'
					? '700'
					: '400'};"
			>
				{content || 'Your text will appear here...'}
			</div>
		</div>
	</div>
	{#snippet footer()}
		<Button onclick={onClose}>Cancel</Button>
		<Button variant="primary" icon="save" onclick={handleSubmit}>Save Changes</Button>
	{/snippet}
</Modal>
