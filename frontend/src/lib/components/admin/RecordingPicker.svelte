<script lang="ts">
	/**
	 * RecordingPicker
	 *
	 * Admin tool to choose which Mux recording(s) of each stream are published on
	 * the public memorial page, and in what order. Persists to
	 * `mux.publishedRecordings` via the admin recordings API.
	 */
	import { onMount } from 'svelte';
	import { AdminIcon, Alert, Button, Spinner, checkboxClass } from './ui';
	import type { Mp4Status } from '$lib/utils/recording-selection';
	import {
		buildMp4DownloadUrl,
		buildRecordingFilename,
		mp4DisplayState,
		needsMp4StatusCheck
	} from '$lib/utils/recording-download';

	interface Recording {
		assetId: string;
		vodPlaybackId: string;
		duration?: number;
		createdAt: string;
		mp4Status?: Mp4Status | null;
	}

	interface Stream {
		id: string;
		title?: string;
		status?: string;
		mux?: {
			recordings?: Recording[];
			vodPlaybackId?: string | null;
			publishedRecordings?: string[];
			assetId?: string | null;
			mp4Status?: Mp4Status | null;
		} | null;
	}

	let {
		memorialId,
		memorialName,
		streams = [],
		onSaved
	}: {
		memorialId: string;
		memorialName?: string;
		streams: Stream[];
		onSaved?: () => void;
	} = $props();

	// Only streams that actually have recordings are pickable
	const recordedStreams = $derived(
		streams.filter((s) => (s.mux?.recordings?.length ?? 0) > 0 || !!s.mux?.vodPlaybackId)
	);

	function recordingsOf(stream: Stream): Recording[] {
		const recs = stream.mux?.recordings ?? [];
		if (recs.length) return recs;
		if (stream.mux?.vodPlaybackId) {
			return [
				{
					assetId: stream.mux.assetId ?? '',
					vodPlaybackId: stream.mux.vodPlaybackId,
					createdAt: '',
					mp4Status: stream.mux.mp4Status
				}
			];
		}
		return [];
	}

	// Per-stream ordered selection of vodPlaybackIds.
	// Default to the stream's saved selection, else the latest recording (matches player fallback).
	function initialSelection(stream: Stream): string[] {
		const saved = stream.mux?.publishedRecordings ?? [];
		if (saved.length) return [...saved];
		const recs = recordingsOf(stream);
		return recs.length ? [recs[recs.length - 1].vodPlaybackId] : [];
	}

	let selections = $state<Record<string, string[]>>(
		Object.fromEntries(streams.map((s) => [s.id, initialSelection(s)]))
	);
	let savingStreamId = $state<string | null>(null);
	let messages = $state<Record<string, { type: 'success' | 'error'; text: string }>>({});

	function isSelected(streamId: string, vodId: string): boolean {
		return (selections[streamId] ?? []).includes(vodId);
	}

	function toggle(streamId: string, vodId: string) {
		const current = selections[streamId] ?? [];
		selections[streamId] = current.includes(vodId)
			? current.filter((id) => id !== vodId)
			: [...current, vodId];
	}

	function move(streamId: string, vodId: string, dir: -1 | 1) {
		const current = [...(selections[streamId] ?? [])];
		const idx = current.indexOf(vodId);
		const next = idx + dir;
		if (idx < 0 || next < 0 || next >= current.length) return;
		[current[idx], current[next]] = [current[next], current[idx]];
		selections[streamId] = current;
	}

	function orderOf(streamId: string, vodId: string): number {
		return (selections[streamId] ?? []).indexOf(vodId);
	}

	function thumbnailUrl(vodId: string): string {
		return `https://image.mux.com/${vodId}/thumbnail.png?width=320&time=1`;
	}

	function formatDuration(seconds?: number): string {
		if (!seconds && seconds !== 0) return '';
		const m = Math.floor(seconds / 60);
		const s = Math.floor(seconds % 60);
		return `${m}m ${s}s`;
	}

	function formatDate(iso: string): string {
		if (!iso) return '';
		const d = new Date(iso);
		return isNaN(d.getTime()) ? '' : d.toLocaleString();
	}

	// MP4 statuses resolved in the browser, keyed by assetId ('unknown' = check failed).
	let mp4Overrides = $state<Record<string, Mp4Status | 'unknown'>>({});
	let checkingMp4 = $state<Record<string, boolean>>({});

	function mp4StateOf(rec: Recording) {
		return mp4DisplayState(mp4Overrides[rec.assetId] ?? rec.mp4Status, !!rec.assetId);
	}

	async function checkMp4(streamId: string, assetId: string) {
		checkingMp4[assetId] = true;
		try {
			const res = await fetch(
				`/api/streams/${streamId}/mp4-status?assetId=${encodeURIComponent(assetId)}`
			);
			if (!res.ok) throw new Error(`Failed (${res.status})`);
			const data: { mp4Status: Mp4Status } = await res.json();
			mp4Overrides[assetId] = data.mp4Status;
		} catch (err) {
			console.error('Failed to check MP4 status:', assetId, err);
			mp4Overrides[assetId] = 'unknown';
		} finally {
			checkingMp4[assetId] = false;
		}
	}

	onMount(() => {
		for (const stream of recordedStreams) {
			for (const rec of recordingsOf(stream)) {
				if (needsMp4StatusCheck(rec.mp4Status, !!rec.assetId)) checkMp4(stream.id, rec.assetId);
			}
		}
	});

	async function save(stream: Stream) {
		savingStreamId = stream.id;
		messages = { ...messages, [stream.id]: undefined as never };
		try {
			const res = await fetch(
				`/api/admin/memorials/${memorialId}/streams/${stream.id}/recordings`,
				{
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ publishedRecordings: selections[stream.id] ?? [] })
				}
			);
			if (!res.ok) {
				const data = await res.json().catch(() => ({}));
				throw new Error(data.message || `Failed (${res.status})`);
			}
			messages = {
				...messages,
				[stream.id]: { type: 'success', text: 'Saved. Viewers will refresh automatically.' }
			};
			onSaved?.();
		} catch (err) {
			messages = {
				...messages,
				[stream.id]: { type: 'error', text: err instanceof Error ? err.message : 'Save failed' }
			};
		} finally {
			savingStreamId = null;
		}
	}
</script>

<div class="flex flex-col gap-6">
	{#if recordedStreams.length === 0}
		<p class="text-sm text-slate-500 italic">
			No recordings available yet. Recordings appear here after a stream ends and Mux finishes
			processing.
		</p>
	{:else}
		{#each recordedStreams as stream (stream.id)}
			{@const recs = recordingsOf(stream)}
			<div class="rounded-md border border-slate-200 p-4">
				<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
					<h3 class="font-semibold text-slate-900">{stream.title || 'Untitled Stream'}</h3>
					<span class="text-xs text-slate-500"
						>{(selections[stream.id] ?? []).length} of {recs.length} published</span
					>
				</div>

				<div class="flex flex-col gap-2">
					{#each recs as rec, i (rec.vodPlaybackId)}
						{@const order = orderOf(stream.id, rec.vodPlaybackId)}
						{@const mp4State = mp4StateOf(rec)}
						<div
							class="flex flex-wrap items-start gap-3 rounded-md border p-3 sm:flex-nowrap {order >=
							0
								? 'border-sky-300 bg-sky-50'
								: 'border-slate-200'}"
						>
							<label class="flex shrink-0 items-center gap-2 pt-1">
								<input
									type="checkbox"
									class={checkboxClass}
									aria-label="Publish session {i + 1}"
									checked={isSelected(stream.id, rec.vodPlaybackId)}
									onchange={() => toggle(stream.id, rec.vodPlaybackId)}
								/>
								{#if order >= 0}
									<span
										class="flex h-5 w-5 items-center justify-center rounded-full bg-sky-600 text-[11px] font-bold text-white"
										>{order + 1}</span
									>
								{/if}
							</label>

							<img
								class="aspect-video w-40 shrink-0 rounded bg-slate-200 object-cover"
								src={thumbnailUrl(rec.vodPlaybackId)}
								alt="Recording {i + 1} preview"
								loading="lazy"
							/>

							<div class="min-w-0 flex-1 text-sm">
								<div class="font-medium text-slate-900">Session {i + 1}</div>
								<div class="text-slate-700">{formatDuration(rec.duration)}</div>
								<div class="text-xs text-slate-500">{formatDate(rec.createdAt)}</div>
								<div class="truncate font-mono text-[11px] text-slate-400">{rec.vodPlaybackId}</div>
								<div class="mt-2 flex flex-wrap items-center gap-2">
									{#if mp4State === 'ready'}
										<Button
											size="sm"
											icon="download"
											href={buildMp4DownloadUrl(
												rec.vodPlaybackId,
												buildRecordingFilename({
													memorialName,
													streamTitle: stream.title,
													sessionNumber: i + 1
												})
											)}
											title="Download MP4"
										>
											Download MP4
										</Button>
									{:else if mp4State === 'preparing'}
										<span
											class="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800"
											title="Mux is still generating the downloadable file — check back in a few minutes."
										>
											<Spinner size={12} />
											Preparing MP4…
										</span>
										<Button
											size="sm"
											variant="ghost"
											icon="refresh"
											loading={checkingMp4[rec.assetId]}
											onclick={() => checkMp4(stream.id, rec.assetId)}
										>
											Re-check
										</Button>
									{:else if mp4State === 'errored'}
										<span
											class="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-800"
											title="Mux could not generate a downloadable file for this recording"
										>
											MP4 unavailable
										</span>
									{:else}
										<span class="text-xs text-slate-500">MP4 status unknown</span>
									{/if}
								</div>
							</div>

							{#if order >= 0}
								<div class="flex shrink-0 flex-col gap-1">
									<button
										type="button"
										class="rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
										title="Move up"
										aria-label="Move up"
										disabled={order === 0}
										onclick={() => move(stream.id, rec.vodPlaybackId, -1)}
									>
										<AdminIcon name="arrow-up" size={14} />
									</button>
									<button
										type="button"
										class="rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
										title="Move down"
										aria-label="Move down"
										disabled={order === (selections[stream.id]?.length ?? 0) - 1}
										onclick={() => move(stream.id, rec.vodPlaybackId, 1)}
									>
										<AdminIcon name="arrow-down" size={14} />
									</button>
								</div>
							{/if}
						</div>
					{/each}
				</div>

				{#if messages[stream.id]}
					<Alert variant={messages[stream.id].type === 'error' ? 'danger' : 'success'} class="mt-3">
						{messages[stream.id].text}
					</Alert>
				{/if}

				<div class="mt-3 flex justify-end">
					<Button
						variant="primary"
						icon="save"
						onclick={() => save(stream)}
						loading={savingStreamId === stream.id}
					>
						Save published recordings
					</Button>
				</div>
			</div>
		{/each}
	{/if}
</div>
