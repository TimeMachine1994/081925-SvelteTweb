<!--
RECEIPT DETAIL PAGE

View receipt details with print/PDF functionality
-->
<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import {
		AdminIcon,
		Alert,
		Badge,
		Button,
		Card,
		SectionHeader,
		checkboxClass,
		tableClass,
		tbodyRowClass,
		tdClass,
		textareaClass,
		thClass,
		theadRowClass
	} from '$lib/components/admin/ui';

	let { data } = $props();
	const receipt = $derived(data.receipt);

	// Note state
	let noteContent = $state(data.receipt.receiptNote?.content || '');
	let isEditingNote = $state(false);
	let isSavingNote = $state(false);
	let noteSaveStatus = $state<'idle' | 'saved' | 'error'>('idle');
	let includeNoteInPrint = $state(true);
	let linkCopied = $state(false);

	// Copy public link to clipboard
	async function copyPublicLink() {
		const publicUrl = `${window.location.origin}/receipt/${receipt.id}`;
		try {
			await navigator.clipboard.writeText(publicUrl);
			linkCopied = true;
			setTimeout(() => {
				linkCopied = false;
			}, 3000);
		} catch (e) {
			// Fallback for older browsers
			const input = document.createElement('input');
			input.value = publicUrl;
			document.body.appendChild(input);
			input.select();
			document.execCommand('copy');
			document.body.removeChild(input);
			linkCopied = true;
			setTimeout(() => {
				linkCopied = false;
			}, 3000);
		}
	}

	// Format date helper
	function formatDate(dateStr: string | null): string {
		if (!dateStr) return '-';
		return new Date(dateStr).toLocaleDateString('en-US', {
			year: 'numeric',
			month: 'long',
			day: 'numeric',
			hour: 'numeric',
			minute: '2-digit'
		});
	}

	// Format short date
	function formatShortDate(dateStr: string | null): string {
		if (!dateStr) return '-';
		return new Date(dateStr).toLocaleDateString('en-US', {
			year: 'numeric',
			month: 'short',
			day: 'numeric'
		});
	}

	// Print receipt
	function printReceipt() {
		window.print();
	}

	// Download as PDF (uses browser print to PDF)
	function downloadPDF() {
		// Trigger print dialog - user can select "Save as PDF"
		window.print();
	}

	// Generate receipt number
	function getReceiptNumber(): string {
		const id = receipt.paymentIntentId || receipt.checkoutSessionId || receipt.id;
		const shortId = id
			.replace(/^(pi_|cs_)/, '')
			.substring(0, 8)
			.toUpperCase();
		const date = receipt.paidAt ? new Date(receipt.paidAt) : new Date();
		const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
		return `TS-${dateStr}-${shortId}`;
	}

	// Save note to server
	async function saveNote() {
		isSavingNote = true;
		noteSaveStatus = 'idle';

		try {
			const response = await fetch(`/api/admin/receipts/${receipt.id}/note`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ note: noteContent })
			});

			if (response.ok) {
				noteSaveStatus = 'saved';
				isEditingNote = false;
				setTimeout(() => {
					noteSaveStatus = 'idle';
				}, 3000);
			} else {
				noteSaveStatus = 'error';
			}
		} catch (e) {
			noteSaveStatus = 'error';
		} finally {
			isSavingNote = false;
		}
	}

	// Get booking items from calculatorConfig
	function getBookingItems() {
		const items = receipt.calculatorConfig?.bookingItems;
		if (items && items.length > 0) {
			return items;
		}
		// Fallback: create single line item from total
		return [
			{
				name: 'Memorial Livestream Service',
				price: receipt.amount || 0,
				quantity: 1,
				total: receipt.amount || 0
			}
		];
	}

	const bookingItems = $derived(getBookingItems());
</script>

<svelte:head>
	<title>Receipt {getReceiptNumber()} | Tributestream Admin</title>
	<style>
		@media print {
			body * {
				visibility: hidden;
			}
			.receipt-printable,
			.receipt-printable * {
				visibility: visible;
			}
			.receipt-printable {
				position: absolute;
				left: 0;
				top: 0;
				width: 100%;
				padding: 2rem;
			}
			.no-print {
				display: none !important;
			}
		}
	</style>
</svelte:head>

<AdminPage
	title="Receipt {getReceiptNumber()}"
	subtitle="View and print payment receipt"
	breadcrumbs={[
		{ label: 'Admin', href: '/admin' },
		{ label: 'Services' },
		{ label: 'Receipts', href: '/admin/services/receipts' },
		{ label: receipt.lovedOneName || 'Receipt' }
	]}
	actions={[
		{
			label: linkCopied ? 'Link Copied!' : 'Copy Public Link',
			icon: linkCopied ? 'check' : 'link',
			onclick: copyPublicLink
		},
		{
			label: 'Print Receipt',
			icon: 'print',
			variant: 'primary',
			onclick: printReceipt
		},
		{
			label: 'Save as PDF',
			icon: 'download',
			onclick: downloadPDF
		}
	]}
>
	<!-- Printable Receipt -->
	<div class="receipt-printable mx-auto max-w-3xl">
		<div class="mb-6 rounded-lg border border-slate-200 bg-white p-6 sm:p-10">
			<!-- Header -->
			<div
				class="mb-6 flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-6"
			>
				<div>
					<h2 class="text-3xl font-bold text-slate-900">Tributestream</h2>
					<p class="text-sm text-slate-500">Memorial Livestreaming Services</p>
				</div>
				<div class="text-right">
					<div
						class="inline-block rounded bg-slate-900 px-3 py-1 text-xs font-bold tracking-widest text-white"
					>
						RECEIPT
					</div>
					<div class="mt-2 font-mono text-sm text-slate-600">{getReceiptNumber()}</div>
				</div>
			</div>

			<!-- Status Banner -->
			<div
				class="mb-6 flex items-center gap-2 rounded-md px-4 py-3 text-sm font-semibold {receipt.status ===
				'paid'
					? 'bg-green-50 text-green-800'
					: receipt.status === 'payment_failed'
						? 'bg-red-50 text-red-800'
						: 'bg-amber-50 text-amber-800'}"
			>
				{#if receipt.status === 'paid'}
					<AdminIcon name="complete" size={18} /> Payment Successful
				{:else if receipt.status === 'payment_failed'}
					<AdminIcon name="incomplete" size={18} /> Payment Failed
				{:else}
					<AdminIcon name="clock" size={18} /> {receipt.status}
				{/if}
			</div>

			<!-- Two Column Layout -->
			<div class="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
				<!-- Customer Info -->
				<div>
					<h3 class="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Bill To</h3>
					<div class="space-y-0.5 text-sm text-slate-700">
						<p class="font-semibold text-slate-900">{receipt.ownerName || 'Customer'}</p>
						<p>{receipt.ownerEmail}</p>
						{#if receipt.ownerPhone}
							<p>{receipt.ownerPhone}</p>
						{/if}
					</div>
				</div>

				<!-- Payment Info -->
				<div>
					<h3 class="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
						Payment Details
					</h3>
					<div class="space-y-0.5 text-sm text-slate-700">
						<p><strong>Date:</strong> {formatDate(receipt.paidAt)}</p>
						<p><strong>Method:</strong> Credit Card (Stripe)</p>
						{#if receipt.paymentIntentId}
							<p class="text-xs break-all">
								<strong>Transaction:</strong>
								<span class="font-mono">{receipt.paymentIntentId}</span>
							</p>
						{/if}
					</div>
				</div>
			</div>

			<!-- Memorial Info -->
			<div class="mb-6 rounded-md bg-slate-50 p-4">
				<h3 class="mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
					Memorial Service
				</h3>
				<div class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
					<div>
						<span class="block text-xs text-slate-500">In Memory of</span>
						<span class="font-semibold text-slate-900">{receipt.lovedOneName}</span>
					</div>
					{#if receipt.memorialDate || receipt.memorialTime}
						<div>
							<span class="block text-xs text-slate-500">Service Date</span>
							<span class="text-slate-800">
								{receipt.memorialDate || ''}
								{receipt.memorialTime ? `at ${receipt.memorialTime}` : ''}
							</span>
						</div>
					{/if}
					{#if receipt.memorialLocationName}
						<div>
							<span class="block text-xs text-slate-500">Location</span>
							<span class="text-slate-800">{receipt.memorialLocationName}</span>
							{#if receipt.memorialLocationAddress}
								<span class="block text-xs text-slate-500">{receipt.memorialLocationAddress}</span>
							{/if}
						</div>
					{/if}
				</div>
			</div>

			<!-- Line Items -->
			<div class="mb-6">
				<h3 class="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Services</h3>
				<table class={tableClass}>
					<thead>
						<tr class={theadRowClass}>
							<th class={thClass}>Description</th>
							<th class="{thClass} text-center">Qty</th>
							<th class="{thClass} text-right">Unit Price</th>
							<th class="{thClass} text-right">Amount</th>
						</tr>
					</thead>
					<tbody>
						{#each bookingItems as item, i (i)}
							<tr class={tbodyRowClass}>
								<td class={tdClass}>{item.name}</td>
								<td class="{tdClass} text-center">{item.quantity || 1}</td>
								<td class="{tdClass} text-right">${Number(item.price || 0).toFixed(2)}</td>
								<td class="{tdClass} text-right"
									>${Number(item.total || item.price || 0).toFixed(2)}</td
								>
							</tr>
						{/each}
					</tbody>
					<tfoot>
						<tr class="border-t-2 border-slate-900">
							<td colspan="3" class="{tdClass} font-semibold">Total Paid</td>
							<td class="{tdClass} text-right text-lg font-bold text-slate-900">
								${Number(receipt.amount || 0).toFixed(2)}
							</td>
						</tr>
					</tfoot>
				</table>
			</div>

			<!-- Admin Note (Printable if enabled) -->
			{#if noteContent && includeNoteInPrint}
				<div class="mb-6 rounded-md border border-slate-200 p-4">
					<h3 class="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Notes</h3>
					<p class="text-sm whitespace-pre-wrap text-slate-700">{noteContent}</p>
				</div>
			{/if}

			<!-- Footer -->
			<div class="border-t border-slate-200 pt-6 text-center text-sm text-slate-500">
				<p class="font-semibold text-slate-800">Thank you for choosing Tributestream</p>
				<p>Questions? Contact us at support@tributestream.com</p>
				<p>www.tributestream.com</p>
			</div>
		</div>

		<!-- Payment History (Admin Only - Not Printed) -->
		{#if receipt.paymentHistory && receipt.paymentHistory.length > 0}
			<Card class="no-print mb-6">
				<SectionHeader title="Payment History" icon="payment" />
				<div class="overflow-x-auto">
					<table class={tableClass}>
						<thead>
							<tr class={theadRowClass}>
								<th class={thClass}>Date</th>
								<th class={thClass}>Status</th>
								<th class={thClass}>Amount</th>
								<th class={thClass}>Transaction ID</th>
							</tr>
						</thead>
						<tbody>
							{#each receipt.paymentHistory as payment, i (i)}
								<tr class={tbodyRowClass}>
									<td class={tdClass}>
										{formatShortDate(
											payment.paidAt || payment.failedAt || payment.actionRequiredAt
										)}
									</td>
									<td class={tdClass}>
										{#if payment.status === 'succeeded'}
											<Badge variant="success">Succeeded</Badge>
										{:else if payment.status === 'failed'}
											<Badge variant="danger">Failed</Badge>
										{:else}
											<Badge variant="warning">{payment.status}</Badge>
										{/if}
									</td>
									<td class={tdClass}>${Number(payment.amount || 0).toFixed(2)}</td>
									<td class="{tdClass} font-mono text-xs break-all">
										{payment.paymentIntentId || payment.checkoutSessionId || '-'}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</Card>
		{/if}

		<!-- Admin Notes Section (Not Printed) -->
		<Card class="no-print mb-6">
			<SectionHeader title="Admin Notes" icon="edit">
				{#snippet actions()}
					<label class="inline-flex items-center gap-2 text-sm text-slate-600">
						<input type="checkbox" class={checkboxClass} bind:checked={includeNoteInPrint} />
						Include in print
					</label>
				{/snippet}
			</SectionHeader>

			{#if isEditingNote}
				<div class="flex flex-col gap-3">
					<textarea
						class={textareaClass}
						aria-label="Receipt note"
						bind:value={noteContent}
						placeholder="Add a note for this receipt (e.g., special requests, follow-up needed, payment method details...)"
						rows="4"
					></textarea>
					<div class="flex flex-wrap gap-2">
						<Button variant="primary" icon="save" onclick={saveNote} loading={isSavingNote}>
							Save Note
						</Button>
						<Button
							onclick={() => {
								isEditingNote = false;
								noteContent = receipt.receiptNote?.content || '';
							}}
						>
							Cancel
						</Button>
					</div>
				</div>
			{:else}
				<div class="flex flex-col items-start gap-3">
					{#if noteContent}
						<p class="text-sm whitespace-pre-wrap text-slate-700">{noteContent}</p>
						{#if receipt.receiptNote?.updatedAt}
							<p class="text-xs text-slate-500">
								Last updated: {formatDate(receipt.receiptNote.updatedAt)}
								{#if receipt.receiptNote.updatedByEmail}
									by {receipt.receiptNote.updatedByEmail}
								{/if}
							</p>
						{/if}
					{:else}
						<p class="text-sm text-slate-500 italic">No notes added yet.</p>
					{/if}
					<Button icon="edit" onclick={() => (isEditingNote = true)}>
						{noteContent ? 'Edit Note' : 'Add Note'}
					</Button>
				</div>
			{/if}

			{#if noteSaveStatus === 'saved'}
				<Alert variant="success" class="mt-3">Note saved successfully</Alert>
			{:else if noteSaveStatus === 'error'}
				<Alert variant="danger" class="mt-3">Failed to save note</Alert>
			{/if}
		</Card>

		<!-- Admin Actions -->
		<div class="no-print flex flex-wrap gap-3">
			<Button href="/admin/services/memorials/{receipt.memorialId}" icon="memorials">
				View Memorial Details
			</Button>
			{#if receipt.ownerUid}
				<Button href="/admin/users/memorial-owners/{receipt.ownerUid}" icon="user">
					View Customer Profile
				</Button>
			{/if}
		</div>
	</div>
</AdminPage>
