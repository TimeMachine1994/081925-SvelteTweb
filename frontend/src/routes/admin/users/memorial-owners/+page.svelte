<!--
MEMORIAL OWNERS ADMIN PAGE

Manage users who own memorial pages
-->
<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import DataGrid from '$lib/components/admin/DataGrid.svelte';
	import FilterBuilder from '$lib/components/admin/FilterBuilder.svelte';
	import { goto } from '$app/navigation';
	import { applyFilters, type FilterRule } from '$lib/utils/filter-utils';

	let { data } = $props();

	// State
	let showFilters = $state(false);
	let activeFilters = $state<FilterRule[]>([]);

	// Derived filtered data
	let filteredUsers = $derived.by(() => {
		return applyFilters(data.users, activeFilters);
	});

	// Column configuration
	const columns = [
		{
			id: 'displayName',
			label: 'Name',
			field: 'displayName',
			width: 200,
			sortable: true
		},
		{
			id: 'email',
			label: 'Email',
			field: 'email',
			width: 250,
			sortable: true
		},
		{
			id: 'phone',
			label: 'Phone',
			field: 'phone',
			width: 150,
			formatter: (val: string | null) => val || '—'
		},
		{
			id: 'memorialCount',
			label: 'Memorials',
			field: 'memorialCount',
			width: 100,
			align: 'center' as const,
			sortable: true
		},
		{
			id: 'hasPaid',
			label: 'Has Paid',
			field: 'hasPaidForMemorial',
			width: 100,
			formatter: (val: boolean) => (val ? 'Yes' : 'No'),
			sortable: true
		},
		{
			id: 'suspended',
			label: 'Status',
			field: 'suspended',
			width: 100,
			formatter: (val: boolean) => (val ? 'Suspended' : 'Active'),
			sortable: true
		},
		{
			id: 'createdAt',
			label: 'Joined',
			field: 'createdAt',
			width: 120,
			sortable: true,
			formatter: (val: string) => {
				if (!val) return '-';
				const date = new Date(val);
				return date.toLocaleDateString();
			}
		},
		{
			id: 'lastLoginAt',
			label: 'Last Login',
			field: 'lastLoginAt',
			width: 120,
			formatter: (val: string) => {
				if (!val) return 'Never';
				const date = new Date(val);
				return date.toLocaleDateString();
			}
		}
	];

	function handleRowClick(user: any) {
		goto(`/admin/users/memorial-owners/${user.id}`);
	}
</script>

<AdminPage
	title="Memorial Owners"
	subtitle="Manage users who created memorial pages"
	actions={[
		{
			label: showFilters ? 'Hide filters' : 'Filters',
			icon: 'filter',
			onclick: () => (showFilters = !showFilters)
		}
	]}
>
	{#if showFilters}
		<div class="mb-6 rounded-lg border border-slate-200 bg-white p-6">
			<FilterBuilder
				fields={[
					{ id: 'displayName', label: 'Name', type: 'string' },
					{ id: 'email', label: 'Email', type: 'string' },
					{ id: 'hasPaidForMemorial', label: 'Has Paid', type: 'boolean' },
					{ id: 'suspended', label: 'Suspended', type: 'boolean' },
					{ id: 'createdAt', label: 'Join Date', type: 'date' }
				]}
				onFilterChange={(filters) => {
					activeFilters = filters;
				}}
			/>
		</div>
	{/if}

	<DataGrid {columns} data={filteredUsers} onRowClick={handleRowClick} resourceType="user" />
</AdminPage>
