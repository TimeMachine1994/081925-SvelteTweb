<!--
ADMIN LAYOUT

Provides the per-request admin context (user + permission checker) to every
`/admin/*` page and renders the shared admin shell (sidebar, top bar,
toasts) once, so it persists across navigation. Full-screen tools (see
`FULLSCREEN_ROUTE_IDS`) render without the shell.
-->
<script lang="ts">
	import { page } from '$app/stores';
	import { setAdminContext } from '$lib/admin/context';
	import { isFullscreenRoute } from '$lib/admin/navigation';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import ToastContainer from '$lib/components/admin/ui/ToastContainer.svelte';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	setAdminContext(() => data.adminUser);
</script>

{#if isFullscreenRoute($page.route.id)}
	{@render children()}
	<ToastContainer />
{:else}
	<AdminShell>
		{@render children()}
	</AdminShell>
{/if}
