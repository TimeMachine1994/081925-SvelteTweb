<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import type { Snippet } from 'svelte';
	import RecordLink from '$lib/components/admin/RecordLink.svelte';
	import { databaseDeepLink } from '$lib/admin/relationships';
	import {
		AdminIcon,
		Badge,
		Button,
		Card,
		CopyButton,
		SectionHeader,
		StatCard,
		tableClass,
		tbodyRowClass,
		tdClass,
		thClass,
		theadRowClass
	} from '$lib/components/admin/ui';
	import { contactPhones, toTel, memorialAdminHref } from '$lib/admin/contact';

	let { data } = $props();

	const fmtDate = (v: unknown) => {
		if (!v) return 'N/A';
		const d = new Date(v as string);
		return isNaN(d.getTime()) ? 'N/A' : d.toLocaleDateString();
	};
	const fmtDateTime = (v: unknown) => {
		if (!v) return 'N/A';
		const d = new Date(v as string);
		return isNaN(d.getTime()) ? 'N/A' : d.toLocaleString();
	};

	const accountPhones = $derived(contactPhones({ ownerPhone: data.user.phone }));

	const familyContacts = $derived(
		data.memorials
			.filter((m: any) => m.familyContactName || m.familyContactEmail || m.familyContactPhone)
			.map((m: any) => ({
				memorial: m,
				phones: contactPhones({
					familyContactPhone: m.familyContactPhone,
					ownerPhone: data.user.phone
				}).filter((p) => p.label === 'family')
			}))
	);

	function serviceSummary(m: any): string {
		const main = m.services?.main;
		const parts: string[] = [];
		if (main?.time && !main.time.isUnknown && main.time.date) {
			parts.push(`${main.time.date}${main.time.time ? ' ' + main.time.time : ''}`);
		}
		if (main?.location?.name) parts.push(main.location.name);
		return parts.length ? parts.join(' — ') : 'Not set';
	}

	const statusVariant = (s: string) =>
		s === 'sent' ? 'success' : s === 'failed' ? 'danger' : 'neutral';

	// Generic status → badge colour for streams, slideshows and requests.
	function badgeVariant(s: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
		if (['live', 'completed', 'approved', 'active', 'ready'].includes(s)) return 'success';
		if (['scheduled', 'pending', 'processing', 'draft'].includes(s)) return 'warning';
		if (['failed', 'rejected', 'error', 'suspended'].includes(s)) return 'danger';
		return 'neutral';
	}
</script>

{#snippet field(label: string, content: Snippet)}
	<div class="flex flex-col gap-0.5">
		<dt class="text-xs font-semibold tracking-wide text-slate-500 uppercase">{label}</dt>
		<dd class="flex flex-wrap items-center gap-2 text-sm text-slate-800">{@render content()}</dd>
	</div>
{/snippet}

<AdminPage
	title={data.user.displayName || data.user.email || 'User'}
	subtitle="View all data for {data.user.email}"
>
	<!-- Contact Card -->
	<Card class="mb-6">
		<SectionHeader title="Contact" icon="user" />
		<dl class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			{#snippet name()}{data.user.displayName}{/snippet}
			{@render field('Name', name)}
			{#snippet email()}
				{#if data.user.email}
					<a class="text-sky-700 hover:underline" href="mailto:{data.user.email}"
						>{data.user.email}</a
					>
					<CopyButton
						value={data.user.email}
						size="sm"
						iconOnly
						label="Copy email"
						toastMessage="Email copied"
					/>
				{:else}
					N/A
				{/if}
			{/snippet}
			{@render field('Email', email)}
			{#snippet phone()}
				{#if accountPhones.length}
					{#each accountPhones as p (p.tel)}
						<a class="text-sky-700 hover:underline" href="tel:{toTel(p.value)}">{p.value}</a>
						<CopyButton
							value={p.value}
							size="sm"
							iconOnly
							label="Copy phone"
							toastMessage="Phone copied"
						/>
					{/each}
				{:else}
					Not provided
				{/if}
			{/snippet}
			{@render field('Phone (account)', phone)}
			{#snippet role()}
				<Badge variant="info">{data.user.role}</Badge>
				<Badge variant={data.user.suspended ? 'danger' : 'success'}>
					{data.user.suspended ? 'Suspended' : 'Active'}
				</Badge>
			{/snippet}
			{@render field('Role / Status', role)}
		</dl>

		{#each familyContacts as fc (fc.memorial.id)}
			<div
				class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-slate-50 p-3 text-sm text-slate-700"
			>
				<strong class="text-slate-900">Family contact for {fc.memorial.lovedOneName}:</strong>
				<span>{fc.memorial.familyContactName || 'No name'}</span>
				{#if fc.memorial.familyContactEmail}
					<span class="inline-flex items-center gap-1">
						<a class="text-sky-700 hover:underline" href="mailto:{fc.memorial.familyContactEmail}"
							>{fc.memorial.familyContactEmail}</a
						>
						<CopyButton
							value={fc.memorial.familyContactEmail}
							size="sm"
							iconOnly
							label="Copy email"
							toastMessage="Email copied"
						/>
					</span>
				{/if}
				{#each fc.phones as p (p.tel)}
					<span class="inline-flex items-center gap-1">
						<a class="text-sky-700 hover:underline" href="tel:{p.tel}">{p.value}</a>
						<CopyButton
							value={p.value}
							size="sm"
							iconOnly
							label="Copy phone"
							toastMessage="Phone copied"
						/>
					</span>
				{/each}
				{#if fc.memorial.familyContactPreference}
					<span class="text-slate-500">Prefers {fc.memorial.familyContactPreference}</span>
				{/if}
			</div>
		{/each}
	</Card>

	<!-- Signup Summary -->
	<Card class="mb-6">
		<SectionHeader title="Signup Summary" icon="memorials" />
		<dl class="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
			{#snippet joined()}{fmtDate(data.user.createdAt)}{/snippet}
			{@render field('Joined', joined)}
			{#snippet lastLogin()}{data.user.lastLoginAt
					? fmtDate(data.user.lastLoginAt)
					: 'Never'}{/snippet}
			{@render field('Last Login', lastLogin)}
			{#snippet paid()}{data.user.hasPaidForMemorial ? 'Yes' : 'No'}{/snippet}
			{@render field('Has Paid', paid)}
		</dl>
		{#if data.memorials.length > 0}
			<div class="overflow-x-auto">
				<table class={tableClass}>
					<thead>
						<tr class={theadRowClass}>
							<th class={thClass}>Loved One</th>
							<th class={thClass}>Custom Link</th>
							<th class={thClass}>Service</th>
							<th class={thClass}>Payment</th>
							<th class={thClass}>Created</th>
							<th class={thClass}><span class="sr-only">Actions</span></th>
						</tr>
					</thead>
					<tbody>
						{#each data.memorials as memorial (memorial.id)}
							<tr class={tbodyRowClass}>
								<td class="{tdClass} font-medium text-slate-800">{memorial.lovedOneName}</td>
								<td class={tdClass}>
									<code class="text-xs text-slate-600">tributestream.com/{memorial.fullSlug}</code>
									<a
										href="/{memorial.fullSlug}"
										target="_blank"
										rel="noopener noreferrer"
										class="ml-1 inline-flex items-center gap-1 text-xs text-sky-700 hover:underline"
										>Public page <AdminIcon name="external" size={12} /></a
									>
								</td>
								<td class={tdClass}>{serviceSummary(memorial)}</td>
								<td class={tdClass}>
									<Badge variant={memorial.isPaid ? 'success' : 'neutral'}>
										{memorial.isPaid ? 'Paid' : 'Unpaid'}
									</Badge>
								</td>
								<td class={tdClass}>{fmtDate(memorial.createdAt)}</td>
								<td class="{tdClass} text-right">
									<Button size="sm" variant="secondary" href={memorialAdminHref(memorial.id)}>
										Manage memorial
									</Button>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="text-sm text-slate-500 italic">No memorials created yet</p>
		{/if}
	</Card>

	<!-- Emails Sent -->
	{#if data.canViewEmailLogs}
		<Card class="mb-6">
			<SectionHeader title="Emails Sent" icon="email-logs" count={data.emailLogs.length}>
				{#snippet actions()}
					{#if data.user.email}
						<Button
							size="sm"
							href="/admin/system/email-logs?to={encodeURIComponent(data.user.email)}"
						>
							View all in Email Logs
						</Button>
					{/if}
				{/snippet}
			</SectionHeader>
			{#if data.emailLogs.length > 0}
				<div class="overflow-x-auto">
					<table class={tableClass}>
						<thead>
							<tr class={theadRowClass}>
								<th class={thClass}>Type</th>
								<th class={thClass}>Sent</th>
								<th class={thClass}>Status</th>
								<th class={thClass}>Error</th>
							</tr>
						</thead>
						<tbody>
							{#each data.emailLogs as log (log.id)}
								<tr class={tbodyRowClass}>
									<td class={tdClass}>{log.type}</td>
									<td class={tdClass}>{fmtDateTime(log.sentAt)}</td>
									<td class={tdClass}
										><Badge variant={statusVariant(log.status)}>{log.status}</Badge></td
									>
									<td class="{tdClass} text-red-700">{log.error || ''}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="text-sm text-slate-500 italic">No emails logged for this address</p>
			{/if}
		</Card>
	{/if}

	<!-- Funeral Director Info (if applicable) -->
	{#if data.funeralDirector}
		<Card class="mb-6">
			<SectionHeader title="Funeral Director Information" icon="funeral-directors" />
			<dl class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				{#snippet company()}{data.funeralDirector.companyName}{/snippet}
				{@render field('Company Name', company)}
				{#snippet contact()}{data.funeralDirector.contactPerson}{/snippet}
				{@render field('Contact Person', contact)}
				{#snippet license()}{data.funeralDirector.licenseNumber || 'N/A'}{/snippet}
				{@render field('License Number', license)}
				{#snippet address()}
					{data.funeralDirector.address.street},
					{data.funeralDirector.address.city},
					{data.funeralDirector.address.state}
					{data.funeralDirector.address.zipCode}
				{/snippet}
				{@render field('Address', address)}
			</dl>
		</Card>
	{/if}

	<!-- Statistics -->
	<div class="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
		<StatCard
			label="Memorials Created"
			value={data.stats.memorialCount}
			icon="memorials"
			variant="info"
		/>
		<StatCard
			label="Streams Created"
			value={data.stats.streamCount}
			icon="streams"
			variant="neutral"
		/>
		<StatCard
			label="Slideshows Created"
			value={data.stats.slideshowCount}
			icon="recordings"
			variant="neutral"
		/>
		<StatCard
			label="Chat Messages"
			value={data.stats.chatMessageCount}
			icon="chat"
			variant="neutral"
		/>
		<StatCard
			label="Invitations Sent"
			value={data.stats.invitationCount}
			icon="send"
			variant="neutral"
		/>
		<StatCard
			label="Schedule Requests"
			value={data.stats.scheduleRequestCount}
			icon="calendar"
			variant="neutral"
		/>
		<StatCard
			label="Memorials Following"
			value={data.stats.followedMemorialsCount}
			icon="star"
			variant="neutral"
		/>
	</div>

	<!-- Streams Table -->
	<Card class="mb-6">
		<SectionHeader title="Streams" icon="streams" count={data.streams.length} />
		{#if data.streams.length > 0}
			<div class="overflow-x-auto">
				<table class={tableClass}>
					<thead>
						<tr class={theadRowClass}>
							<th class={thClass}>Title</th>
							<th class={thClass}>Memorial</th>
							<th class={thClass}>Status</th>
							<th class={thClass}>Scheduled</th>
							<th class={thClass}>Created</th>
							<th class={thClass}>Actions</th>
						</tr>
					</thead>
					<tbody>
						{#each data.streams as stream (stream.id)}
							<tr class={tbodyRowClass}>
								<td class={tdClass}>{stream.title}</td>
								<td class={tdClass}>
									<RecordLink
										field="memorialId"
										value={stream.memorialId}
										label={data.memorials.find((m) => m.id === stream.memorialId)?.lovedOneName ??
											stream.memorialId}
									/>
								</td>
								<td class={tdClass}
									><Badge variant={badgeVariant(stream.status)}>{stream.status}</Badge></td
								>
								<td class={tdClass}>{stream.scheduledStartTime || 'N/A'}</td>
								<td class={tdClass}>{fmtDate(stream.createdAt)}</td>
								<td class={tdClass}>
									<a
										class="text-sky-700 hover:underline"
										href={databaseDeepLink('streams', { document: stream.id })}
									>
										View in DB
									</a>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="text-sm text-slate-500 italic">No streams created yet</p>
		{/if}
	</Card>

	<!-- Slideshows Table -->
	<Card class="mb-6">
		<SectionHeader title="Slideshows" icon="recordings" count={data.slideshows.length} />
		{#if data.slideshows.length > 0}
			<div class="overflow-x-auto">
				<table class={tableClass}>
					<thead>
						<tr class={theadRowClass}>
							<th class={thClass}>Title</th>
							<th class={thClass}>Memorial</th>
							<th class={thClass}>Status</th>
							<th class={thClass}>Photos</th>
							<th class={thClass}>Created</th>
						</tr>
					</thead>
					<tbody>
						{#each data.slideshows as slideshow, i (slideshow.id ?? i)}
							<tr class={tbodyRowClass}>
								<td class={tdClass}>{slideshow.title}</td>
								<td class={tdClass}>{slideshow.memorialName}</td>
								<td class={tdClass}>
									<Badge variant={badgeVariant(slideshow.status)}>{slideshow.status}</Badge>
								</td>
								<td class={tdClass}>{slideshow.photos?.length || 0}</td>
								<td class={tdClass}>{fmtDate(slideshow.createdAt)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="text-sm text-slate-500 italic">No slideshows created yet</p>
		{/if}
	</Card>

	<!-- Schedule Edit Requests -->
	{#if data.scheduleRequests.length > 0}
		<Card class="mb-6">
			<SectionHeader
				title="Schedule Edit Requests"
				icon="calendar"
				count={data.scheduleRequests.length}
			/>
			<div class="overflow-x-auto">
				<table class={tableClass}>
					<thead>
						<tr class={theadRowClass}>
							<th class={thClass}>Memorial</th>
							<th class={thClass}>Request Details</th>
							<th class={thClass}>Status</th>
							<th class={thClass}>Created</th>
						</tr>
					</thead>
					<tbody>
						{#each data.scheduleRequests as request, i (request.id ?? i)}
							<tr class={tbodyRowClass}>
								<td class={tdClass}>{request.memorialName}</td>
								<td class={tdClass}>{request.requestDetails}</td>
								<td class={tdClass}>
									<Badge variant={badgeVariant(request.status)}>{request.status}</Badge>
								</td>
								<td class={tdClass}>{fmtDate(request.createdAt)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>
	{/if}

	<!-- Admin Actions (if admin user) -->
	{#if data.adminActions.length > 0}
		<Card class="mb-6">
			<SectionHeader title="Admin Actions" icon="audit-logs" count={data.adminActions.length} />
			<div class="overflow-x-auto">
				<table class={tableClass}>
					<thead>
						<tr class={theadRowClass}>
							<th class={thClass}>Action</th>
							<th class={thClass}>Target Type</th>
							<th class={thClass}>Target ID</th>
							<th class={thClass}>Timestamp</th>
						</tr>
					</thead>
					<tbody>
						{#each data.adminActions as action, i (action.id ?? i)}
							<tr class={tbodyRowClass}>
								<td class={tdClass}>{action.action}</td>
								<td class={tdClass}>{action.targetType}</td>
								<td class={tdClass}><code class="text-xs">{action.targetId}</code></td>
								<td class={tdClass}>{fmtDateTime(action.timestamp)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>
	{/if}
</AdminPage>
