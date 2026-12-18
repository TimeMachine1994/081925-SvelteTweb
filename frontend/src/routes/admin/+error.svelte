<!--
ADMIN ERROR PAGE

Rendered inside the admin shell when an `/admin/*` route throws (e.g. a
memorial that doesn't exist, or a failed load), so admins keep their
navigation instead of landing on the bare default error page.
-->
<script lang="ts">
	import { page } from '$app/stores';
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import { Alert, Button } from '$lib/components/admin/ui';

	const heading = $derived(
		$page.status === 404
			? 'Not found'
			: $page.status === 403
				? 'Access denied'
				: 'Something went wrong'
	);
</script>

<AdminPage
	title={heading}
	subtitle="Error {$page.status}"
	breadcrumbs={[{ label: 'Admin', href: '/admin' }]}
>
	<div class="mx-auto flex max-w-xl flex-col gap-4">
		<Alert
			variant={$page.status === 404 ? 'warning' : 'danger'}
			title={`${$page.status} — ${heading}`}
		>
			{$page.error?.message || 'An unexpected error occurred.'}
		</Alert>
		<div class="flex flex-wrap gap-3">
			<Button variant="primary" icon="dashboard" href="/admin">Back to dashboard</Button>
			<Button icon="back" onclick={() => history.back()}>Go back</Button>
		</div>
	</div>
</AdminPage>
