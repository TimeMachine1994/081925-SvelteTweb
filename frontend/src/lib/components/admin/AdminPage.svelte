<!--
ADMIN PAGE

Page-level chrome inside the admin shell: document title, breadcrumbs,
page header (title, subtitle, meta, actions) and the padded content area.
The sidebar/top bar live in `AdminShell` (rendered by the admin layout).
-->
<script lang="ts">
	import { page } from '$app/stores';
	import { getBreadcrumbs, type AdminPageAction, type Crumb } from '$lib/admin/navigation';
	import Button from './ui/Button.svelte';
	import type { Snippet } from 'svelte';

	let {
		title,
		subtitle = undefined,
		actions = [],
		breadcrumbs: breadcrumbsProp = undefined,
		meta = undefined,
		headerActions = undefined,
		children
	}: {
		title: string;
		subtitle?: string;
		actions?: AdminPageAction[];
		/** Override the auto-computed breadcrumb trail (dynamic detail pages). */
		breadcrumbs?: Crumb[];
		/** Extra header content under the title (badges, dates). */
		meta?: Snippet;
		/** Custom header controls rendered after `actions`. */
		headerActions?: Snippet;
		children?: Snippet;
	} = $props();

	const breadcrumbs = $derived(breadcrumbsProp ?? getBreadcrumbs($page.url.pathname, title));
</script>

<svelte:head>
	<title>{title} · Tributestream Admin</title>
</svelte:head>

<div class="border-b border-slate-200 bg-white px-4 pt-4 pb-5 md:px-6">
	{#if breadcrumbs.length > 1}
		<nav aria-label="Breadcrumb" class="mb-2">
			<ol class="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
				{#each breadcrumbs as crumb, i (i)}
					{@const last = i === breadcrumbs.length - 1}
					<li class="flex items-center gap-1.5">
						{#if i > 0}<span class="text-slate-300" aria-hidden="true">/</span>{/if}
						{#if last}
							<span class="font-medium text-slate-700" aria-current="page">{crumb.label}</span>
						{:else if crumb.href}
							<a href={crumb.href} class="hover:text-slate-800 hover:underline">{crumb.label}</a>
						{:else}
							<span>{crumb.label}</span>
						{/if}
					</li>
				{/each}
			</ol>
		</nav>
	{/if}

	<div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
		<div class="min-w-0">
			<h1 class="text-2xl font-bold text-slate-900 md:text-3xl">{title}</h1>
			{#if subtitle}
				<p class="mt-1 text-sm text-slate-500">{subtitle}</p>
			{/if}
			{#if meta}
				<div class="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
					{@render meta()}
				</div>
			{/if}
		</div>
		{#if actions.length > 0 || headerActions}
			<div class="flex flex-wrap items-center gap-2">
				{#each actions as action (action.label)}
					<Button
						variant={action.variant ?? 'secondary'}
						icon={action.icon}
						href={action.href}
						onclick={action.onclick}
						disabled={action.disabled}
						loading={action.loading}
						target={action.external ? '_blank' : undefined}
						rel={action.external ? 'noopener noreferrer' : undefined}
						class="min-h-11 sm:min-h-0"
					>
						{action.label}
					</Button>
				{/each}
				{@render headerActions?.()}
			</div>
		{/if}
	</div>
</div>

<div class="px-4 py-6 md:px-6">
	{@render children?.()}
</div>
