<!--
SLIDESHOW MAKER

Photos in, MP4 out: seconds per photo, a 1–3 s crossfade, blurred-fill
framing, fade from/to black and optional music. Rendering runs entirely in
the browser (WebCodecs); nothing is uploaded unless "Attach" is used.
-->
<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { flip } from 'svelte/animate';
	import { dndzone } from 'svelte-dnd-action';
	import AdminPage from '$lib/components/admin/AdminPage.svelte';
	import {
		AdminIcon,
		Alert,
		Button,
		Card,
		ConfirmDialog,
		Field,
		SectionHeader,
		Spinner,
		inputClass
	} from '$lib/components/admin/ui';
	import { adminToast } from '$lib/stores/adminToast';
	import {
		formatDuration,
		MAX_FADE_SECONDS,
		MIN_FADE_SECONDS,
		validateTimeline
	} from '$lib/slideshow-maker/timeline';
	import { slideshowFileName, sortByName } from '$lib/slideshow-maker/files';
	import { preparePhoto } from '$lib/slideshow-maker/decode';
	import type { RenderProgress } from '$lib/slideshow-maker/render';

	let { data } = $props();

	interface Photo {
		id: string;
		name: string;
		file: File | null;
		thumbnail: string | null;
		error: string | null;
	}

	const LONG_VIDEO_WARNING_SECONDS = 30 * 60;

	let photos = $state<Photo[]>([]);
	let photoSeconds = $state(6);
	let fadeSeconds = $state(3);
	let title = $state(data.memorial ? `${data.memorial.lovedOneName} Slideshow` : '');
	let music = $state<File | null>(null);
	let musicVolume = $state(80);
	let dragOver = $state(false);
	let confirmClear = $state(false);

	let support = $state<{ video: boolean; audio: boolean } | null>(null);

	let rendering = $state(false);
	let progress = $state<RenderProgress | null>(null);
	let startedAt = $state(0);
	let elapsed = $state(0);
	let renderError = $state<string | null>(null);
	let abort: AbortController | null = null;

	let result = $state<{ url: string; blob: Blob; seconds: number; renderSeconds: number } | null>(
		null
	);

	let attachState = $state<'idle' | 'uploading' | 'linking' | 'done' | 'error'>('idle');
	let uploadPercent = $state(0);
	let attachError = $state<string | null>(null);

	let fileInput: HTMLInputElement | undefined = $state();
	let musicInput: HTMLInputElement | undefined = $state();

	const readyPhotos = $derived(photos.filter((p) => p.file && !p.error));
	const preparing = $derived(photos.some((p) => !p.file && !p.error));
	const settingsError = $derived(
		validateTimeline({ count: Math.max(1, readyPhotos.length), photoSeconds, fadeSeconds })
	);
	const totalSeconds = $derived(readyPhotos.length * photoSeconds);
	const canRender = $derived(
		!!support?.video &&
			readyPhotos.length > 0 &&
			!preparing &&
			!settingsError &&
			!rendering &&
			(!music || !!support?.audio)
	);
	const percent = $derived(
		progress && progress.totalFrames > 0
			? Math.round((progress.frame / progress.totalFrames) * 100)
			: 0
	);
	const fileName = $derived(slideshowFileName(title));

	let tick: ReturnType<typeof setInterval> | null = null;

	onMount(async () => {
		const { supportCheck } = await import('$lib/slideshow-maker/render');
		support = await supportCheck();
	});

	onDestroy(() => {
		abort?.abort();
		if (tick) clearInterval(tick);
		for (const p of photos) if (p.thumbnail) URL.revokeObjectURL(p.thumbnail);
		if (result) URL.revokeObjectURL(result.url);
	});

	// Leaving mid-render loses the video: ask first (in-app navigation).
	let pendingNav = $state<URL | null>(null);
	beforeNavigate((nav) => {
		if (!rendering || !nav.to || nav.type === 'leave') return;
		nav.cancel();
		pendingNav = nav.to.url;
	});

	function leaveAnyway() {
		const to = pendingNav;
		pendingNav = null;
		abort?.abort();
		rendering = false;
		if (to) void goto(to);
	}

	function addFiles(list: FileList | File[] | null) {
		if (!list) return;
		const added: Photo[] = [];
		for (const file of Array.from(list)) {
			if (!/^image\//.test(file.type) && !/\.(heic|heif)$/i.test(file.name)) continue;
			added.push({
				id: crypto.randomUUID(),
				name: file.name,
				file: null,
				thumbnail: null,
				error: null
			});
			const id = added[added.length - 1].id;
			preparePhoto(file)
				.then(({ file: usable, thumbnail }) => {
					photos = photos.map((p) => (p.id === id ? { ...p, file: usable, thumbnail } : p));
				})
				.catch((err) => {
					photos = photos.map((p) => (p.id === id ? { ...p, error: (err as Error).message } : p));
				});
		}
		if (added.length === 0) {
			adminToast.error('No photos found — add JPG, PNG, WebP or HEIC files');
			return;
		}
		photos = [...photos, ...added];
		clearResult();
	}

	function removePhoto(id: string) {
		const p = photos.find((x) => x.id === id);
		if (p?.thumbnail) URL.revokeObjectURL(p.thumbnail);
		photos = photos.filter((x) => x.id !== id);
		clearResult();
	}

	function clearAll() {
		for (const p of photos) if (p.thumbnail) URL.revokeObjectURL(p.thumbnail);
		photos = [];
		confirmClear = false;
		clearResult();
	}

	function clearResult() {
		if (result) URL.revokeObjectURL(result.url);
		result = null;
		attachState = 'idle';
		attachError = null;
		renderError = null;
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		dragOver = false;
		// Ignore drops coming from reordering thumbnails.
		if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
	}

	async function createVideo() {
		if (!canRender) return;
		clearResult();
		rendering = true;
		progress = null;
		abort = new AbortController();
		startedAt = Date.now();
		elapsed = 0;
		tick = setInterval(() => (elapsed = (Date.now() - startedAt) / 1000), 500);
		try {
			const { renderSlideshow } = await import('$lib/slideshow-maker/render');
			const out = await renderSlideshow({
				photos: readyPhotos.map((p) => p.file!),
				photoSeconds,
				fadeSeconds,
				music: music ? { file: music, volume: musicVolume / 100 } : null,
				onProgress: (p) => (progress = p),
				signal: abort.signal
			});
			result = {
				url: URL.createObjectURL(out.blob),
				blob: out.blob,
				seconds: out.seconds,
				renderSeconds: (Date.now() - startedAt) / 1000
			};
			adminToast.success('Slideshow ready');
		} catch (err) {
			if ((err as Error).name === 'AbortError') {
				adminToast.info('Rendering cancelled');
			} else {
				console.error('Slideshow render failed:', err);
				renderError = (err as Error).message || 'Rendering failed';
			}
		} finally {
			rendering = false;
			abort = null;
			if (tick) clearInterval(tick);
			tick = null;
		}
	}

	async function attach() {
		if (!result || !data.memorial) return;
		attachState = 'uploading';
		attachError = null;
		uploadPercent = 0;
		try {
			const res = await fetch('/api/admin/slideshows/upload', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ memorialId: data.memorial.id })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);

			const { createUpload } = await import('@mux/upchunk');
			const file = new File([result.blob], fileName, { type: 'video/mp4' });
			await new Promise<void>((resolve, reject) => {
				const upload = createUpload({ endpoint: body.uploadUrl, file });
				upload.on('progress', (evt) => (uploadPercent = Math.round(evt.detail)));
				upload.on('success', () => resolve());
				upload.on('error', (evt) => reject(new Error(evt.detail?.message || 'Upload failed')));
			});

			attachState = 'linking';
			for (let attempt = 0; attempt < 30; attempt++) {
				const r = await fetch('/api/admin/slideshows/attach', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ memorialId: data.memorial.id, uploadId: body.uploadId, title })
				});
				const rb = await r.json().catch(() => ({}));
				if (r.status === 202) {
					await new Promise((z) => setTimeout(z, 2000));
					continue;
				}
				if (!r.ok) throw new Error(rb.error || `HTTP ${r.status}`);
				attachState = 'done';
				adminToast.success('Added to Tribute Videos');
				return;
			}
			throw new Error('Mux is taking longer than expected — try Attach again in a minute');
		} catch (err) {
			attachState = 'error';
			attachError = (err as Error).message;
		}
	}

	const formatBytes = (n: number) =>
		n > 1e9 ? `${(n / 1e9).toFixed(2)} GB` : `${(n / 1e6).toFixed(1)} MB`;
</script>

<svelte:window
	onbeforeunload={(e) => {
		if (rendering) e.preventDefault();
	}}
/>

<AdminPage
	title="Slideshow Maker"
	subtitle={data.memorial
		? `For ${data.memorial.lovedOneName}`
		: 'Turn photos into a video with crossfades — made in your browser'}
	breadcrumbs={data.memorial
		? [
				{ label: 'Admin', href: '/admin' },
				{ label: 'Services' },
				{ label: 'Memorials', href: '/admin/services/memorials' },
				{
					label: data.memorial.lovedOneName,
					href: `/admin/services/memorials/${data.memorial.id}/content`
				},
				{ label: 'Slideshow Maker' }
			]
		: undefined}
>
	<div class="mx-auto flex max-w-5xl flex-col gap-6">
		{#if support && !support.video}
			<Alert variant="danger" title="This browser can't make MP4 video">
				Use a current version of Chrome, Edge or Safari on a computer.
			</Alert>
		{:else if support && !support.audio && music}
			<Alert variant="warning" title="This browser can't add music">
				Remove the music, or use Chrome, Edge or Safari.
			</Alert>
		{/if}

		<!-- Photos -->
		<Card>
			<SectionHeader title="Photos" icon="image" count={photos.length}>
				{#snippet actions()}
					{#if photos.length > 1}
						<Button
							size="sm"
							icon="sort-name"
							disabled={rendering}
							onclick={() => {
								photos = sortByName(photos);
								clearResult();
							}}
						>
							Sort by name
						</Button>
					{/if}
					{#if photos.length > 0}
						<Button
							size="sm"
							variant="ghost"
							disabled={rendering}
							onclick={() => (confirmClear = true)}
						>
							Clear all
						</Button>
					{/if}
					<Button
						size="sm"
						variant="primary"
						icon="add"
						disabled={rendering}
						onclick={() => fileInput?.click()}
					>
						Add photos
					</Button>
				{/snippet}
			</SectionHeader>

			<input
				bind:this={fileInput}
				type="file"
				multiple
				accept="image/*,.heic,.heif"
				class="hidden"
				data-testid="photo-input"
				onchange={(e) => {
					addFiles((e.currentTarget as HTMLInputElement).files);
					(e.currentTarget as HTMLInputElement).value = '';
				}}
			/>

			{#if photos.length === 0}
				<button
					type="button"
					class="flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-14 text-center transition-colors {dragOver
						? 'border-sky-400 bg-sky-50'
						: 'border-slate-300 hover:border-slate-400 hover:bg-slate-50'}"
					onclick={() => fileInput?.click()}
					ondragover={(e) => {
						e.preventDefault();
						dragOver = true;
					}}
					ondragleave={() => (dragOver = false)}
					ondrop={onDrop}
				>
					<span class="text-slate-400"><AdminIcon name="upload" size={32} /></span>
					<span class="font-medium text-slate-700">Drop photos here or click to choose</span>
					<span class="text-xs text-slate-500"
						>JPG, PNG, WebP or iPhone HEIC — as many as you like</span
					>
				</button>
			{:else}
				<div
					role="list"
					class="rounded-md {dragOver ? 'ring-2 ring-sky-300' : ''}"
					ondragover={(e) => {
						if (e.dataTransfer?.types?.includes('Files')) {
							e.preventDefault();
							dragOver = true;
						}
					}}
					ondragleave={() => (dragOver = false)}
					ondrop={onDrop}
				>
					<p class="mb-3 text-xs text-slate-500">
						Drag to reorder. Drop more files here to add them at the end.
					</p>
					<div
						class="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6"
						use:dndzone={{
							items: photos,
							flipDurationMs: 150,
							dragDisabled: rendering,
							dropTargetStyle: { outline: '2px dashed #0284c7', outlineOffset: '4px' }
						}}
						onconsider={(e) => (photos = e.detail.items)}
						onfinalize={(e) => {
							photos = e.detail.items;
							clearResult();
						}}
					>
						{#each photos as photo, i (photo.id)}
							<div
								class="group relative overflow-hidden rounded-md border bg-slate-100 {photo.error
									? 'border-red-300'
									: 'border-slate-200'}"
								animate:flip={{ duration: 150 }}
								title={photo.name}
							>
								<div class="aspect-square">
									{#if photo.thumbnail}
										<img
											src={photo.thumbnail}
											alt={photo.name}
											class="h-full w-full object-cover"
										/>
									{:else if photo.error}
										<div
											class="flex h-full flex-col items-center justify-center gap-1 p-2 text-center text-red-600"
										>
											<AdminIcon name="incomplete" size={18} />
											<span class="text-[11px] leading-tight">Couldn't read</span>
										</div>
									{:else}
										<div class="flex h-full items-center justify-center"><Spinner size={18} /></div>
									{/if}
								</div>
								<span
									class="absolute top-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white"
									>{i + 1}</span
								>
								<button
									type="button"
									class="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white opacity-80 hover:bg-red-600 hover:opacity-100"
									aria-label="Remove {photo.name}"
									disabled={rendering}
									onclick={() => removePhoto(photo.id)}
								>
									<AdminIcon name="close" size={12} />
								</button>
								<div class="truncate px-1.5 py-1 text-[11px] text-slate-600">{photo.name}</div>
							</div>
						{/each}
					</div>
					{#if photos.some((p) => p.error)}
						<p class="mt-3 text-xs text-red-600">
							Photos marked "Couldn't read" will be left out. Remove them or re-export them as JPG.
						</p>
					{/if}
				</div>
			{/if}
		</Card>

		<!-- Settings -->
		<Card class="space-y-4">
			<SectionHeader title="Settings" icon="settings-gear" />
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<Field label="Seconds per photo" id="photo-seconds" hint="Includes the fade">
					<input
						id="photo-seconds"
						type="number"
						min={fadeSeconds + 1}
						max="30"
						step="0.5"
						class={inputClass}
						bind:value={photoSeconds}
						disabled={rendering}
					/>
				</Field>
				<Field label="Fade between photos (seconds)" id="fade-seconds" hint="1 to 3 seconds">
					<input
						id="fade-seconds"
						type="number"
						min={MIN_FADE_SECONDS}
						max={MAX_FADE_SECONDS}
						step="0.5"
						class={inputClass}
						bind:value={fadeSeconds}
						disabled={rendering}
					/>
				</Field>
				<Field label="Title" id="slideshow-title" hint={fileName}>
					<input
						id="slideshow-title"
						type="text"
						class={inputClass}
						bind:value={title}
						placeholder="e.g. Mary's Celebration of Life"
						disabled={rendering}
					/>
				</Field>
			</div>

			<div class="flex flex-col gap-2">
				<span class="text-sm font-semibold text-slate-700">Music (optional)</span>
				<input
					bind:this={musicInput}
					type="file"
					accept="audio/*"
					class="hidden"
					data-testid="music-input"
					onchange={(e) => {
						music = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
						(e.currentTarget as HTMLInputElement).value = '';
						clearResult();
					}}
				/>
				<div class="flex flex-wrap items-center gap-3">
					{#if music}
						<span
							class="inline-flex items-center gap-2 rounded-md bg-slate-100 px-3 py-1.5 text-sm text-slate-700"
						>
							<AdminIcon name="music" size={14} />
							{music.name}
						</span>
						<Button
							size="sm"
							variant="ghost"
							icon="close"
							disabled={rendering}
							onclick={() => (music = null)}
						>
							Remove
						</Button>
						<label class="inline-flex items-center gap-2 text-sm text-slate-600">
							Volume
							<input type="range" min="0" max="100" bind:value={musicVolume} disabled={rendering} />
							<span class="w-10 text-right tabular-nums">{musicVolume}%</span>
						</label>
					{:else}
						<Button size="sm" icon="music" disabled={rendering} onclick={() => musicInput?.click()}>
							Add music
						</Button>
						<span class="text-xs text-slate-500"
							>MP3, M4A or WAV. Loops if short, fades out at the end.</span
						>
					{/if}
				</div>
			</div>

			{#if settingsError && readyPhotos.length > 0}
				<Alert variant="warning">{settingsError}</Alert>
			{/if}

			<div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
				<p class="text-sm text-slate-600">
					{#if readyPhotos.length > 0}
						<strong class="text-slate-900">{readyPhotos.length}</strong>
						{readyPhotos.length === 1 ? 'photo' : 'photos'} × {photoSeconds} s =
						<strong class="text-slate-900">{formatDuration(totalSeconds)}</strong>
						· 1920×1080 MP4
					{:else}
						Add photos to get started.
					{/if}
					{#if preparing}<span class="ml-2 text-slate-500">(preparing photos…)</span>{/if}
				</p>
				<Button
					variant="primary"
					icon="video"
					disabled={!canRender}
					loading={rendering}
					onclick={createVideo}
					class="min-h-11 sm:min-h-0"
				>
					Create video
				</Button>
			</div>
			{#if totalSeconds > LONG_VIDEO_WARNING_SECONDS}
				<p class="text-xs text-amber-700">
					Long video — rendering over 30 minutes needs a lot of memory. Consider splitting it.
				</p>
			{/if}
		</Card>

		<!-- Progress -->
		{#if rendering}
			<Card>
				<div class="flex flex-col gap-3">
					<div class="flex items-center justify-between text-sm">
						<span class="font-medium text-slate-800">
							{#if !progress || progress.phase === 'preparing'}
								Preparing…
							{:else if progress.phase === 'finishing'}
								Finishing the file…
							{:else}
								Rendering frame {progress.frame.toLocaleString()} of {progress.totalFrames.toLocaleString()}
							{/if}
						</span>
						<span class="text-slate-500 tabular-nums">{percent}% · {formatDuration(elapsed)}</span>
					</div>
					<div
						class="h-2 overflow-hidden rounded-full bg-slate-200"
						role="progressbar"
						aria-valuenow={percent}
						aria-valuemin={0}
						aria-valuemax={100}
					>
						<div class="h-full bg-sky-600 transition-[width]" style="width: {percent}%"></div>
					</div>
					<div>
						<Button size="sm" icon="close" onclick={() => abort?.abort()}>Cancel</Button>
					</div>
				</div>
			</Card>
		{/if}

		{#if renderError}
			<Alert variant="danger" title="Rendering failed">{renderError}</Alert>
		{/if}

		<!-- Result -->
		{#if result}
			<Card class="space-y-4">
				<SectionHeader title="Your slideshow" icon="complete" />
				<video
					src={result.url}
					controls
					class="w-full rounded-md bg-black"
					data-testid="result-video"
				>
					<track kind="captions" />
				</video>
				<p class="text-sm text-slate-600">
					{formatDuration(result.seconds)} · 1920×1080 · H.264 · 30 fps · {formatBytes(
						result.blob.size
					)}
					· made in {formatDuration(result.renderSeconds)}
				</p>
				<div class="flex flex-wrap gap-2">
					<Button variant="primary" icon="download" href={result.url} download={fileName}>
						Download MP4
					</Button>
					{#if data.memorial && data.canAttach}
						<Button
							icon="upload"
							loading={attachState === 'uploading' || attachState === 'linking'}
							disabled={attachState === 'done'}
							onclick={attach}
						>
							{attachState === 'done' ? 'Attached' : `Attach to ${data.memorial.lovedOneName}`}
						</Button>
					{/if}
					<Button variant="ghost" icon="refresh" onclick={clearResult}>Start over</Button>
				</div>

				{#if attachState === 'uploading'}
					<p class="text-sm text-slate-600">Uploading to Mux… {uploadPercent}%</p>
				{:else if attachState === 'linking'}
					<p class="text-sm text-slate-600">Adding to the memorial…</p>
				{:else if attachState === 'done' && data.memorial}
					<Alert variant="success" title="Added to Tribute Videos">
						It plays on the memorial page once Mux finishes processing (usually under a minute).
						<span class="mt-2 flex flex-wrap gap-3">
							<a
								class="font-medium underline"
								href={`/admin/services/memorials/${data.memorial.id}/content`}
							>
								Open Content tab
							</a>
							{#if data.memorial.fullSlug}
								<a
									class="font-medium underline"
									href={`/${data.memorial.fullSlug}`}
									target="_blank"
									rel="noopener noreferrer"
								>
									View memorial page
								</a>
							{/if}
						</span>
					</Alert>
				{:else if attachState === 'error'}
					<Alert variant="danger" title="Couldn't attach">{attachError}</Alert>
				{/if}
				{#if !data.memorial}
					<p class="text-xs text-slate-500">
						To add a slideshow to a memorial page, open Slideshow Maker from that memorial's Content
						tab.
					</p>
				{/if}
			</Card>
		{/if}
	</div>
</AdminPage>

<ConfirmDialog
	open={pendingNav !== null}
	title="Leave while rendering?"
	message="The slideshow is still rendering. Leaving now loses it."
	confirmLabel="Leave"
	onConfirm={leaveAnyway}
	onCancel={() => (pendingNav = null)}
/>

<ConfirmDialog
	open={confirmClear}
	title="Remove all photos?"
	message="This clears every photo from the slideshow."
	confirmLabel="Clear all"
	onConfirm={clearAll}
	onCancel={() => (confirmClear = false)}
/>
