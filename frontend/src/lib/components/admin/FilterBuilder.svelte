<!--
FILTER BUILDER

Boolean logic filter UI for advanced data filtering
Based on ADMIN_REFACTOR_2_DATA_OPERATIONS.md
-->
<script lang="ts">
	import { AdminIcon, Button, inputClass, selectClass } from './ui';
	interface Field {
		id: string;
		label: string;
		type: 'string' | 'number' | 'boolean' | 'date' | 'enum';
		options?: Array<{ value: any; label: string }>;
	}

	interface FilterRule {
		field: string;
		operator: string;
		value: any;
		type: string;
	}

	let {
		fields,
		onFilterChange
	}: {
		fields: Field[];
		onFilterChange: (filters: any) => void;
	} = $props();

	// State
	let rules = $state<FilterRule[]>([]);

	// Operators by field type
	const operators = {
		string: [
			{ value: 'eq', label: 'equals' },
			{ value: 'ne', label: 'not equals' },
			{ value: 'contains', label: 'contains' },
			{ value: 'startsWith', label: 'starts with' },
			{ value: 'isNull', label: 'is empty' },
			{ value: 'isNotNull', label: 'is not empty' }
		],
		number: [
			{ value: 'eq', label: 'equals' },
			{ value: 'ne', label: 'not equals' },
			{ value: 'gt', label: 'greater than' },
			{ value: 'gte', label: 'greater or equal' },
			{ value: 'lt', label: 'less than' },
			{ value: 'lte', label: 'less or equal' }
		],
		date: [
			{ value: 'eq', label: 'equals' },
			{ value: 'ne', label: 'not equals' },
			{ value: 'gt', label: 'after' },
			{ value: 'lt', label: 'before' }
		],
		boolean: [{ value: 'eq', label: 'is' }],
		enum: [
			{ value: 'eq', label: 'equals' },
			{ value: 'ne', label: 'not equals' }
		]
	};

	function addRule() {
		const firstField = fields[0];
		rules.push({
			field: firstField.id,
			operator: 'eq',
			value: '',
			type: firstField.type
		});
		rules = rules; // Trigger reactivity
	}

	function removeRule(index: number) {
		rules.splice(index, 1);
		rules = rules;
		emitFilters();
	}

	function updateRule(index: number, changes: Partial<FilterRule>) {
		rules[index] = { ...rules[index], ...changes };

		// If field changed, update type and reset operator
		if (changes.field) {
			const field = fields.find((f) => f.id === changes.field);
			if (field) {
				rules[index].type = field.type;
				rules[index].operator = 'eq';
				rules[index].value = '';
			}
		}

		rules = rules;
		emitFilters();
	}

	function emitFilters() {
		const validRules = rules.filter((rule) => {
			// Check if rule is complete
			const needsValue = !['isNull', 'isNotNull'].includes(rule.operator);
			return rule.field && rule.operator && (!needsValue || rule.value !== '');
		});

		onFilterChange(validRules);
	}

	function clearAll() {
		rules = [];
		emitFilters();
	}
</script>

<div>
	<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
		<h3 class="text-sm font-semibold text-slate-900">Advanced Filters</h3>
		<div class="flex gap-2">
			{#if rules.length > 0}
				<Button size="sm" variant="ghost" onclick={clearAll}>Clear All</Button>
			{/if}
			<Button size="sm" icon="add" onclick={addRule}>Add Filter</Button>
		</div>
	</div>

	{#if rules.length > 0}
		<div class="flex flex-col gap-2">
			{#each rules as rule, index (index)}
				{@const field = fields.find((f) => f.id === rule.field)}
				{@const fieldOperators = operators[rule.type] || operators.string}

				<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
					<!-- Field selector -->
					<select
						class="{selectClass} sm:w-48"
						value={rule.field}
						onchange={(e) => updateRule(index, { field: (e.target as HTMLSelectElement).value })}
					>
						{#each fields as f (f.id)}
							<option value={f.id}>{f.label}</option>
						{/each}
					</select>

					<!-- Operator selector -->
					<select
						class="{selectClass} sm:w-44"
						value={rule.operator}
						onchange={(e) => updateRule(index, { operator: (e.target as HTMLSelectElement).value })}
					>
						{#each fieldOperators as op (op.value)}
							<option value={op.value}>{op.label}</option>
						{/each}
					</select>

					<!-- Value input (if needed) -->
					{#if !['isNull', 'isNotNull'].includes(rule.operator)}
						{#if rule.type === 'boolean'}
							<select
								class="{selectClass} sm:flex-1"
								value={rule.value}
								onchange={(e) =>
									updateRule(index, {
										value: (e.target as HTMLSelectElement).value === 'true'
									})}
							>
								<option value="true">True</option>
								<option value="false">False</option>
							</select>
						{:else if rule.type === 'date'}
							<input
								type="date"
								class="{inputClass} sm:flex-1"
								value={rule.value}
								oninput={(e) => updateRule(index, { value: (e.target as HTMLInputElement).value })}
							/>
						{:else if rule.type === 'enum' && field?.options}
							<select
								class="{selectClass} sm:flex-1"
								value={rule.value}
								onchange={(e) =>
									updateRule(index, { value: (e.target as HTMLSelectElement).value })}
							>
								<option value="">Select...</option>
								{#each field.options as option (option.value)}
									<option value={option.value}>{option.label}</option>
								{/each}
							</select>
						{:else}
							<input
								type={rule.type === 'number' ? 'number' : 'text'}
								class="{inputClass} sm:flex-1"
								value={rule.value}
								oninput={(e) => updateRule(index, { value: (e.target as HTMLInputElement).value })}
								placeholder="Enter value..."
							/>
						{/if}
					{/if}

					<!-- Remove button -->
					<button
						type="button"
						class="self-end rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 sm:self-auto"
						aria-label="Remove filter"
						onclick={() => removeRule(index)}
					>
						<AdminIcon name="close" size={16} />
					</button>
				</div>
			{/each}
		</div>

		<p class="mt-3 text-xs text-slate-500">
			{rules.length} filter{rules.length !== 1 ? 's' : ''} active
		</p>
	{:else}
		<p class="text-sm text-slate-500">No filters applied. Click "Add Filter" to start filtering.</p>
	{/if}
</div>
