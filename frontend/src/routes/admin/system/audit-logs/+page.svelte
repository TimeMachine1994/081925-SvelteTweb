<!--
AUDIT LOGS ADMIN PAGE

View all administrative actions and system events
-->
<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import DataGrid from '$lib/components/admin/DataGrid.svelte';
	import FilterBuilder from '$lib/components/admin/FilterBuilder.svelte';
	import { Alert, Badge, Card, Modal } from '$lib/components/admin/ui';
	import { applyFilters, type FilterRule } from '$lib/utils/filter-utils';
	import { downloadCsv, todayStamp, toCsv } from '$lib/admin/csv';

	let { data } = $props();

	// State
	let selectedLog = $state<any | null>(null);
	let showFilters = $state(false);
	let activeFilters = $state<FilterRule[]>([]);

	// Derived filtered data
	let filteredLogs = $derived.by(() => {
		return applyFilters(data.logs, activeFilters);
	});

	// Convert snake_case to Title Case
	function formatAction(val: string) {
		return (val || '')
			.split('_')
			.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
			.join(' ');
	}

	// Column configuration
	const columns = [
		{
			id: 'timestamp',
			label: 'Time',
			field: 'timestamp',
			width: 180,
			sortable: true,
			formatter: (val: string) => {
				if (!val) return '-';
				const date = new Date(val);
				return date.toLocaleString();
			}
		},
		{
			id: 'action',
			label: 'Action',
			field: 'action',
			width: 200,
			sortable: true,
			formatter: (val: string) => formatAction(val)
		},
		{
			id: 'adminEmail',
			label: 'Admin',
			field: 'adminEmail',
			width: 200,
			sortable: true
		},
		{
			id: 'resourceType',
			label: 'Resource',
			field: 'resourceType',
			width: 120,
			formatter: (val: string) => {
				const resourceMap: Record<string, string> = {
					memorial: 'Memorial',
					stream: 'Stream',
					user: 'User',
					funeral_director: 'Director',
					system: 'System'
				};
				return resourceMap[val] || val;
			}
		},
		{
			id: 'resourceId',
			label: 'Resource ID',
			field: 'resourceId',
			width: 150
		},
		{
			id: 'status',
			label: 'Status',
			field: 'status',
			width: 100,
			formatter: (val: string) => {
				const statusMap: Record<string, string> = {
					success: 'Success',
					failed: 'Failed',
					pending: 'Pending'
				};
				return statusMap[val] || val;
			}
		},
		{
			id: 'details',
			label: 'Details',
			field: 'details',
			width: 300,
			formatter: (val: any) => {
				if (!val) return '-';
				if (typeof val === 'string') return val;
				return JSON.stringify(val).substring(0, 100) + '...';
			}
		}
	];

	function exportLogs() {
		const exportColumns = columns.map((c) =>
			c.id === 'details' ? { ...c, formatter: (val: any) => (val ? JSON.stringify(val) : '') } : c
		);
		downloadCsv(`audit-logs-${todayStamp()}.csv`, toCsv(filteredLogs, exportColumns));
	}

	function handleRowClick(log: any) {
		selectedLog = log;
	}

	const statusVariant = (s: string) =>
		s === 'success' ? 'success' : s === 'failed' ? 'danger' : 'neutral';
</script>

<AdminPage
	title="Audit Logs"
	subtitle="View all administrative actions and system events"
	actions={[
		{
			label: showFilters ? 'Hide filters' : 'Filters',
			icon: 'filter',
			onclick: () => (showFilters = !showFilters)
		},
		{
			label: 'Export Logs',
			icon: 'download',
			onclick: exportLogs,
			disabled: filteredLogs.length === 0
		}
	]}
>
	{#if showFilters}
		<Card class="mb-6">
			<FilterBuilder
				fields={[
					{ id: 'action', label: 'Action', type: 'string' },
					{ id: 'adminEmail', label: 'Admin Email', type: 'string' },
					{
						id: 'resourceType',
						label: 'Resource Type',
						type: 'enum',
						options: [
							{ value: 'memorial', label: 'Memorial' },
							{ value: 'stream', label: 'Stream' },
							{ value: 'user', label: 'User' },
							{ value: 'funeral_director', label: 'Funeral Director' },
							{ value: 'system', label: 'System' }
						]
					},
					{
						id: 'status',
						label: 'Status',
						type: 'enum',
						options: [
							{ value: 'success', label: 'Success' },
							{ value: 'failed', label: 'Failed' },
							{ value: 'pending', label: 'Pending' }
						]
					},
					{ id: 'timestamp', label: 'Date', type: 'date' }
				]}
				onFilterChange={(filters) => {
					activeFilters = filters;
				}}
			/>
		</Card>
	{/if}

	<Alert variant="info" class="mb-6">
		Audit logs are retained for 90 days. Logs older than 90 days are automatically archived. All
		actions are recorded with full details for compliance and security purposes.
	</Alert>

	<DataGrid
		{columns}
		data={filteredLogs}
		selectable={false}
		resourceType="audit_log"
		onRowClick={handleRowClick}
	/>
</AdminPage>

<Modal open={!!selectedLog} title="Audit log entry" size="lg" onClose={() => (selectedLog = null)}>
	{#if selectedLog}
		<dl class="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
			<div>
				<dt class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Time</dt>
				<dd class="text-slate-800">
					{selectedLog.timestamp ? new Date(selectedLog.timestamp).toLocaleString() : '-'}
				</dd>
			</div>
			<div>
				<dt class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Action</dt>
				<dd class="text-slate-800">{formatAction(selectedLog.action)}</dd>
			</div>
			<div>
				<dt class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Admin</dt>
				<dd class="break-all text-slate-800">
					{selectedLog.adminEmail || selectedLog.adminId || '-'}
				</dd>
			</div>
			<div>
				<dt class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Status</dt>
				<dd>
					<Badge variant={statusVariant(selectedLog.status)}>{selectedLog.status || '-'}</Badge>
				</dd>
			</div>
			<div>
				<dt class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Resource</dt>
				<dd class="text-slate-800">{selectedLog.resourceType || '-'}</dd>
			</div>
			<div>
				<dt class="text-xs font-semibold tracking-wide text-slate-500 uppercase">Resource ID</dt>
				<dd class="font-mono text-xs break-all text-slate-800">{selectedLog.resourceId || '-'}</dd>
			</div>
		</dl>
		<h4 class="mt-5 mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
			Full entry
		</h4>
		<pre
			class="max-h-80 overflow-auto rounded-md bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{JSON.stringify(
				selectedLog,
				null,
				2
			)}</pre>
	{/if}
</Modal>
