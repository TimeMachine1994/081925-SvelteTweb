<script lang="ts">
	import { flip } from 'svelte/animate';
	import { dndzone } from 'svelte-dnd-action';
	import type { GalleryVideoItem } from '$lib/types/memorial-blocks';
	import { addGalleryItem, removeGalleryItem, moveGalleryItem } from '$lib/utils/block-utils';
	import {
		detectVideoSource,
		youTubeThumbnailUrl,
		muxThumbnailUrl,
		supportsFrameTime,
		type VideoSourceKind
	} from '$lib/utils/video-thumbnails';
	import { captureVideoFrame, VideoFrameCaptureError } from '$lib/utils/video-frame-capture';
	import { uploadGalleryImageToFirebaseStorage } from '$lib/utils/clientFirebaseStorage';
	import { AdminIcon, Badge, Button, Field, inputClass, textareaClass } from '../../ui';

	interface Recording {
		assetId?: string;
		vodPlaybackId: string;
		duration?: number;
		createdAt?: string;
	}

	interface Stream {
		id: string;
		title?: string;
		mux?: {
			recordings?: Recording[];
			vodPlaybackId?: string | null;
			publishedRecordings?: string[];
		} | null;
	}

	interface Props {
		memorialId: string;
		title?: string;
		videos: GalleryVideoItem[];
		streams?: Stream[];
		onTitleChange: (title: string) => void;
		onVideosChange: (videos: GalleryVideoItem[]) => void;
	}

	let {
		memorialId,
		title = '',
		videos,
		streams = [],
		onTitleChange,
		onVideosChange
	}: Props = $props();

	const sortedVideos = $derived([...videos].sort((a, b) => a.order - b.order));

	// Local dnd copy, same pattern as ImageGalleryEditor.
	let dndItems = $state<GalleryVideoItem[]>([]);
	$effect(() => {
		dndItems = sortedVideos;
	});

	const flipDurationMs = 200;
	let dragDisabled = $state(false);

	function handleDndConsider(e: CustomEvent<{ items: GalleryVideoItem[] }>) {
		dndItems = e.detail.items;
	}

	function handleDndFinalize(e: CustomEvent<{ items: GalleryVideoItem[] }>) {
		dndItems = e.detail.items;
		onVideosChange(dndItems.map((v, index) => ({ ...v, order: index })));
	}

	// Per-row async thumbnail derivation status, keyed by video id.
	let rowStatus = $state<Record<string, { loading: boolean; error?: string }>>({});

	function setRowStatus(id: string, status: { loading: boolean; error?: string }) {
		rowStatus = { ...rowStatus, [id]: status };
	}

	function handleAddVideo() {
		onVideosChange(
			addGalleryItem(videos, {
				id: crypto.randomUUID(),
				title: '',
				embedCode: ''
			})
		);
	}

	function handleRemove(id: string) {
		onVideosChange(removeGalleryItem(videos, id));
		const { [id]: _removed, ...rest } = rowStatus;
		rowStatus = rest;
	}

	function handleMove(id: string, direction: 'up' | 'down') {
		onVideosChange(moveGalleryItem(videos, id, direction));
	}

	function handleFieldChange(id: string, field: 'title' | 'embedCode', value: string) {
		onVideosChange(videos.map((v) => (v.id === id ? { ...v, [field]: value } : v)));
	}

	function patchVideo(id: string, patch: Partial<GalleryVideoItem>) {
		onVideosChange(videos.map((v) => (v.id === id ? { ...v, ...patch } : v)));
	}

	function sourceKindOf(video: GalleryVideoItem): VideoSourceKind {
		return detectVideoSource(video.embedCode).kind;
	}

	function sourceLabel(kind: VideoSourceKind): string {
		switch (kind) {
			case 'youtube':
				return 'YouTube';
			case 'vimeo':
				return 'Vimeo';
			case 'mux':
				return 'TributeStream recording';
			case 'file':
				return 'Video file';
			default:
				return 'Unknown source';
		}
	}

	function handleThumbnailTime(id: string, value: string) {
		const n = Number(value);
		patchVideo(id, { thumbnailTime: Number.isFinite(n) && n >= 0 ? n : 0 });
	}

	/**
	 * Derive (or re-derive) a video's thumbnail based on its detected source.
	 * Never overwrites a thumbnail the admin explicitly uploaded unless they
	 * click "Regenerate"/"Use auto thumbnail" (both call this directly).
	 */
	async function deriveThumbnail(video: GalleryVideoItem) {
		const source = detectVideoSource(video.embedCode);
		const timeSec = video.thumbnailTime ?? 1;

		if (source.kind === 'unknown' || !source.url) {
			setRowStatus(video.id, {
				loading: false,
				error: 'Could not detect a video source. Upload a thumbnail instead.'
			});
			return;
		}

		setRowStatus(video.id, { loading: true });

		try {
			if (source.kind === 'youtube' && source.id) {
				patchVideo(video.id, {
					thumbnailUrl: youTubeThumbnailUrl(source.id),
					thumbnailKind: 'derived'
				});
				setRowStatus(video.id, { loading: false });
				return;
			}

			if (source.kind === 'mux' && source.id) {
				patchVideo(video.id, {
					thumbnailUrl: muxThumbnailUrl(source.id, timeSec),
					thumbnailKind: 'derived',
					thumbnailTime: timeSec
				});
				setRowStatus(video.id, { loading: false });
				return;
			}

			if (source.kind === 'vimeo') {
				const res = await fetch(`/api/admin/video-thumbnail?url=${encodeURIComponent(source.url)}`);
				if (!res.ok) {
					throw new Error('Vimeo lookup failed');
				}
				const data = await res.json();
				patchVideo(video.id, { thumbnailUrl: data.thumbnailUrl, thumbnailKind: 'derived' });
				setRowStatus(video.id, { loading: false });
				return;
			}

			if (source.kind === 'file') {
				const blob = await captureVideoFrame(source.url, timeSec);
				const { downloadURL, storagePath } = await uploadGalleryImageToFirebaseStorage(
					blob,
					memorialId,
					undefined,
					'video-thumbnail'
				);
				patchVideo(video.id, {
					thumbnailUrl: downloadURL,
					thumbnailStoragePath: storagePath,
					thumbnailKind: 'derived',
					thumbnailTime: timeSec
				});
				setRowStatus(video.id, { loading: false });
				return;
			}
		} catch (err) {
			const message =
				err instanceof VideoFrameCaptureError
					? err.message
					: 'Could not generate a thumbnail automatically. Upload one instead.';
			setRowStatus(video.id, { loading: false, error: message });
		}
	}

	// Zero-click happy path: derive once when the embed field loses focus,
	// as long as nothing has been generated/uploaded for this row yet.
	function handleEmbedBlur(video: GalleryVideoItem) {
		if (video.embedCode.trim() && !video.thumbnailUrl) {
			deriveThumbnail(video);
		}
	}

	async function handleUploadThumbnail(video: GalleryVideoItem, e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;

		setRowStatus(video.id, { loading: true });
		try {
			const { downloadURL, storagePath } = await uploadGalleryImageToFirebaseStorage(
				file,
				memorialId,
				undefined,
				'video-thumbnail'
			);
			patchVideo(video.id, {
				thumbnailUrl: downloadURL,
				thumbnailStoragePath: storagePath,
				thumbnailKind: 'custom'
			});
			setRowStatus(video.id, { loading: false });
		} catch (err: any) {
			setRowStatus(video.id, { loading: false, error: err?.message || 'Upload failed' });
		} finally {
			input.value = '';
		}
	}

	function handleUseAutoThumbnail(video: GalleryVideoItem) {
		patchVideo(video.id, {
			thumbnailUrl: undefined,
			thumbnailKind: undefined,
			thumbnailStoragePath: undefined
		});
		deriveThumbnail({ ...video, thumbnailUrl: undefined, thumbnailKind: undefined });
	}

	// --- Add from this memorial's recordings -------------------------------

	let showRecordingPicker = $state(false);

	function recordingsOf(stream: Stream): Recording[] {
		const recs = stream.mux?.recordings ?? [];
		if (recs.length) return recs;
		if (stream.mux?.vodPlaybackId) {
			return [{ vodPlaybackId: stream.mux.vodPlaybackId }];
		}
		return [];
	}

	// Only recordings NOT already published as the main service recording,
	// so admins can't accidentally duplicate the same video on the page.
	const pickableStreams = $derived(
		streams
			.map((stream) => {
				const published = new Set(stream.mux?.publishedRecordings ?? []);
				const recordings = recordingsOf(stream).filter((r) => !published.has(r.vodPlaybackId));
				return { stream, recordings };
			})
			.filter((entry) => entry.recordings.length > 0)
	);

	function handleAddFromRecording(
		stream: Stream,
		recording: Recording,
		sessionIndex: number,
		sessionCount: number
	) {
		const label =
			sessionCount > 1 ? `${stream.title || 'Recording'} (Part ${sessionIndex + 1})` : stream.title;
		onVideosChange(
			addGalleryItem(videos, {
				id: crypto.randomUUID(),
				title: label || '',
				embedCode: `https://player.mux.com/${recording.vodPlaybackId}`,
				thumbnailUrl: muxThumbnailUrl(recording.vodPlaybackId, 1),
				thumbnailKind: 'derived',
				thumbnailTime: 1
			})
		);
		showRecordingPicker = false;
	}
</script>

<div class="flex flex-col gap-4">
	<Field label="Gallery Title (optional)" id="video-gallery-title">
		<input
			id="video-gallery-title"
			type="text"
			class={inputClass}
			value={title}
			oninput={(e) => onTitleChange((e.target as HTMLInputElement).value)}
			placeholder="e.g., Tribute Videos"
		/>
	</Field>

	{#if dndItems.length > 0}
		<p class="text-xs text-slate-500">Drag to reorder, or use the arrow buttons.</p>
		<div
			class="flex flex-col gap-3"
			use:dndzone={{
				items: dndItems,
				flipDurationMs,
				dragDisabled,
				dropTargetStyle: { outline: '2px dashed #0284c7', outlineOffset: '4px' }
			}}
			onconsider={handleDndConsider}
			onfinalize={handleDndFinalize}
		>
			{#each dndItems as video, index (video.id)}
				{@const kind = sourceKindOf(video)}
				{@const status = rowStatus[video.id]}
				<div
					class="flex flex-col gap-2 rounded-md border border-slate-200 bg-white p-3"
					animate:flip={{ duration: flipDurationMs }}
				>
					<div class="flex items-center justify-between gap-2">
						<span class="text-xs font-semibold tracking-wide text-slate-500 uppercase"
							>Video {index + 1}</span
						>
						<div class="flex gap-1">
							<button
								type="button"
								class="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
								onclick={() => handleMove(video.id, 'up')}
								disabled={index === 0}
								title="Move up"
								aria-label="Move video up"
							>
								<AdminIcon name="arrow-up" size={13} />
							</button>
							<button
								type="button"
								class="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
								onclick={() => handleMove(video.id, 'down')}
								disabled={index === dndItems.length - 1}
								title="Move down"
								aria-label="Move video down"
							>
								<AdminIcon name="arrow-down" size={13} />
							</button>
							<button
								type="button"
								class="rounded border border-slate-200 p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
								onclick={() => handleRemove(video.id)}
								title="Remove video"
								aria-label="Remove video"
							>
								<AdminIcon name="close" size={13} />
							</button>
						</div>
					</div>

					<input
						type="text"
						class={inputClass}
						aria-label="Video {index + 1} title"
						value={video.title || ''}
						oninput={(e) =>
							handleFieldChange(video.id, 'title', (e.target as HTMLInputElement).value)}
						onfocus={() => (dragDisabled = true)}
						onblur={() => (dragDisabled = false)}
						placeholder="Video title (optional)"
					/>

					<textarea
						class="{textareaClass} font-mono text-xs"
						aria-label="Video {index + 1} embed code or URL"
						value={video.embedCode}
						oninput={(e) =>
							handleFieldChange(video.id, 'embedCode', (e.target as HTMLTextAreaElement).value)}
						onfocus={() => (dragDisabled = true)}
						onblur={() => {
							dragDisabled = false;
							handleEmbedBlur(video);
						}}
						placeholder="Paste iframe embed code or video URL…"
						rows="3"
					></textarea>

					<div class="flex flex-col gap-3 sm:flex-row">
						<div class="aspect-video w-full shrink-0 overflow-hidden rounded bg-slate-100 sm:w-40">
							{#if video.thumbnailUrl}
								<img
									class="h-full w-full object-cover"
									src={video.thumbnailUrl}
									alt="Thumbnail preview"
								/>
							{:else}
								<div class="flex h-full items-center justify-center text-xs text-slate-400">
									No thumbnail yet
								</div>
							{/if}
						</div>

						<div class="flex min-w-0 flex-1 flex-col gap-2">
							<div><Badge>{sourceLabel(kind)}</Badge></div>

							{#if supportsFrameTime(kind)}
								<label class="inline-flex items-center gap-2 text-xs text-slate-600">
									Frame (sec)
									<input
										type="number"
										min="0"
										step="0.5"
										class="{inputClass} w-20 py-1 text-xs"
										value={video.thumbnailTime ?? 1}
										onfocus={() => (dragDisabled = true)}
										onblur={() => (dragDisabled = false)}
										oninput={(e) =>
											handleThumbnailTime(video.id, (e.target as HTMLInputElement).value)}
									/>
								</label>
							{/if}

							<div class="flex flex-wrap gap-2">
								<Button
									size="sm"
									icon="refresh"
									onclick={() => deriveThumbnail(video)}
									loading={status?.loading}
									disabled={kind === 'unknown'}
								>
									{status?.loading
										? 'Generating…'
										: video.thumbnailUrl
											? 'Regenerate'
											: 'Generate thumbnail'}
								</Button>

								<label
									class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
								>
									<AdminIcon name="upload" size={14} />
									Upload…
									<input
										type="file"
										accept="image/*"
										onchange={(e) => handleUploadThumbnail(video, e)}
										hidden
									/>
								</label>

								{#if video.thumbnailKind === 'custom'}
									<Button size="sm" variant="ghost" onclick={() => handleUseAutoThumbnail(video)}>
										Use auto thumbnail
									</Button>
								{/if}
							</div>

							{#if status?.error}
								<p class="text-xs text-red-600">{status.error}</p>
							{/if}
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<div class="flex flex-wrap gap-2">
		<Button size="sm" icon="add" onclick={handleAddVideo}>Add Another Video</Button>

		{#if pickableStreams.length > 0}
			<Button
				size="sm"
				icon="recordings"
				onclick={() => (showRecordingPicker = !showRecordingPicker)}
			>
				Add from this memorial's recordings
			</Button>
		{/if}
	</div>

	{#if showRecordingPicker}
		<div class="flex flex-col gap-3 rounded-md border border-slate-200 bg-slate-50 p-3">
			{#each pickableStreams as { stream, recordings } (stream.id)}
				<div>
					<div class="mb-2 text-sm font-medium text-slate-800">
						{stream.title || 'Untitled stream'}
					</div>
					<div class="flex flex-wrap gap-2">
						{#each recordings as recording, i (recording.vodPlaybackId)}
							<button
								type="button"
								class="flex w-36 flex-col gap-1 rounded-md border border-slate-200 bg-white p-1.5 text-left text-xs text-slate-700 hover:border-sky-300 hover:bg-sky-50"
								onclick={() => handleAddFromRecording(stream, recording, i, recordings.length)}
							>
								<img
									class="aspect-video w-full rounded object-cover"
									src={muxThumbnailUrl(recording.vodPlaybackId, 1)}
									alt=""
									loading="lazy"
								/>
								<span>{recordings.length > 1 ? `Session ${i + 1}` : 'Recording'}</span>
							</button>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/if}

	{#if sortedVideos.length > 0}
		<p class="text-xs text-slate-500">
			{sortedVideos.length} video{sortedVideos.length === 1 ? '' : 's'} added
		</p>
	{/if}
</div>
