<!--
DATA GRID COMPONENT

High-density table with:
- Sortable columns
- Multi-select with bulk actions (bar shown only when `onBulkAction` is set)
- Built-in "Export CSV" of the selected rows

Based on ADMIN_REFACTOR_2_DATA_OPERATIONS.md
-->
<script lang="ts">
	import BulkActionBar from './BulkActionBar.svelte';
	import AdminIcon from './ui/AdminIcon.svelte';
	import { downloadCsv, todayStamp, toCsv } from '$lib/admin/csv';

	interface Column {
		id: string;
		label: string;
		field: string;
		width?: number;
		minWidth?: number;
		sortable?: boolean;
		resizable?: boolean;
		pinnable?: boolean;
		pinned?: 'left' | 'right' | false;
		formatter?: (value: any, row: any) => string;
		onClick?: (row: any) => void;
		align?: 'left' | 'center' | 'right';
		/** Set false to leave the column out of CSV exports (e.g. action links). */
		exportable?: boolean;
	}

	let {
		columns = [],
		data = [],
		selectable = false,
		selected = $bindable(new Set()),
		resourceType = 'memorial',
		exportFilename = undefined,
		onRowClick,
		onBulkAction
	}: {
		columns: Column[];
		data: any[];
		selectable?: boolean;
		selected?: Set<string>;
		resourceType?: string;
		/** Base filename (without date/extension) for "Export CSV". */
		exportFilename?: string;
		onRowClick?: (row: any) => void;
		onBulkAction?: (action: string, ids: string[]) => void;
	} = $props();

	// State
	let sortedColumn = $state<string | null>(null);
	let sortDirection = $state<'asc' | 'desc'>('asc');

	// Derived sorted data
	let sortedData = $derived.by(() => {
		if (!sortedColumn) return data;

		const col = sortedColumn;
		return [...data].sort((a, b) => {
			const aVal = a[col];
			const bVal = b[col];

			if (aVal === bVal) return 0;

			const comparison = aVal > bVal ? 1 : -1;
			return sortDirection === 'asc' ? comparison : -comparison;
		});
	});

	// Select all checkbox - check against visible sorted data
	let selectAll = $derived(
		sortedData.length > 0 && sortedData.every((row) => selected.has(row.id))
	);

	const alignClass = (align?: string) =>
		align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';

	function handleSort(column: Column) {
		if (!column.sortable) return;

		if (sortedColumn === column.field) {
			sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
		} else {
			sortedColumn = column.field;
			sortDirection = 'asc';
		}
	}

	// Selection is replaced wholesale (new Set per change) so the bindable
	// prop notifies the parent; a SvelteSet isn't needed.
	function setSelected(next: Set<string>) {
		selected = next;
	}

	function toggleSelectAll() {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const next = new Set(selected);
		if (selectAll) {
			sortedData.forEach((row) => next.delete(row.id));
		} else {
			sortedData.forEach((row) => next.add(row.id));
		}
		setSelected(next);
	}

	function toggleSelection(id: string) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const next = new Set(selected);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		setSelected(next);
	}

	function exportSelected() {
		const rows = sortedData.filter((row) => selected.has(row.id));
		const exportColumns = columns.filter((c) => c.exportable !== false);
		const csv = toCsv(rows, exportColumns);
		downloadCsv(`${exportFilename ?? resourceType}-${todayStamp()}.csv`, csv);
	}

	function handleBulkAction(action: string) {
		const ids = Array.from(selected);
		if (action === 'export') {
			exportSelected();
		} else {
			onBulkAction?.(action, ids);
		}
		setSelected(new Set());
	}
</script>

<div class="overflow-hidden rounded-lg border border-slate-200 bg-white">
	{#if selectable && onBulkAction && selected.size > 0}
		<BulkActionBar
			selectedCount={selected.size}
			{resourceType}
			onAction={handleBulkAction}
			onClear={() => setSelected(new Set())}
		/>
	{/if}

	<div class="overflow-x-auto">
		<table class="w-full border-collapse text-sm">
			<thead class="sticky top-0 z-10 border-b border-slate-200 bg-slate-50">
				<tr>
					{#if selectable}
						<th class="w-10 px-3 py-2.5 text-center">
							<input
								type="checkbox"
								class="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-200"
								checked={selectAll}
								onclick={toggleSelectAll}
								aria-label="Select all"
							/>
						</th>
					{/if}

					{#each columns as column (column.id)}
						<th
							class="px-4 py-2.5 text-xs font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase {alignClass(
								column.align
							)} {column.sortable ? 'cursor-pointer select-none hover:bg-slate-100' : ''}"
							style="width: {column.width || 150}px"
							aria-sort={sortedColumn === column.field
								? sortDirection === 'asc'
									? 'ascending'
									: 'descending'
								: undefined}
							onclick={() => handleSort(column)}
						>
							<span class="inline-flex items-center gap-1.5">
								{column.label}
								{#if column.sortable}
									<span class={sortedColumn === column.field ? 'text-sky-600' : 'text-slate-300'}>
										<AdminIcon
											name={sortedColumn === column.field && sortDirection === 'desc'
												? 'arrow-down'
												: 'arrow-up'}
											size={12}
										/>
									</span>
								{/if}
							</span>
						</th>
					{/each}
				</tr>
			</thead>

			<tbody>
				{#each sortedData as row, i (row.id ?? i)}
					<tr
						class="border-b border-slate-100 transition-colors last:border-b-0 hover:bg-slate-50 {selected.has(
							row.id
						)
							? 'bg-sky-50'
							: ''} {onRowClick ? 'cursor-pointer' : ''}"
						onclick={(e) => {
							// Don't trigger row click if clicking checkbox or if no handler
							if (!onRowClick) return;
							const target = e.target as HTMLElement;
							if (target.closest('input, button, a')) return;
							onRowClick(row);
						}}
					>
						{#if selectable}
							<td class="w-10 px-3 py-2.5 text-center">
								<input
									type="checkbox"
									class="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-200"
									checked={selected.has(row.id)}
									onclick={() => toggleSelection(row.id)}
									aria-label="Select row"
								/>
							</td>
						{/if}

						{#each columns as column (column.id)}
							<td class="px-4 py-2.5 text-slate-700 {alignClass(column.align)}">
								{#if column.onClick}
									<button
										class="rounded px-1.5 py-0.5 font-medium text-sky-700 hover:bg-sky-50 hover:underline"
										type="button"
										onclick={(event) => {
											event.stopPropagation();
											column.onClick?.(row);
										}}
									>
										{#if column.formatter}
											{column.formatter(row[column.field], row)}
										{:else}
											{row[column.field] ?? '-'}
										{/if}
									</button>
								{:else if column.formatter}
									{column.formatter(row[column.field], row)}
								{:else}
									{row[column.field] ?? '-'}
								{/if}
							</td>
						{/each}
					</tr>
				{/each}

				{#if sortedData.length === 0}
					<tr>
						<td
							colspan={columns.length + (selectable ? 1 : 0)}
							class="px-4 py-12 text-center text-sm text-slate-500"
						>
							No data found
						</td>
					</tr>
				{/if}
			</tbody>
		</table>
	</div>

	<div class="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500">
		{sortedData.length}
		{sortedData.length === 1 ? 'item' : 'items'}
	</div>
</div>
