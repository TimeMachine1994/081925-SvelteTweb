<!--
BULK ACTION BAR

Toolbar for performing actions on multiple selected items. Only lists
actions that are actually implemented (bulk-actions API / page handlers,
plus "Export CSV", which DataGrid handles client-side).
Based on ADMIN_REFACTOR_2_DATA_OPERATIONS.md
-->
<script lang="ts">
	import Button from './ui/Button.svelte';
	import type { IconKey } from '$lib/admin/icons';

	let {
		selectedCount,
		resourceType,
		onAction,
		onClear
	}: {
		selectedCount: number;
		resourceType: string;
		onAction: (action: string) => void;
		onClear: () => void;
	} = $props();

	type BulkAction = {
		id: string;
		label: string;
		icon: IconKey;
		variant: 'primary' | 'secondary' | 'danger';
	};

	const exportAction: BulkAction = {
		id: 'export',
		label: 'Export CSV',
		icon: 'download',
		variant: 'secondary'
	};

	// Define actions based on resource type
	const actions = $derived.by((): BulkAction[] => {
		switch (resourceType) {
			case 'memorial':
				return [
					{ id: 'markPaid', label: 'Mark Paid', icon: 'payment', variant: 'primary' },
					{ id: 'markUnpaid', label: 'Mark Unpaid', icon: 'payment', variant: 'secondary' },
					{ id: 'makePublic', label: 'Make Public', icon: 'public', variant: 'secondary' },
					{ id: 'makePrivate', label: 'Make Private', icon: 'private', variant: 'secondary' },
					exportAction,
					{ id: 'delete', label: 'Delete', icon: 'delete', variant: 'danger' }
				];

			case 'blog_post':
				return [
					{ id: 'publish', label: 'Publish', icon: 'complete', variant: 'primary' },
					{ id: 'draft', label: 'Move to Draft', icon: 'edit', variant: 'secondary' },
					exportAction,
					{ id: 'delete', label: 'Delete', icon: 'delete', variant: 'danger' }
				];

			default:
				return [exportAction];
		}
	});
</script>

<div
	class="flex flex-wrap items-center justify-between gap-3 border-b border-sky-200 bg-sky-50 px-4 py-3"
	role="toolbar"
	aria-label="Bulk actions"
>
	<div class="flex items-center gap-3 text-sm">
		<span class="font-semibold text-sky-900">{selectedCount} selected</span>
		<Button size="sm" variant="ghost" onclick={onClear}>Clear</Button>
	</div>

	<div class="flex flex-wrap gap-2">
		{#each actions as action (action.id)}
			<Button
				size="sm"
				variant={action.variant}
				icon={action.icon}
				onclick={() => onAction(action.id)}
			>
				{action.label}
			</Button>
		{/each}
	</div>
</div>
