<script lang="ts">
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import { Badge, Button, CopyButton, SectionNav } from '$lib/components/admin/ui';
	import { memorialPublicUrl } from '$lib/utils/memorial-url';
	import { page } from '$app/stores';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
	const memorial = $derived(data.memorial);

	const basePath = $derived(`/admin/services/memorials/${memorial.id}`);
	const publicUrl = $derived(memorialPublicUrl(memorial.fullSlug));

	const sections = $derived([
		{ id: 'overview', label: 'Overview', href: basePath, icon: 'overview' },
		{ id: 'content', label: 'Content', href: `${basePath}/content`, icon: 'content-blocks' },
		{
			id: 'broadcast',
			label: 'Broadcast',
			href: `${basePath}/broadcast`,
			icon: 'live',
			count: data.streams?.length || 0
		},
		{ id: 'chat', label: 'Chat', href: `${basePath}/chat`, icon: 'chat' },
		{ id: 'billing', label: 'Billing', href: `${basePath}/billing`, icon: 'receipts' },
		{ id: 'settings', label: 'Settings', href: `${basePath}/settings`, icon: 'settings-gear' }
	]);

	const currentSection = $derived(
		sections.find((s) => s.id !== 'overview' && $page.url.pathname.replace(/\/$/, '') === s.href)
	);

	const breadcrumbs = $derived([
		{ label: 'Admin', href: '/admin' },
		{ label: 'Services' },
		{ label: 'Memorials', href: '/admin/services/memorials' },
		{ label: memorial.lovedOneName, href: basePath },
		...(currentSection ? [{ label: currentSection.label, href: currentSection.href }] : [])
	]);
</script>

<AdminPage title={memorial.lovedOneName} {breadcrumbs}>
	{#snippet meta()}
		<Badge variant={memorial.isComplete ? 'success' : 'warning'}>
			{memorial.isComplete ? 'Complete' : 'Incomplete'}
		</Badge>
		<Badge variant={memorial.isPaid ? 'success' : 'danger'}>
			{memorial.isPaid ? 'Paid' : `Unpaid ($${memorial.totalPrice})`}
		</Badge>
		<Badge variant={memorial.isPublic ? 'info' : 'neutral'}>
			{memorial.isPublic ? 'Public' : 'Private'}
		</Badge>
		<span class="text-xs text-slate-500">
			Created {memorial.createdAt ? new Date(memorial.createdAt).toLocaleDateString() : 'N/A'}
		</span>
	{/snippet}

	{#snippet headerActions()}
		{#if publicUrl}
			<Button
				href={publicUrl}
				target="_blank"
				rel="noopener noreferrer"
				icon="external"
				class="min-h-11 sm:min-h-0"
			>
				View public page
			</Button>
			<CopyButton value={publicUrl} label="Copy link" toastMessage="Memorial link copied" />
		{/if}
	{/snippet}

	{#key memorial.id}
		<SectionNav {sections} />

		<!-- Bottom padding on mobile clears the fixed bottom tab bar rendered by SectionNav. -->
		<div class="pb-20 md:pb-0">
			{@render children()}
		</div>
	{/key}
</AdminPage>
