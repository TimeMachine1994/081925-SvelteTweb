<script lang="ts">
	import {
		TIER_PRICES,
		ADDON_PRICES,
		HOURLY_OVERAGE_RATE,
		ADDITIONAL_SERVICE_FEE,
		type CustomPricing
	} from '$lib/config/pricing';
	import type { Memorial } from '$lib/types/memorial';
	import { Alert, Badge, ConfirmDialog } from './ui';

	interface Props {
		memorial: Memorial;
		onUpdate?: () => void;
	}

	let { memorial, onUpdate }: Props = $props();

	// State
	let isEditing = $state(false);
	let isSaving = $state(false);
	let error = $state<string | null>(null);
	let success = $state<string | null>(null);

	// Initialize form data from memorial's custom pricing
	let formData = $state<CustomPricing>({
		enabled: memorial.customPricing?.enabled || false,
		tiers: {
			record: memorial.customPricing?.tiers?.record ?? TIER_PRICES.record,
			live: memorial.customPricing?.tiers?.live ?? TIER_PRICES.live,
			legacy: memorial.customPricing?.tiers?.legacy ?? TIER_PRICES.legacy
		},
		addons: {
			photography: memorial.customPricing?.addons?.photography ?? ADDON_PRICES.photography,
			audioVisualSupport:
				memorial.customPricing?.addons?.audioVisualSupport ?? ADDON_PRICES.audioVisualSupport,
			liveMusician: memorial.customPricing?.addons?.liveMusician ?? ADDON_PRICES.liveMusician,
			woodenUsbDrives:
				memorial.customPricing?.addons?.woodenUsbDrives ?? ADDON_PRICES.woodenUsbDrives
		},
		rates: {
			hourlyOverage: memorial.customPricing?.rates?.hourlyOverage ?? HOURLY_OVERAGE_RATE,
			additionalServiceFee:
				memorial.customPricing?.rates?.additionalServiceFee ?? ADDITIONAL_SERVICE_FEE
		},
		notes: memorial.customPricing?.notes || ''
	});

	// Track which fields are customized
	let customizedFields = $derived({
		record: formData.enabled && formData.tiers?.record !== TIER_PRICES.record,
		live: formData.enabled && formData.tiers?.live !== TIER_PRICES.live,
		legacy: formData.enabled && formData.tiers?.legacy !== TIER_PRICES.legacy,
		photography: formData.enabled && formData.addons?.photography !== ADDON_PRICES.photography,
		audioVisualSupport:
			formData.enabled && formData.addons?.audioVisualSupport !== ADDON_PRICES.audioVisualSupport,
		liveMusician: formData.enabled && formData.addons?.liveMusician !== ADDON_PRICES.liveMusician,
		woodenUsbDrives:
			formData.enabled && formData.addons?.woodenUsbDrives !== ADDON_PRICES.woodenUsbDrives,
		hourlyOverage: formData.enabled && formData.rates?.hourlyOverage !== HOURLY_OVERAGE_RATE,
		additionalServiceFee:
			formData.enabled && formData.rates?.additionalServiceFee !== ADDITIONAL_SERVICE_FEE
	});

	function startEditing() {
		isEditing = true;
		error = null;
		success = null;
	}

	function cancelEditing() {
		isEditing = false;
		// Reset to memorial's current pricing
		formData = {
			enabled: memorial.customPricing?.enabled || false,
			tiers: {
				record: memorial.customPricing?.tiers?.record ?? TIER_PRICES.record,
				live: memorial.customPricing?.tiers?.live ?? TIER_PRICES.live,
				legacy: memorial.customPricing?.tiers?.legacy ?? TIER_PRICES.legacy
			},
			addons: {
				photography: memorial.customPricing?.addons?.photography ?? ADDON_PRICES.photography,
				audioVisualSupport:
					memorial.customPricing?.addons?.audioVisualSupport ?? ADDON_PRICES.audioVisualSupport,
				liveMusician: memorial.customPricing?.addons?.liveMusician ?? ADDON_PRICES.liveMusician,
				woodenUsbDrives:
					memorial.customPricing?.addons?.woodenUsbDrives ?? ADDON_PRICES.woodenUsbDrives
			},
			rates: {
				hourlyOverage: memorial.customPricing?.rates?.hourlyOverage ?? HOURLY_OVERAGE_RATE,
				additionalServiceFee:
					memorial.customPricing?.rates?.additionalServiceFee ?? ADDITIONAL_SERVICE_FEE
			},
			notes: memorial.customPricing?.notes || ''
		};
		error = null;
		success = null;
	}

	function resetToDefaults() {
		formData.tiers = {
			record: TIER_PRICES.record,
			live: TIER_PRICES.live,
			legacy: TIER_PRICES.legacy
		};
		formData.addons = {
			photography: ADDON_PRICES.photography,
			audioVisualSupport: ADDON_PRICES.audioVisualSupport,
			liveMusician: ADDON_PRICES.liveMusician,
			woodenUsbDrives: ADDON_PRICES.woodenUsbDrives
		};
		formData.rates = {
			hourlyOverage: HOURLY_OVERAGE_RATE,
			additionalServiceFee: ADDITIONAL_SERVICE_FEE
		};
	}

	async function savePricing() {
		isSaving = true;
		error = null;
		success = null;

		try {
			const response = await fetch(`/api/admin/memorials/${memorial.id}/pricing`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ customPricing: formData })
			});

			if (!response.ok) {
				const data = await response.json();
				throw new Error(data.message || 'Failed to save custom pricing');
			}

			success = 'Custom pricing saved successfully!';
			isEditing = false;
			onUpdate?.();

			// Clear success message after 3 seconds
			setTimeout(() => {
				success = null;
			}, 3000);
		} catch (err: any) {
			error = err.message || 'Failed to save custom pricing';
		} finally {
			isSaving = false;
		}
	}

	let confirmDelete = $state(false);

	async function deletePricing() {
		confirmDelete = false;
		isSaving = true;
		error = null;
		success = null;

		try {
			const response = await fetch(`/api/admin/memorials/${memorial.id}/pricing`, {
				method: 'DELETE'
			});

			if (!response.ok) {
				const data = await response.json();
				throw new Error(data.message || 'Failed to remove custom pricing');
			}

			success = 'Custom pricing removed, reverted to defaults!';
			formData.enabled = false;
			resetToDefaults();
			isEditing = false;
			onUpdate?.();

			// Clear success message after 3 seconds
			setTimeout(() => {
				success = null;
			}, 3000);
		} catch (err: any) {
			error = err.message || 'Failed to remove custom pricing';
		} finally {
			isSaving = false;
		}
	}
</script>

<div class="mb-6 rounded-lg border border-slate-200 bg-white p-6">
	<div class="mb-4 flex items-center justify-between">
		<div>
			<h3 class="text-lg font-semibold text-slate-900">Custom Pricing Override</h3>
			<p class="mt-1 text-sm text-slate-600">
				Set custom pricing for this memorial (overrides default pricing)
			</p>
		</div>
		<div class="flex items-center gap-2">
			{#if memorial.customPricing?.enabled}
				<Badge variant="warning" icon="star">Active</Badge>
			{/if}
		</div>
	</div>

	<!-- Success/Error Messages -->
	{#if success}
		<Alert variant="success" class="mb-4">{success}</Alert>
	{/if}

	{#if error}
		<Alert variant="danger" class="mb-4">{error}</Alert>
	{/if}

	{#if !isEditing}
		<!-- View Mode -->
		<div class="space-y-4">
			<!-- Enable/Disable Toggle -->
			<div class="flex items-center justify-between rounded-lg bg-slate-50 p-4">
				<div>
					<p class="font-medium text-slate-900">Custom Pricing Status</p>
					<p class="text-sm text-slate-600">
						{formData.enabled ? 'Custom pricing is active' : 'Using default pricing'}
					</p>
				</div>
				<div class="text-right">
					<span class="text-2xl font-bold {formData.enabled ? 'text-amber-600' : 'text-slate-400'}">
						{formData.enabled ? 'ON' : 'OFF'}
					</span>
				</div>
			</div>

			{#if memorial.customPricing?.enabled}
				<!-- Show active custom pricing -->
				<div class="space-y-3">
					<h4 class="font-medium text-slate-900">Active Custom Prices</h4>

					<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{#if customizedFields.record}
							<div class="rounded-lg border border-amber-200 bg-amber-50 p-3">
								<p class="text-xs font-medium text-slate-600">Record Tier</p>
								<p class="mt-1 text-lg font-bold text-slate-900">${formData.tiers?.record}</p>
								<p class="text-xs text-slate-500">Default: ${TIER_PRICES.record}</p>
							</div>
						{/if}
						{#if customizedFields.live}
							<div class="rounded-lg border border-amber-200 bg-amber-50 p-3">
								<p class="text-xs font-medium text-slate-600">Live Tier</p>
								<p class="mt-1 text-lg font-bold text-slate-900">${formData.tiers?.live}</p>
								<p class="text-xs text-slate-500">Default: ${TIER_PRICES.live}</p>
							</div>
						{/if}
						{#if customizedFields.legacy}
							<div class="rounded-lg border border-amber-200 bg-amber-50 p-3">
								<p class="text-xs font-medium text-slate-600">Legacy Tier</p>
								<p class="mt-1 text-lg font-bold text-slate-900">${formData.tiers?.legacy}</p>
								<p class="text-xs text-slate-500">Default: ${TIER_PRICES.legacy}</p>
							</div>
						{/if}
						{#if customizedFields.photography}
							<div class="rounded-lg border border-sky-200 bg-sky-50 p-3">
								<p class="text-xs font-medium text-slate-600">Photography</p>
								<p class="mt-1 text-lg font-bold text-slate-900">${formData.addons?.photography}</p>
								<p class="text-xs text-slate-500">Default: ${ADDON_PRICES.photography}</p>
							</div>
						{/if}
						{#if customizedFields.audioVisualSupport}
							<div class="rounded-lg border border-sky-200 bg-sky-50 p-3">
								<p class="text-xs font-medium text-slate-600">AV Support</p>
								<p class="mt-1 text-lg font-bold text-slate-900">
									${formData.addons?.audioVisualSupport}
								</p>
								<p class="text-xs text-slate-500">Default: ${ADDON_PRICES.audioVisualSupport}</p>
							</div>
						{/if}
						{#if customizedFields.liveMusician}
							<div class="rounded-lg border border-sky-200 bg-sky-50 p-3">
								<p class="text-xs font-medium text-slate-600">Live Musician</p>
								<p class="mt-1 text-lg font-bold text-slate-900">
									${formData.addons?.liveMusician}
								</p>
								<p class="text-xs text-slate-500">Default: ${ADDON_PRICES.liveMusician}</p>
							</div>
						{/if}
						{#if customizedFields.woodenUsbDrives}
							<div class="rounded-lg border border-sky-200 bg-sky-50 p-3">
								<p class="text-xs font-medium text-slate-600">Wooden USB</p>
								<p class="mt-1 text-lg font-bold text-slate-900">
									${formData.addons?.woodenUsbDrives}
								</p>
								<p class="text-xs text-slate-500">Default: ${ADDON_PRICES.woodenUsbDrives}</p>
							</div>
						{/if}
						{#if customizedFields.hourlyOverage}
							<div class="rounded-lg border border-purple-200 bg-purple-50 p-3">
								<p class="text-xs font-medium text-slate-600">Hourly Overage</p>
								<p class="mt-1 text-lg font-bold text-slate-900">
									${formData.rates?.hourlyOverage}/hr
								</p>
								<p class="text-xs text-slate-500">Default: ${HOURLY_OVERAGE_RATE}/hr</p>
							</div>
						{/if}
						{#if customizedFields.additionalServiceFee}
							<div class="rounded-lg border border-purple-200 bg-purple-50 p-3">
								<p class="text-xs font-medium text-slate-600">Additional Service</p>
								<p class="mt-1 text-lg font-bold text-slate-900">
									${formData.rates?.additionalServiceFee}
								</p>
								<p class="text-xs text-slate-500">Default: ${ADDITIONAL_SERVICE_FEE}</p>
							</div>
						{/if}
					</div>

					{#if memorial.customPricing?.notes}
						<div class="rounded-lg bg-slate-50 p-4">
							<p class="text-sm font-medium text-slate-700">Notes:</p>
							<p class="mt-1 text-sm text-slate-600">{memorial.customPricing.notes}</p>
						</div>
					{/if}
				</div>
			{/if}

			<div class="flex gap-2">
				<button
					onclick={startEditing}
					class="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:outline-none"
				>
					{formData.enabled ? 'Edit Pricing' : 'Set Custom Pricing'}
				</button>
				{#if memorial.customPricing?.enabled}
					<button
						onclick={() => (confirmDelete = true)}
						disabled={isSaving}
						class="rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:outline-none disabled:opacity-50"
					>
						{isSaving ? 'Removing...' : 'Remove Custom Pricing'}
					</button>
				{/if}
			</div>
		</div>
	{:else}
		<!-- Edit Mode -->
		<div class="space-y-6">
			<!-- Enable Toggle -->
			<div class="flex items-center gap-3">
				<input
					type="checkbox"
					id="enableCustomPricing"
					bind:checked={formData.enabled}
					class="h-5 w-5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
				/>
				<label for="enableCustomPricing" class="font-medium text-slate-900">
					Enable Custom Pricing
				</label>
			</div>

			{#if formData.enabled}
				<!-- Tier Prices -->
				<div>
					<h4 class="mb-3 font-medium text-slate-900">Service Tier Pricing</h4>
					<div class="grid gap-4 sm:grid-cols-3">
						<div>
							<label for="record" class="block text-sm font-medium text-slate-700">
								Record Tier
								<span class="text-xs text-slate-500">(default: ${TIER_PRICES.record})</span>
							</label>
							<div class="mt-1 flex">
								<span
									class="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500 sm:text-sm"
									>$</span
								>
								<input
									type="number"
									id="record"
									bind:value={formData.tiers.record}
									min="0"
									max="50000"
									class="block w-full rounded-r-md border-slate-300 focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
								/>
							</div>
						</div>
						<div>
							<label for="live" class="block text-sm font-medium text-slate-700">
								Live Tier
								<span class="text-xs text-slate-500">(default: ${TIER_PRICES.live})</span>
							</label>
							<div class="mt-1 flex">
								<span
									class="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500 sm:text-sm"
									>$</span
								>
								<input
									type="number"
									id="live"
									bind:value={formData.tiers.live}
									min="0"
									max="50000"
									class="block w-full rounded-r-md border-slate-300 focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
								/>
							</div>
						</div>
						<div>
							<label for="legacy" class="block text-sm font-medium text-slate-700">
								Legacy Tier
								<span class="text-xs text-slate-500">(default: ${TIER_PRICES.legacy})</span>
							</label>
							<div class="mt-1 flex">
								<span
									class="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500 sm:text-sm"
									>$</span
								>
								<input
									type="number"
									id="legacy"
									bind:value={formData.tiers.legacy}
									min="0"
									max="50000"
									class="block w-full rounded-r-md border-slate-300 focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
								/>
							</div>
						</div>
					</div>
				</div>

				<!-- Add-on Prices -->
				<div>
					<h4 class="mb-3 font-medium text-slate-900">Add-on Service Pricing</h4>
					<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
						<div>
							<label for="photography" class="block text-sm font-medium text-slate-700">
								Photography
								<span class="text-xs text-slate-500">(default: ${ADDON_PRICES.photography})</span>
							</label>
							<div class="mt-1 flex">
								<span
									class="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500 sm:text-sm"
									>$</span
								>
								<input
									type="number"
									id="photography"
									bind:value={formData.addons.photography}
									min="0"
									max="50000"
									class="block w-full rounded-r-md border-slate-300 focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
								/>
							</div>
						</div>
						<div>
							<label for="av" class="block text-sm font-medium text-slate-700">
								AV Support
								<span class="text-xs text-slate-500"
									>(default: ${ADDON_PRICES.audioVisualSupport})</span
								>
							</label>
							<div class="mt-1 flex">
								<span
									class="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500 sm:text-sm"
									>$</span
								>
								<input
									type="number"
									id="av"
									bind:value={formData.addons.audioVisualSupport}
									min="0"
									max="50000"
									class="block w-full rounded-r-md border-slate-300 focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
								/>
							</div>
						</div>
						<div>
							<label for="musician" class="block text-sm font-medium text-slate-700">
								Live Musician
								<span class="text-xs text-slate-500">(default: ${ADDON_PRICES.liveMusician})</span>
							</label>
							<div class="mt-1 flex">
								<span
									class="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500 sm:text-sm"
									>$</span
								>
								<input
									type="number"
									id="musician"
									bind:value={formData.addons.liveMusician}
									min="0"
									max="50000"
									class="block w-full rounded-r-md border-slate-300 focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
								/>
							</div>
						</div>
						<div>
							<label for="usb" class="block text-sm font-medium text-slate-700">
								Wooden USB
								<span class="text-xs text-slate-500"
									>(default: ${ADDON_PRICES.woodenUsbDrives})</span
								>
							</label>
							<div class="mt-1 flex">
								<span
									class="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500 sm:text-sm"
									>$</span
								>
								<input
									type="number"
									id="usb"
									bind:value={formData.addons.woodenUsbDrives}
									min="0"
									max="50000"
									class="block w-full rounded-r-md border-slate-300 focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
								/>
							</div>
						</div>
					</div>
				</div>

				<!-- Rates -->
				<div>
					<h4 class="mb-3 font-medium text-slate-900">Hourly & Additional Service Rates</h4>
					<div class="grid gap-4 sm:grid-cols-2">
						<div>
							<label for="overage" class="block text-sm font-medium text-slate-700">
								Hourly Overage Rate
								<span class="text-xs text-slate-500">(default: ${HOURLY_OVERAGE_RATE})</span>
							</label>
							<div class="mt-1 flex">
								<span
									class="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500 sm:text-sm"
									>$</span
								>
								<input
									type="number"
									id="overage"
									bind:value={formData.rates.hourlyOverage}
									min="0"
									max="5000"
									class="block w-full rounded-r-md border-slate-300 focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
								/>
							</div>
						</div>
						<div>
							<label for="additional" class="block text-sm font-medium text-slate-700">
								Additional Service Fee
								<span class="text-xs text-slate-500">(default: ${ADDITIONAL_SERVICE_FEE})</span>
							</label>
							<div class="mt-1 flex">
								<span
									class="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-slate-500 sm:text-sm"
									>$</span
								>
								<input
									type="number"
									id="additional"
									bind:value={formData.rates.additionalServiceFee}
									min="0"
									max="5000"
									class="block w-full rounded-r-md border-slate-300 focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
								/>
							</div>
						</div>
					</div>
				</div>

				<!-- Notes -->
				<div>
					<label for="notes" class="block text-sm font-medium text-slate-700">
						Internal Notes
						<span class="text-xs text-slate-500">(visible to admins only)</span>
					</label>
					<textarea
						id="notes"
						bind:value={formData.notes}
						rows="3"
						placeholder="e.g., Phone quote 12/3/25 - loyalty discount for repeat customer"
						class="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-amber-500 focus:ring-amber-500 sm:text-sm"
					></textarea>
				</div>

				<!-- Quick Actions -->
				<div class="rounded-md bg-slate-50 p-4">
					<p class="mb-2 text-sm font-medium text-slate-700">Quick Actions</p>
					<button
						type="button"
						onclick={resetToDefaults}
						class="text-sm text-amber-600 underline hover:text-amber-700"
					>
						Reset all to defaults
					</button>
				</div>
			{/if}

			<!-- Action Buttons -->
			<div class="flex gap-2 border-t pt-4">
				<button
					onclick={savePricing}
					disabled={isSaving}
					class="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:outline-none disabled:opacity-50"
				>
					{isSaving ? 'Saving...' : 'Save Custom Pricing'}
				</button>
				<button
					onclick={cancelEditing}
					disabled={isSaving}
					class="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 focus:outline-none disabled:opacity-50"
				>
					Cancel
				</button>
			</div>
		</div>
	{/if}
</div>

<ConfirmDialog
	open={confirmDelete}
	title="Remove custom pricing"
	message="Remove custom pricing and revert to defaults?"
	confirmLabel="Remove"
	onConfirm={deletePricing}
	onCancel={() => (confirmDelete = false)}
/>
