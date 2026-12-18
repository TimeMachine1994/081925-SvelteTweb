<!--
ADMIN SHELL

The single chrome for every `/admin/*` page (rendered once by
`routes/admin/+layout.svelte`, so it persists across navigation):
- Sidebar navigation grouped by domain, filtered by permissions
- Top bar with mobile drawer toggle and desktop collapse toggle
- User chip, "View site" and "Sign out"
- Global toast notifications

Page-level chrome (title, breadcrumbs, actions) lives in `AdminPage`.
-->
<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { page } from '$app/stores';
	import { afterNavigate } from '$app/navigation';
	import { getAdminContext } from '$lib/admin/context';
	import { getAccessibleNav, isNavItemActive } from '$lib/admin/navigation';
	import { ADMIN_ROLES } from '$lib/admin/permissions';
	import AdminIcon from './ui/AdminIcon.svelte';
	import ToastContainer from './ui/ToastContainer.svelte';

	let { children }: { children?: Snippet } = $props();

	const admin = getAdminContext();
	const COLLAPSED_KEY = 'admin.sidebarCollapsed';

	let collapsed = $state(false);
	let mobileOpen = $state(false);

	const nav = $derived(getAccessibleNav(admin.can));
	const roleName = $derived(
		(admin.user?.adminRole && ADMIN_ROLES[admin.user.adminRole]?.name) || 'Administrator'
	);

	onMount(() => {
		collapsed = localStorage.getItem(COLLAPSED_KEY) === '1';
	});

	afterNavigate(() => {
		mobileOpen = false;
	});

	function toggleCollapsed() {
		collapsed = !collapsed;
		localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
	}
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape' && mobileOpen) mobileOpen = false;
	}}
/>

<div class="min-h-screen bg-slate-50 text-slate-900">
	<!-- Mobile drawer backdrop -->
	{#if mobileOpen}
		<button
			type="button"
			class="fixed inset-0 z-[90] bg-slate-900/40 md:hidden"
			aria-label="Close navigation"
			onclick={() => (mobileOpen = false)}
		></button>
	{/if}

	<!-- Sidebar -->
	<aside
		id="admin-sidebar"
		class="fixed inset-y-0 left-0 z-[100] flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200
			{mobileOpen ? 'translate-x-0' : '-translate-x-full'}
			{collapsed ? 'md:-translate-x-full' : 'md:translate-x-0'}"
		aria-label="Admin navigation"
	>
		<div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
			<a href="/admin" class="flex items-center gap-2.5 text-slate-900">
				<span class="text-sky-600"><AdminIcon name="logo" size={22} /></span>
				<span class="text-base font-semibold">Tributestream</span>
				<span
					class="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 uppercase"
				>
					Admin
				</span>
			</a>
			<button
				type="button"
				class="rounded-md p-1 text-slate-500 hover:bg-slate-100 md:hidden"
				aria-label="Close navigation"
				onclick={() => (mobileOpen = false)}
			>
				<AdminIcon name="close" size={20} />
			</button>
		</div>

		<nav class="flex-1 overflow-y-auto py-4">
			{#each nav as domain (domain.id)}
				<div class="mb-5">
					<div
						class="flex items-center gap-2 px-5 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase"
					>
						{domain.label}
					</div>
					<ul>
						{#each domain.items as item (item.id)}
							{@const active = isNavItemActive($page.url.pathname, item.href)}
							<li>
								<a
									href={item.href}
									aria-current={active ? 'page' : undefined}
									class="flex items-center gap-3 border-r-[3px] px-5 py-2 text-sm transition-colors {active
										? 'border-sky-600 bg-sky-50 font-medium text-sky-800'
										: 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'}"
								>
									<AdminIcon name={item.icon} size={17} />
									{item.label}
								</a>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</nav>

		<div class="border-t border-slate-200 p-4">
			{#if admin.user}
				<div class="flex items-center gap-3">
					<div
						class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-600 text-sm font-semibold text-white"
					>
						{admin.user.email?.charAt(0).toUpperCase()}
					</div>
					<div class="min-w-0">
						<div class="truncate text-sm font-medium text-slate-800">{admin.user.email}</div>
						<div class="text-xs text-slate-500">{roleName}</div>
					</div>
				</div>
			{/if}
			<div class="mt-3 flex gap-2 text-xs">
				<a
					href="/"
					class="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100"
				>
					<AdminIcon name="external" size={14} /> View site
				</a>
				<a
					href="/logout"
					data-sveltekit-reload
					class="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100"
				>
					<AdminIcon name="log-out" size={14} /> Sign out
				</a>
			</div>
		</div>
	</aside>

	<!-- Main column -->
	<div
		class="flex min-h-screen min-w-0 flex-col transition-[margin] duration-200 {collapsed
			? ''
			: 'md:ml-64'}"
	>
		<header
			class="sticky top-0 z-50 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur md:px-6"
		>
			<button
				type="button"
				class="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
				aria-label="Open navigation"
				aria-controls="admin-sidebar"
				aria-expanded={mobileOpen}
				onclick={() => (mobileOpen = true)}
			>
				<AdminIcon name="menu" size={20} />
			</button>
			<button
				type="button"
				class="hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 md:inline-flex"
				aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'}
				aria-controls="admin-sidebar"
				aria-expanded={!collapsed}
				onclick={toggleCollapsed}
			>
				<AdminIcon name="panel-left" size={18} />
			</button>
			<a
				href="/admin"
				class="flex items-center gap-2 text-sm font-semibold text-slate-800 md:hidden"
			>
				<span class="text-sky-600"><AdminIcon name="logo" size={18} /></span>
				Tributestream Admin
			</a>
		</header>

		<div class="min-w-0 flex-1">
			{@render children?.()}
		</div>
	</div>

	<ToastContainer />
</div>
