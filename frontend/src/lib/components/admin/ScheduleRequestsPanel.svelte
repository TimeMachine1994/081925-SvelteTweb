<script lang="ts">
	import { Badge, Card, SectionHeader } from './ui';
	interface ScheduleRequest {
		id: string;
		requestedBy: string;
		requestedByEmail: string;
		requestDetails: string;
		status: string;
		createdAt: string | null;
		reviewedAt?: string | null;
		reviewedByEmail?: string | null;
		adminNotes?: string | null;
	}

	interface Props {
		requests: ScheduleRequest[];
	}

	let { requests }: Props = $props();

	function formatDate(isoString: string | null | undefined) {
		if (!isoString) return 'N/A';
		return new Date(isoString).toLocaleString();
	}

	function statusVariant(status: string): 'success' | 'neutral' | 'warning' {
		if (status === 'approved') return 'success';
		if (status === 'dismissed' || status === 'rejected') return 'neutral';
		return 'warning';
	}
</script>

{#if requests.length > 0}
	<Card class="mb-6">
		<SectionHeader title="Schedule Change Requests" icon="calendar" count={requests.length} />
		<p class="-mt-2 mb-4 text-sm text-slate-500">
			Requests submitted by the family/funeral director from the schedule page.
		</p>
		<div class="flex flex-col gap-3">
			{#each requests as req (req.id)}
				<div class="rounded-md border border-slate-200 p-4">
					<div class="mb-2 flex flex-wrap items-center gap-2 text-sm">
						<span class="font-medium text-slate-800">{req.requestedByEmail || req.requestedBy}</span
						>
						<Badge variant={statusVariant(req.status)}>{req.status}</Badge>
						<span class="ml-auto text-xs text-slate-500">{formatDate(req.createdAt)}</span>
					</div>
					<p class="text-sm whitespace-pre-wrap text-slate-700">{req.requestDetails}</p>
					{#if req.status !== 'pending'}
						<p class="mt-2 text-xs text-slate-500">
							Reviewed {req.reviewedAt ? `on ${formatDate(req.reviewedAt)}` : ''}
							{req.reviewedByEmail ? `by ${req.reviewedByEmail}` : ''}
							{#if req.adminNotes}
								— {req.adminNotes}
							{/if}
						</p>
					{/if}
				</div>
			{/each}
		</div>
	</Card>
{/if}
