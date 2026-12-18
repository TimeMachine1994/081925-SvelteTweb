<!--
ConfirmDialog — accessible modal confirmation.
Controlled via `open` bindable prop. Emits onConfirm / onCancel.
-->
<script lang="ts">
	import Button from './Button.svelte';
	import Modal from './Modal.svelte';

	let {
		open = $bindable(false),
		title,
		message,
		confirmLabel = 'Confirm',
		cancelLabel = 'Cancel',
		variant = 'danger',
		loading = false,
		onConfirm,
		onCancel = undefined
	}: {
		open?: boolean;
		title: string;
		message: string;
		confirmLabel?: string;
		cancelLabel?: string;
		variant?: 'danger' | 'primary';
		loading?: boolean;
		onConfirm: () => void;
		onCancel?: () => void;
	} = $props();

	function cancel() {
		onCancel?.();
		open = false;
	}
</script>

<Modal bind:open {title} size="sm" dismissible={!loading} onClose={() => onCancel?.()}>
	<p class="text-sm text-slate-600">{message}</p>
	{#snippet footer()}
		<Button variant="secondary" onclick={cancel} disabled={loading}>{cancelLabel}</Button>
		<Button {variant} onclick={onConfirm} {loading}>{confirmLabel}</Button>
	{/snippet}
</Modal>
