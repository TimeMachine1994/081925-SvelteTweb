<!--
EMAIL LOG DETAIL COMPONENT

Modal overlay showing full email audit log details:
- Email info (type, status, timestamps)
- Recipients and template info
- Related entities (memorial, user links)
- Full template data as formatted JSON
- Resend and copy actions
-->
<script lang="ts">
	import {
		AdminIcon,
		Alert,
		Badge,
		Button,
		CopyButton,
		Field,
		Modal,
		Spinner,
		inputClass
	} from './ui';

	let {
		log = null,
		loading = false,
		error = '',
		onClose
	}: {
		log: any;
		loading?: boolean;
		error?: string;
		onClose: () => void;
	} = $props();

	// State
	let resending = $state(false);
	let resendResult = $state<{ success: boolean; message: string } | null>(null);
	let showResendConfirm = $state(false);
	let overrideEmail = $state('');

	// Email type display map
	const typeLabels: Record<string, string> = {
		enhanced_registration: 'Enhanced Registration',
		basic_registration: 'Basic Registration',
		funeral_director_registration: 'Funeral Director Registration',
		invitation: 'Invitation',
		email_change_confirmation: 'Email Change Confirmation',
		payment_confirmation: 'Payment Confirmation',
		payment_action_required: 'Payment Action Required',
		payment_failure: 'Payment Failure',
		password_reset: 'Password Reset',
		owner_welcome: 'Owner Welcome',
		funeral_director_welcome: 'Funeral Director Welcome',
		contact_form_support: 'Contact Form (Support)',
		contact_form_confirmation: 'Contact Form (Confirmation)',
		invoice: 'Invoice',
		invoice_receipt: 'Invoice Receipt'
	};

	const statusStyles: Record<string, { label: string; variant: 'success' | 'danger' | 'warning' }> =
		{
			sent: { label: 'Sent', variant: 'success' },
			failed: { label: 'Failed', variant: 'danger' },
			mocked: { label: 'Mocked (Dev)', variant: 'warning' }
		};

	function formatDate(iso: string): string {
		if (!iso) return '-';
		return new Date(iso).toLocaleString('en-US', {
			weekday: 'short',
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		});
	}

	async function handleResend() {
		if (!log) return;
		resending = true;
		resendResult = null;
		try {
			const body: any = {};
			if (overrideEmail.trim()) {
				body.modifyData = { email: overrideEmail.trim() };
			}
			const res = await fetch(`/api/admin/email-logs/${log.id}/resend`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});
			const result = await res.json();
			if (!res.ok) throw new Error(result.message || 'Resend failed');
			resendResult = { success: true, message: result.message };
			showResendConfirm = false;
			overrideEmail = '';
		} catch (err: any) {
			resendResult = { success: false, message: err.message || 'Resend failed' };
		} finally {
			resending = false;
		}
	}
</script>

{#snippet row(label: string, value: string | null | undefined, mono = false)}
	<div class="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
		<dt class="w-36 shrink-0 text-xs font-semibold tracking-wide text-slate-500 uppercase">
			{label}
		</dt>
		<dd class="min-w-0 text-sm break-all text-slate-800 {mono ? 'font-mono text-xs' : ''}">
			{value || '-'}
		</dd>
	</div>
{/snippet}

<Modal open title="Email Details" size="xl" {onClose}>
	{#if loading}
		<div class="flex items-center justify-center gap-3 py-12 text-sm text-slate-500">
			<Spinner /> Loading email details...
		</div>
	{:else if error}
		<Alert variant="danger">{error}</Alert>
	{:else if log}
		<div class="flex flex-col gap-6">
			<!-- Status Banner -->
			<div class="flex items-center justify-between rounded-md bg-slate-50 px-4 py-3">
				<Badge variant={statusStyles[log.status]?.variant ?? 'neutral'}>
					{statusStyles[log.status]?.label || log.status}
				</Badge>
				<span class="text-xs tracking-wide text-slate-500 uppercase">{log.environment}</span>
			</div>

			<!-- Email Info -->
			<section>
				<h3 class="mb-2 text-sm font-semibold text-slate-900">Email Information</h3>
				<dl class="flex flex-col gap-2">
					{@render row('Type', typeLabels[log.type] || log.type)}
					{@render row('Sent At', formatDate(log.sentAt))}
					{#if log.sendgridMessageId}
						{@render row('SendGrid ID', log.sendgridMessageId, true)}
					{/if}
					{@render row('Triggered By', log.triggeredBy)}
				</dl>
			</section>

			<!-- Recipients -->
			<section>
				<h3 class="mb-2 text-sm font-semibold text-slate-900">Recipients</h3>
				<dl class="flex flex-col gap-2">
					{@render row('To', log.to)}
					{#if log.cc?.length}
						{@render row('CC', log.cc.join(', '))}
					{/if}
					{@render row('From', log.from)}
					{#if log.templateId}
						{@render row('Template ID', log.templateId, true)}
					{/if}
					{#if log.templateName}
						{@render row('Template', log.templateName)}
					{/if}
					{#if log.subject}
						{@render row('Subject', log.subject)}
					{/if}
				</dl>
			</section>

			<!-- Related Entities -->
			{#if log.memorialId || log.userId || log.invoiceId || log.streamId}
				<section>
					<h3 class="mb-2 text-sm font-semibold text-slate-900">Related Entities</h3>
					<dl class="flex flex-col gap-2">
						{#if log.memorialId}
							<div class="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
								<dt
									class="w-36 shrink-0 text-xs font-semibold tracking-wide text-slate-500 uppercase"
								>
									Memorial
								</dt>
								<dd>
									<a
										href="/admin/services/memorials/{log.memorialId}"
										class="inline-flex items-center gap-1 font-mono text-xs break-all text-sky-700 hover:underline"
									>
										{log.memorialId}
										<AdminIcon name="chevron-right" size={12} />
									</a>
								</dd>
							</div>
						{/if}
						{#if log.userId}{@render row('User', log.userId, true)}{/if}
						{#if log.invoiceId}{@render row('Invoice', log.invoiceId, true)}{/if}
						{#if log.streamId}{@render row('Stream', log.streamId, true)}{/if}
						{#if log.triggeredByUserId}
							{@render row('Triggered By User', log.triggeredByUserId, true)}
						{/if}
						{#if log.triggeredByAdminId}
							{@render row('Triggered By Admin', log.triggeredByAdminId, true)}
						{/if}
					</dl>
				</section>
			{/if}

			<!-- Error Details -->
			{#if log.error}
				<section>
					<h3 class="mb-2 text-sm font-semibold text-red-700">Error Details</h3>
					<pre
						class="overflow-x-auto rounded-md border border-red-200 bg-red-50 p-3 text-xs whitespace-pre-wrap text-red-800">{log.error}</pre>
				</section>
			{/if}

			<!-- Template Data -->
			<section>
				<div class="mb-2 flex items-center justify-between gap-3">
					<h3 class="text-sm font-semibold text-slate-900">Template Data Sent</h3>
					{#if log.templateData}
						<CopyButton
							value={JSON.stringify(log.templateData, null, 2)}
							size="sm"
							label="Copy JSON"
							toastMessage="Template data copied"
						/>
					{/if}
				</div>
				<pre
					class="max-h-80 overflow-auto rounded-md bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{JSON.stringify(
						log.templateData,
						null,
						2
					)}</pre>
			</section>

			<!-- Resend Result -->
			{#if resendResult}
				<Alert variant={resendResult.success ? 'success' : 'danger'}>{resendResult.message}</Alert>
			{/if}

			<!-- Actions -->
			{#if showResendConfirm}
				<div class="flex flex-col gap-3 rounded-md border border-slate-200 p-4">
					<Field label="Override recipient (optional)" id="resend-override">
						<input
							id="resend-override"
							type="email"
							class={inputClass}
							bind:value={overrideEmail}
							placeholder={log.to}
						/>
					</Field>
					<Alert variant="warning">
						Passwords in resent emails will be masked. Only use this for non-credential emails or
						with a new override recipient.
					</Alert>
					<div class="flex flex-wrap gap-2">
						<Button variant="danger" icon="refresh" onclick={handleResend} loading={resending}>
							Confirm Resend
						</Button>
						<Button onclick={() => (showResendConfirm = false)}>Cancel</Button>
					</div>
				</div>
			{/if}
		</div>
	{/if}

	{#snippet footer()}
		{#if log && !loading && !showResendConfirm}
			<Button variant="primary" icon="refresh" onclick={() => (showResendConfirm = true)}>
				Resend Email
			</Button>
		{/if}
		<Button onclick={onClose}>Close</Button>
	{/snippet}
</Modal>
