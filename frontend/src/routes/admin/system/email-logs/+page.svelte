<!--
EMAIL AUDIT LOGS ADMIN PAGE

View, filter, and manage all email audit logs.
-->
<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import { Button, Card, StatCard } from '$lib/components/admin/ui';
	import DataGrid from '$lib/components/admin/DataGrid.svelte';
	import FilterBuilder from '$lib/components/admin/FilterBuilder.svelte';
	import EmailLogDetail from '$lib/components/admin/EmailLogDetail.svelte';
	import { applyFilters, type FilterRule } from '$lib/utils/filter-utils';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';

	let { data } = $props();

	// State
	let showFilters = $state(false);
	let activeFilters = $state<FilterRule[]>([]);
	let selectedLog = $state<any>(null);
	let loadingDetail = $state(false);
	let detailError = $state('');

	// Derived filtered data (client-side filtering on top of server-side)
	let filteredLogs = $derived.by(() => {
		return applyFilters(data.logs, activeFilters);
	});

	// Email type display map
	const typeLabels: Record<string, string> = {
		enhanced_registration: 'Registration',
		basic_registration: 'Registration (Basic)',
		funeral_director_registration: 'Director Registration',
		invitation: 'Invitation',
		email_change_confirmation: 'Email Change',
		payment_confirmation: 'Payment Confirmed',
		payment_action_required: 'Payment Action',
		payment_failure: 'Payment Failed',
		password_reset: 'Password Reset',
		owner_welcome: 'Owner Welcome',
		funeral_director_welcome: 'Director Welcome',
		contact_form_support: 'Contact (Support)',
		contact_form_confirmation: 'Contact (Confirm)',
		invoice: 'Invoice',
		invoice_receipt: 'Invoice Receipt'
	};

	const statusLabels: Record<string, string> = {
		sent: 'Sent',
		failed: 'Failed',
		mocked: 'Mocked'
	};

	// Column configuration
	const columns = [
		{
			id: 'type',
			label: 'Type',
			field: 'type',
			width: 200,
			sortable: true,
			formatter: (val: string) => typeLabels[val] || val
		},
		{
			id: 'to',
			label: 'Recipient',
			field: 'to',
			width: 220,
			sortable: true
		},
		{
			id: 'templateName',
			label: 'Template',
			field: 'templateName',
			width: 200,
			formatter: (val: string) => val || '-'
		},
		{
			id: 'sentAt',
			label: 'Sent At',
			field: 'sentAt',
			width: 180,
			sortable: true,
			formatter: (val: string) => {
				if (!val) return '-';
				const date = new Date(val);
				const now = new Date();
				const diffMs = now.getTime() - date.getTime();
				const diffMin = Math.floor(diffMs / 60000);
				if (diffMin < 1) return 'Just now';
				if (diffMin < 60) return `${diffMin}m ago`;
				const diffHr = Math.floor(diffMin / 60);
				if (diffHr < 24) return `${diffHr}h ago`;
				return date.toLocaleDateString('en-US', {
					month: 'short',
					day: 'numeric',
					hour: '2-digit',
					minute: '2-digit'
				});
			}
		},
		{
			id: 'status',
			label: 'Status',
			field: 'status',
			width: 120,
			sortable: true,
			formatter: (val: string) => statusLabels[val] || val
		},
		{
			id: 'error',
			label: 'Error',
			field: 'error',
			width: 200,
			formatter: (val: string) => {
				if (!val) return '';
				return val.length > 60 ? val.substring(0, 60) + '...' : val;
			}
		}
	];

	// Handlers
	async function handleRowClick(log: any) {
		loadingDetail = true;
		detailError = '';
		try {
			const res = await fetch(`/api/admin/email-logs/${log.id}`);
			if (!res.ok) throw new Error('Failed to load email details');
			const result = await res.json();
			selectedLog = result.log;
		} catch (err: any) {
			detailError = err.message || 'Failed to load details';
		} finally {
			loadingDetail = false;
		}
	}

	function closeDetail() {
		selectedLog = null;
		detailError = '';
	}

	function handlePageChange(newPage: number) {
		const params = new URLSearchParams($page.url.searchParams);
		params.set('page', String(newPage));
		goto(`?${params.toString()}`);
	}
</script>

<AdminPage
	title="Email Logs"
	subtitle="View all emails sent from the system"
	actions={[
		{
			label: showFilters ? 'Hide filters' : 'Filters',
			icon: 'filter',
			onclick: () => (showFilters = !showFilters)
		}
	]}
>
	<!-- Stats Bar -->
	<div class="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
		<StatCard
			label="Total"
			value={data.stats.total.toLocaleString()}
			icon="email-logs"
			variant="info"
		/>
		<StatCard
			label="Sent"
			value={data.stats.sent.toLocaleString()}
			icon="complete"
			variant="success"
		/>
		<StatCard
			label="Failed"
			value={data.stats.failed.toLocaleString()}
			icon="incomplete"
			variant="danger"
		/>
		<StatCard
			label="Mocked"
			value={data.stats.mocked.toLocaleString()}
			icon="info"
			variant="warning"
		/>
	</div>

	<!-- Filters -->
	{#if showFilters}
		<Card class="mb-6">
			<FilterBuilder
				fields={[
					{
						id: 'type',
						label: 'Email Type',
						type: 'enum',
						options: [
							{ value: 'enhanced_registration', label: 'Enhanced Registration' },
							{ value: 'basic_registration', label: 'Basic Registration' },
							{ value: 'funeral_director_registration', label: 'Director Registration' },
							{ value: 'invitation', label: 'Invitation' },
							{ value: 'email_change_confirmation', label: 'Email Change' },
							{ value: 'payment_confirmation', label: 'Payment Confirmed' },
							{ value: 'payment_action_required', label: 'Payment Action Required' },
							{ value: 'payment_failure', label: 'Payment Failure' },
							{ value: 'password_reset', label: 'Password Reset' },
							{ value: 'owner_welcome', label: 'Owner Welcome' },
							{ value: 'funeral_director_welcome', label: 'Director Welcome' },
							{ value: 'contact_form_support', label: 'Contact Form (Support)' },
							{ value: 'contact_form_confirmation', label: 'Contact Form (Confirm)' },
							{ value: 'invoice', label: 'Invoice' },
							{ value: 'invoice_receipt', label: 'Invoice Receipt' }
						]
					},
					{
						id: 'status',
						label: 'Status',
						type: 'enum',
						options: [
							{ value: 'sent', label: 'Sent' },
							{ value: 'failed', label: 'Failed' },
							{ value: 'mocked', label: 'Mocked' }
						]
					},
					{ id: 'to', label: 'Recipient Email', type: 'string' },
					{ id: 'sentAt', label: 'Date', type: 'date' }
				]}
				onFilterChange={(filters) => {
					activeFilters = filters;
				}}
			/>
		</Card>
	{/if}

	<!-- Data Grid -->
	<DataGrid
		{columns}
		data={filteredLogs}
		selectable={false}
		resourceType="email_log"
		onRowClick={handleRowClick}
	/>

	<!-- Pagination -->
	{#if data.pagination.total > data.pagination.limit}
		<div class="mt-4 flex items-center justify-center gap-4 text-sm text-slate-600">
			<Button
				size="sm"
				icon="back"
				disabled={data.pagination.page <= 1}
				onclick={() => handlePageChange(data.pagination.page - 1)}
			>
				Prev
			</Button>
			<span>
				Page {data.pagination.page} of {Math.ceil(data.pagination.total / data.pagination.limit)}
			</span>
			<Button
				size="sm"
				disabled={!data.pagination.hasMore}
				onclick={() => handlePageChange(data.pagination.page + 1)}
			>
				Next
			</Button>
		</div>
	{/if}
</AdminPage>

<!-- Detail Modal -->
{#if selectedLog || loadingDetail || detailError}
	<EmailLogDetail
		log={selectedLog}
		loading={loadingDetail}
		error={detailError}
		onClose={closeDetail}
	/>
{/if}
