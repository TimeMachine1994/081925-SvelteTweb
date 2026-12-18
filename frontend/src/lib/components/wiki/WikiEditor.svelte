<script lang="ts">
	import { AdminIcon } from '$lib/components/admin/ui';
	import { parseMarkdown } from '$lib/utils/wiki/markdown';
	import { replaceWikiLinksClient } from '$lib/utils/wiki/wiki-links';
	import type { WikiPage } from '$lib/types/wiki';

	interface Props {
		content: string;
		pageMap?: Map<string, string>;
		onContentChange?: (content: string) => void;
	}

	let { content = $bindable(''), pageMap = new Map(), onContentChange }: Props = $props();

	let showPreview = $state(true);
	let editorTextarea: HTMLTextAreaElement | undefined = $state();

	// Parse markdown with wiki links
	const htmlContent = $derived(() => {
		let html = parseMarkdown(content);
		if (pageMap.size > 0) {
			html = replaceWikiLinksClient(html, pageMap);
		}
		return html;
	});

	function handleInput(e: Event) {
		const target = e.target as HTMLTextAreaElement;
		content = target.value;
		onContentChange?.(content);
	}

	function insertMarkdown(before: string, after: string = '') {
		if (!editorTextarea) return;

		const start = editorTextarea.selectionStart;
		const end = editorTextarea.selectionEnd;
		const selectedText = content.substring(start, end);
		const newText = before + selectedText + after;

		content = content.substring(0, start) + newText + content.substring(end);
		onContentChange?.(content);

		// Restore selection
		setTimeout(() => {
			if (editorTextarea) {
				editorTextarea.focus();
				const newPos = start + before.length + selectedText.length;
				editorTextarea.setSelectionRange(newPos, newPos);
			}
		}, 0);
	}

	function insertHeading(level: number) {
		insertMarkdown('#'.repeat(level) + ' ', '\n');
	}

	function insertWikiLink() {
		insertMarkdown('[[', ']]');
	}
</script>

{#snippet toolButton(title: string, onclick: () => void, label: string | null, icon: string | null)}
	<button
		type="button"
		class="inline-flex h-8 min-w-8 items-center justify-center rounded px-2 text-sm font-semibold text-slate-600 hover:bg-white hover:text-slate-900"
		{onclick}
		{title}
		aria-label={title}
	>
		{#if icon}<AdminIcon name={icon} size={16} />{:else}{label}{/if}
	</button>
{/snippet}

<div class="overflow-hidden rounded-md border border-slate-300">
	<!-- Toolbar -->
	<div class="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-2 py-1.5">
		<div class="flex items-center gap-0.5">
			{@render toolButton('Heading 1', () => insertHeading(1), 'H1', null)}
			{@render toolButton('Heading 2', () => insertHeading(2), 'H2', null)}
			{@render toolButton('Heading 3', () => insertHeading(3), 'H3', null)}
		</div>
		<span class="mx-1 h-5 w-px bg-slate-200"></span>
		<div class="flex items-center gap-0.5">
			{@render toolButton('Bold', () => insertMarkdown('**', '**'), 'B', null)}
			{@render toolButton('Italic', () => insertMarkdown('*', '*'), 'I', null)}
			{@render toolButton('Code', () => insertMarkdown('`', '`'), null, 'code')}
		</div>
		<span class="mx-1 h-5 w-px bg-slate-200"></span>
		<div class="flex items-center gap-0.5">
			{@render toolButton('Wiki Link', insertWikiLink, null, 'link')}
			{@render toolButton('Link', () => insertMarkdown('[', '](url)'), null, 'external')}
		</div>

		<div class="flex-1"></div>

		<button
			type="button"
			class="inline-flex h-8 items-center gap-1.5 rounded px-2 text-sm font-medium {showPreview
				? 'bg-sky-100 text-sky-800'
				: 'text-slate-600 hover:bg-white'}"
			aria-pressed={showPreview}
			onclick={() => (showPreview = !showPreview)}
			title="Toggle Preview"
		>
			<AdminIcon name="view" size={16} /> Preview
		</button>
	</div>

	<!-- Editor and Preview -->
	<div class="grid grid-cols-1 {showPreview ? 'lg:grid-cols-2' : ''}">
		<textarea
			bind:this={editorTextarea}
			class="min-h-[480px] w-full resize-y border-0 p-4 font-mono text-sm leading-relaxed text-slate-900 focus:ring-0 focus:outline-none"
			aria-label="Page content"
			bind:value={content}
			oninput={handleInput}
			placeholder="Start writing... Use [[Page Title]] for wiki links"
			spellcheck="true"
		></textarea>

		{#if showPreview}
			<div
				class="max-h-[640px] overflow-y-auto border-t border-slate-200 bg-slate-50 p-4 lg:border-t-0 lg:border-l"
			>
				<div
					class="prose prose-sm max-w-none prose-slate prose-a:text-sky-700 prose-code:before:content-none prose-code:after:content-none [&_a.wiki-link-broken]:text-red-600"
				>
					{@html htmlContent()}
				</div>
			</div>
		{/if}
	</div>
</div>
