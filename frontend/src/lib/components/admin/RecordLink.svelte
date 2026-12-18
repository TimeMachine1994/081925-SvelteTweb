<script lang="ts">
	import { resolveAnyReference, referenceHref } from '$lib/admin/relationships';

	let { field, value, label }: { field: string; value: unknown; label?: string } = $props();

	const ref = $derived(resolveAnyReference(field, value));
	const display = $derived(
		label ?? (typeof value === 'string' ? value : value == null ? '' : String(value))
	);
</script>

{#if ref}
	<a
		class="font-medium text-sky-700 hover:underline"
		href={referenceHref(ref)}
		title={`Open ${ref.collection}/${ref.value}`}
	>
		{display}
	</a>
{:else}
	<span>{display}</span>
{/if}
