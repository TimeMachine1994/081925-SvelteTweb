<!-- Field — label + control + hint/error, for consistent admin forms. -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		label,
		id = undefined,
		hint = undefined,
		error = undefined,
		required = false,
		class: className = '',
		children
	}: {
		label: string;
		id?: string;
		hint?: string;
		error?: string | null;
		required?: boolean;
		class?: string;
		children?: Snippet;
	} = $props();
</script>

<div class="flex flex-col gap-1.5 {className}">
	<label for={id} class="text-sm font-semibold text-slate-700">
		{label}{#if required}<span class="text-red-600"> *</span>{/if}
	</label>
	{@render children?.()}
	{#if error}
		<p class="text-xs font-medium text-red-600">{error}</p>
	{:else if hint}
		<p class="text-xs text-slate-500">{hint}</p>
	{/if}
</div>
