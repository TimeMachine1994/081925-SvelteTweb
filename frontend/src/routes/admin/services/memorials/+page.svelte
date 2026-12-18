<!--
MEMORIALS ADMIN PAGE

High-density data grid for memorial management
Implements ADMIN_REFACTOR_2_DATA_OPERATIONS.md features
-->
<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import DataGrid from '$lib/components/admin/DataGrid.svelte';
	import FilterBuilder from '$lib/components/admin/FilterBuilder.svelte';
	import { ConfirmDialog, Button, inputClass } from '$lib/components/admin/ui';
	import { adminToast } from '$lib/stores/adminToast';
	import { getAdminContext } from '$lib/admin/context';
	import { goto, invalidateAll } from '$app/navigation';
	import { applyFilters, type FilterRule } from '$lib/utils/filter-utils';
	import { memorialRowHref, memorialAdminHref } from '$lib/admin/contact';

	let { data } = $props();
	const { can } = getAdminContext();

	// State
	let selectedMemorials = $state<Set<string>>(new Set());
	let showFilters = $state(false);
	let search = $state<string>(data.searchQuery || '');
	let activeFilters = $state<FilterRule[]>([]);

	// Pending action awaiting confirmation (single-row toggle or bulk action).
	type PendingAction = {
		action: string;
		ids: string[];
		title: string;
		message: string;
		confirmLabel: string;
		variant: 'primary' | 'danger';
	};
	let pending = $state<PendingAction | null>(null);
	let running = $state(false);

	// Derived filtered data
	let filteredMemorials = $derived.by(() => {
		return applyFilters(data.memorials, activeFilters);
	});

	const plural = (n: number) => `${n} ${n === 1 ? 'memorial' : 'memorials'}`;

	function describe(action: string, ids: string[], name?: string): PendingAction {
		const target = name ? `"${name}"` : plural(ids.length);
		switch (action) {
			case 'markPaid':
				return {
					action,
					ids,
					title: 'Mark as paid?',
					message: `Mark ${target} as paid? This records a manual payment and automatically creates the main livestream if one doesn't exist.`,
					confirmLabel: 'Mark paid',
					variant: 'primary'
				};
			case 'markUnpaid':
				return {
					action,
					ids,
					title: 'Mark as unpaid?',
					message: `Mark ${target} as unpaid? This clears the manual payment record.`,
					confirmLabel: 'Mark unpaid',
					variant: 'danger'
				};
			case 'makePublic':
				return {
					action,
					ids,
					title: 'Make public?',
					message: `Make ${target} public? The memorial page will be visible to anyone with the link.`,
					confirmLabel: 'Make public',
					variant: 'primary'
				};
			case 'makePrivate':
				return {
					action,
					ids,
					title: 'Make private?',
					message: `Make ${target} private? Visitors will no longer be able to view the memorial page.`,
					confirmLabel: 'Make private',
					variant: 'danger'
				};
			default:
				return {
					action,
					ids,
					title: 'Delete memorials?',
					message: `This will mark ${target} as deleted and hide ${ids.length === 1 && !name ? 'it' : 'them'} from the admin list.`,
					confirmLabel: 'Delete',
					variant: 'danger'
				};
		}
	}

	function togglePayment(row: any) {
		pending = describe(row.isPaid ? 'markUnpaid' : 'markPaid', [row.id], row.lovedOneName);
	}

	function toggleVisibility(row: any) {
		pending = describe(row.isPublic ? 'makePrivate' : 'makePublic', [row.id], row.lovedOneName);
	}

	// Column configuration
	const columns = [
		{
			id: 'lovedOneName',
			label: 'Name',
			field: 'lovedOneName',
			width: 200,
			sortable: true,
			pinnable: true,
			formatter: (val: string, row: any) => row.customTitle || val
		},
		{
			id: 'contactName',
			label: 'Contact',
			field: 'contactName',
			width: 160,
			sortable: true,
			formatter: (val: string) => val || '—'
		},
		{
			id: 'ownerEmail',
			label: 'Owner',
			field: 'creatorEmail',
			width: 200,
			sortable: true,
			formatter: (val: string) => val || 'Unknown'
		},
		{
			id: 'phone',
			label: 'Phone',
			field: 'phoneDisplay',
			width: 220
		},
		{
			id: 'isPaid',
			label: 'Payment',
			field: 'isPaid',
			width: 120,
			formatter: (val: boolean) => (val ? 'Paid' : 'Unpaid'),
			onClick: togglePayment,
			sortable: true
		},
		{
			id: 'isPublic',
			label: 'Visibility',
			field: 'isPublic',
			width: 100,
			formatter: (val: boolean) => (val ? 'Public' : 'Private'),
			onClick: toggleVisibility
		},
		{
			id: 'createdAt',
			label: 'Created',
			field: 'createdAt',
			width: 150,
			sortable: true,
			formatter: (val: string) => {
				if (!val) return '-';
				const date = new Date(val);
				return date.toLocaleDateString();
			}
		},
		{
			id: 'location',
			label: 'Location',
			field: 'location',
			width: 180
		},
		{
			id: 'serviceDate',
			label: 'Service Date',
			field: 'scheduledStartTime',
			width: 120,
			formatter: (val: string) => {
				if (!val) return '-';
				const date = new Date(val);
				const datePart = date.toLocaleDateString();
				const timePart = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
				return `${datePart} ${timePart}`;
			}
		},
		{
			id: 'manage',
			label: 'Manage',
			field: 'id',
			width: 160,
			exportable: false,
			formatter: () => 'Manage memorial →',
			onClick: (row: any) => goto(memorialAdminHref(row.id))
		}
	];

	// Every memorial action (row toggles and bulk) is confirmed first.
	function handleBulkAction(action: string, ids: string[]) {
		if (ids.length === 0) return;
		pending = describe(action, ids);
	}

	async function runPending() {
		if (!pending) return;
		const { action, ids } = pending;
		running = true;
		try {
			const response = await fetch('/api/admin/bulk-actions', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action, ids, resourceType: 'memorial' })
			});
			const result = await response.json().catch(() => ({}));

			if (!response.ok) {
				adminToast.error(result.error || 'Action failed. Please try again.');
				return;
			}

			const successCount = result.success?.length || 0;
			const failed: Array<{ error: string }> = result.failed || [];
			if (failed.length > 0) {
				adminToast.error(
					successCount > 0
						? `${successCount} succeeded, ${failed.length} failed: ${failed[0].error}`
						: `Action failed: ${failed[0].error}`
				);
			} else {
				adminToast.success(`${plural(successCount)} updated`);
			}
			await invalidateAll();
		} catch (err) {
			console.error('Bulk action failed:', err);
			adminToast.error('Network error. Please try again.');
		} finally {
			running = false;
			pending = null;
		}
	}

	function handleRowClick(memorial: any) {
		goto(memorialRowHref(memorial, data.canViewUsers));
	}
</script>

<AdminPage
	title="Memorials"
	subtitle="Manage all memorial pages and services"
	actions={[
		{
			label: showFilters ? 'Hide filters' : 'Filters',
			icon: 'filter',
			onclick: () => (showFilters = !showFilters)
		},
		...(can('memorial', 'create')
			? [
					{
						label: 'Create Memorial',
						icon: 'add' as const,
						variant: 'primary' as const,
						href: '/admin/services/memorials/create'
					}
				]
			: [])
	]}
>
	<!-- Search Bar -->
	<form class="mb-4 flex items-center gap-2" method="GET">
		<input
			type="search"
			name="q"
			placeholder="Search by name, slug, owner, phone, location..."
			aria-label="Search memorials"
			bind:value={search}
			class={inputClass}
		/>
		<Button type="submit" icon="search">Search</Button>
	</form>

	{#if showFilters}
		<div class="mb-6 rounded-lg border border-slate-200 bg-white p-6">
			<FilterBuilder
				fields={[
					{ id: 'lovedOneName', label: 'Name', type: 'string' },
					{ id: 'contactName', label: 'Contact', type: 'string' },
					{ id: 'creatorEmail', label: 'Owner Email', type: 'string' },
					{ id: 'isPaid', label: 'Payment Status', type: 'boolean' },
					{ id: 'isPublic', label: 'Visibility', type: 'boolean' },
					{ id: 'createdAt', label: 'Created Date', type: 'date' }
				]}
				onFilterChange={(filters) => {
					activeFilters = filters;
				}}
			/>
		</div>
	{/if}

	<DataGrid
		{columns}
		data={filteredMemorials}
		selectable={can('memorial', 'update')}
		bind:selected={selectedMemorials}
		onRowClick={handleRowClick}
		onBulkAction={handleBulkAction}
		resourceType="memorial"
		exportFilename="memorials"
	/>
</AdminPage>

<ConfirmDialog
	open={!!pending}
	title={pending?.title ?? ''}
	message={pending?.message ?? ''}
	confirmLabel={pending?.confirmLabel}
	variant={pending?.variant ?? 'primary'}
	loading={running}
	onConfirm={runPending}
	onCancel={() => (pending = null)}
/>
