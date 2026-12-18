<script lang="ts">
	import type { Stream } from '$lib/types/stream';
	import { Video, Eye, EyeOff, Archive, StopCircle, Copy, Check, ChevronDown, Calendar, ExternalLink, Pencil, Film, Download, Loader2 } from 'lucide-svelte';
	import { onMount, onDestroy } from 'svelte';
	import { page } from '$app/stores';
	import CameraHandoffPanel from './CameraHandoffPanel.svelte';

	let { stream, canManage, memorialId, selectable = false, isSelected = false, onToggleSelect, memorialName }: { stream: Stream; canManage: boolean; memorialId: string; selectable?: boolean; isSelected?: boolean; onToggleSelect?: (id: string) => void; memorialName?: string } = $props();

	let loading = $state(false);
	let copiedWhip = $state(false);
	let copiedRtmp = $state(false);
	let copiedStreamKey = $state(false);
	let showEditTime = $state(false);
	let editedStartTime = $state('');
	
	// Edit title state
	let showEditTitle = $state(false);
	let editedTitle = $state(stream.title);
	
	// Embed state
	let showEmbedForm = $state(false);
	let embedCode = $state(stream.embed?.code || '');
	let embedTitle = $state(stream.embed?.title || '');
	let embedPosition = $state<'above' | 'below' | 'replace'>(stream.embed?.position || 'below');
	let savingEmbed = $state(false);

	// Live stream detection
	let isStreamingLive = $state(false);
	let liveWatchUrl = $state<string | null>(null);
	let checkingLive = $state(false);
	let liveCheckInterval: NodeJS.Timeout | null = null;

	// Upload/premiere state (stream.sourceType === 'upload')
	let uploadFileInputEl: HTMLInputElement | null = $state(null);
	let uploadFileName = $state<string | null>(null);
	let uploadState = $state<'idle' | 'requesting' | 'uploading' | 'done' | 'error'>('idle');
	let uploadProgress = $state(0);
	let uploadErrorMessage = $state('');

	// Original (master) recording download, keyed by Mux asset ID. Mux prepares
	// the master asynchronously, so we request it then poll until it's ready.
	type MasterDownload = {
		status: 'requesting' | 'preparing' | 'ready' | 'errored';
		url?: string;
		error?: string;
	};
	let masterDownloads = $state<Record<string, MasterDownload>>({});
	let masterPollTimers: ReturnType<typeof setTimeout>[] = [];
	let masterPollingStopped = false;
	const MASTER_POLL_MS = 5000;

	function masterEndpoint(assetId: string) {
		return `/api/admin/memorials/${memorialId}/streams/${stream.id}/recordings/${assetId}/master`;
	}

	async function masterRequest(assetId: string, method: 'GET' | 'POST') {
		const res = await fetch(masterEndpoint(assetId), { method });
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
		return data as { status: 'none' | 'preparing' | 'ready' | 'errored'; url?: string };
	}

	function applyMasterState(assetId: string, data: { status: string; url?: string }) {
		if (data.status === 'ready' && data.url) {
			masterDownloads[assetId] = { status: 'ready', url: data.url };
		} else if (data.status === 'errored') {
			masterDownloads[assetId] = { status: 'errored', error: 'Mux failed to prepare the original file.' };
		} else {
			masterDownloads[assetId] = { status: 'preparing' };
			masterPollTimers.push(
				setTimeout(() => {
					if (!masterPollingStopped) pollMaster(assetId);
				}, MASTER_POLL_MS)
			);
		}
	}

	async function pollMaster(assetId: string) {
		try {
			applyMasterState(assetId, await masterRequest(assetId, 'GET'));
		} catch (err) {
			masterDownloads[assetId] = { status: 'errored', error: err instanceof Error ? err.message : 'Check failed' };
		}
	}

	async function prepareMaster(assetId: string) {
		masterDownloads[assetId] = { status: 'requesting' };
		try {
			applyMasterState(assetId, await masterRequest(assetId, 'POST'));
		} catch (err) {
			masterDownloads[assetId] = { status: 'errored', error: err instanceof Error ? err.message : 'Request failed' };
		}
	}

	// Single visible "Choose Video & Upload" button opens the hidden file
	// input; the upload then starts immediately once a file is picked — no
	// separate "Upload" click required.
	function openFilePicker() {
		uploadFileInputEl?.click();
	}

	function handleFileSelected(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0] || null;
		// Reset immediately so re-picking the SAME file after a failed
		// attempt still fires a `change` event (the browser otherwise treats
		// an identical selection as a no-op).
		input.value = '';
		if (file) {
			startUpload(file);
		}
	}

	async function startUpload(file: File) {
		uploadFileName = file.name;
		uploadState = 'requesting';
		uploadErrorMessage = '';
		uploadProgress = 0;

		try {
			const response = await fetch(`/api/streams/${stream.id}/upload-url`, {
				method: 'POST'
			});

			if (!response.ok) {
				const data = await response.json().catch(() => ({}));
				// SvelteKit's error() helper serializes to { message }, not { error } —
				// check both so the real server-side error surfaces instead of a generic one.
				throw new Error(data.message || data.error || 'Failed to get upload URL');
			}

			const { url } = await response.json();
			const { createUpload } = await import('@mux/upchunk');

			uploadState = 'uploading';

			const upload = createUpload({ endpoint: url, file });

			upload.on('progress', (evt) => {
				uploadProgress = Math.round(evt.detail);
			});
			upload.on('success', () => {
				uploadState = 'done';
			});
			upload.on('error', (evt) => {
				uploadState = 'error';
				uploadErrorMessage = evt.detail?.message || 'Upload failed';
			});
		} catch (error) {
			console.error('❌ [StreamCard] Upload error:', error);
			uploadState = 'error';
			uploadErrorMessage = error instanceof Error ? error.message : 'Upload failed';
		}
	}

	// Status badge styling
	const statusColor = $derived({
		ready: 'bg-green-100 text-green-800',
		scheduled: 'bg-blue-100 text-blue-800',
		live: 'bg-red-100 text-red-800 animate-pulse',
		ended: 'bg-yellow-100 text-yellow-800',
		completed: 'bg-gray-100 text-gray-800',
		error: 'bg-red-100 text-red-800'
	}[stream.status]);

	const visibilityIcon = $derived({
		public: Eye,
		hidden: EyeOff,
		archived: Archive
	}[stream.visibility || 'public']);

	async function handleStop() {
		if (!confirm('Are you sure you want to stop this stream?')) return;

		loading = true;
		try {
			const response = await fetch(`/api/streams/${stream.id}/stop`, {
				method: 'POST'
			});

			if (response.ok) {
				window.location.reload();
			} else {
				alert('Failed to stop stream');
			}
		} catch (error) {
			console.error('Error stopping stream:', error);
			alert('Failed to stop stream');
		} finally {
			loading = false;
		}
	}

	async function handleVisibilityToggle() {
		const currentVisibility = stream.visibility || 'public';
		const newVisibility =
			currentVisibility === 'public'
				? 'hidden'
				: currentVisibility === 'hidden'
					? 'archived'
					: 'public';

		loading = true;
		try {
			const response = await fetch(`/api/streams/${stream.id}/visibility`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ visibility: newVisibility })
			});

			if (response.ok) {
				window.location.reload();
			} else {
				alert('Failed to update visibility');
			}
		} catch (error) {
			console.error('Error updating visibility:', error);
			alert('Failed to update visibility');
		} finally {
			loading = false;
		}
	}

	async function copyToClipboard(text: string, type: 'whip' | 'rtmp' | 'streamKey') {
		try {
			await navigator.clipboard.writeText(text);
			if (type === 'whip') {
				copiedWhip = true;
				setTimeout(() => (copiedWhip = false), 2000);
			} else if (type === 'rtmp') {
				copiedRtmp = true;
				setTimeout(() => (copiedRtmp = false), 2000);
			} else if (type === 'streamKey') {
				copiedStreamKey = true;
				setTimeout(() => (copiedStreamKey = false), 2000);
			}
		} catch (error) {
			console.error('Failed to copy:', error);
		}
	}


	function openEditTime() {
		// Format existing time for datetime-local input
		if (stream.scheduledStartTime) {
			const date = new Date(stream.scheduledStartTime);
			// Format as YYYY-MM-DDTHH:MM for datetime-local input
			const year = date.getFullYear();
			const month = String(date.getMonth() + 1).padStart(2, '0');
			const day = String(date.getDate()).padStart(2, '0');
			const hours = String(date.getHours()).padStart(2, '0');
			const minutes = String(date.getMinutes()).padStart(2, '0');
			editedStartTime = `${year}-${month}-${day}T${hours}:${minutes}`;
		}
		showEditTime = true;
	}

	function openEditTitle() {
		console.log('✏️ [StreamCard] openEditTitle called for stream:', stream.id);
		console.log('✏️ [StreamCard] Current title:', stream.title);
		editedTitle = stream.title;
		showEditTitle = true;
		console.log('✏️ [StreamCard] showEditTitle set to:', showEditTitle);
	}

	async function handleUpdateTitle() {
		if (!editedTitle || !editedTitle.trim()) {
			alert('Please enter a title');
			return;
		}

		loading = true;
		try {
			const response = await fetch(`/api/streams/${stream.id}/title`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: editedTitle.trim()
				})
			});

			if (response.ok) {
				showEditTitle = false;
				window.location.reload();
			} else {
				const data = await response.json();
				alert(`Failed to update title: ${data.message || data.error || 'Unknown error'}`);
			}
		} catch (error) {
			console.error('Error updating title:', error);
			alert('Failed to update title');
		} finally {
			loading = false;
		}
	}

	async function handleUpdateTime() {
		if (!editedStartTime) {
			alert('Please select a date and time');
			return;
		}

		loading = true;
		try {
			const response = await fetch(`/api/streams/${stream.id}/schedule`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					scheduledStartTime: new Date(editedStartTime).toISOString()
				})
			});

			if (response.ok) {
				showEditTime = false;
				window.location.reload();
			} else {
				const data = await response.json();
				alert(`Failed to update time: ${data.message || data.error || 'Unknown error'}`);
			}
		} catch (error) {
			console.error('Error updating time:', error);
			alert('Failed to update time');
		} finally {
			loading = false;
		}
	}

	async function handleClearTime() {
		if (!confirm('Clear the scheduled start time for this stream?')) return;

		loading = true;
		try {
			const response = await fetch(`/api/streams/${stream.id}/schedule`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ scheduledStartTime: null })
			});

			if (response.ok) {
				showEditTime = false;
				window.location.reload();
			} else {
				const data = await response.json();
				alert(`Failed to clear schedule: ${data.message || data.error || 'Unknown error'}`);
			}
		} catch (error) {
			console.error('Error clearing schedule:', error);
			alert('Failed to clear schedule');
		} finally {
			loading = false;
		}
	}

	async function checkIfLive() {
		if (checkingLive) return; // Prevent overlapping checks
		
		checkingLive = true;
		try {
			const response = await fetch(`/api/streams/${stream.id}/check-live`);
			if (response.ok) {
				const data = await response.json();
				isStreamingLive = data.isLive;
				liveWatchUrl = data.watchUrl || null;
				
				if (data.isLive) {
					console.log('🔴 [StreamCard] Stream is LIVE!', stream.id);
				} else {
					console.log('📴 [StreamCard] Stream is NOT live', stream.id);
				}
			}
		} catch (error) {
			console.error('❌ [StreamCard] Error checking if live:', error);
		} finally {
			checkingLive = false;
		}
	}

	function openStream() {
		if (liveWatchUrl) {
			window.open(liveWatchUrl, '_blank');
		}
	}

	// Check if stream is live on mount and periodically
	onMount(() => {
		// Check if stream has Mux credentials (ready for streaming)
		if (stream.mux?.liveStreamId) {
			checkIfLive(); // Initial check
			
			// Check every 15 seconds
			liveCheckInterval = setInterval(checkIfLive, 15000);
		}
	});

	onDestroy(() => {
		masterPollingStopped = true;
		masterPollTimers.forEach(clearTimeout);
		if (liveCheckInterval) {
			clearInterval(liveCheckInterval);
		}
	});

	// Embed management functions
	function openEmbedForm() {
		embedCode = stream.embed?.code || '';
		embedTitle = stream.embed?.title || '';
		embedPosition = stream.embed?.position || 'below';
		showEmbedForm = true;
	}

	async function handleSaveEmbed() {
		if (!embedCode.trim()) {
			alert('Please enter an embed code');
			return;
		}

		savingEmbed = true;
		try {
			const response = await fetch(`/api/streams/${stream.id}/embed`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					code: embedCode.trim(),
					title: embedTitle.trim() || undefined,
					position: embedPosition
				})
			});

			if (response.ok) {
				showEmbedForm = false;
				console.log('📹 [StreamCard] Embed saved successfully');
				window.location.reload();
			} else {
				const data = await response.json();
				alert(`Failed to save embed: ${data.message || 'Unknown error'}`);
			}
		} catch (error) {
			console.error('❌ [StreamCard] Error saving embed:', error);
			alert('Failed to save embed');
		} finally {
			savingEmbed = false;
		}
	}

	async function handleRemoveEmbed() {
		if (!confirm('Are you sure you want to remove this embed?')) return;

		savingEmbed = true;
		try {
			const response = await fetch(`/api/streams/${stream.id}/embed`, {
				method: 'DELETE'
			});

			if (response.ok) {
				console.log('🗑️ [StreamCard] Embed removed successfully');
				window.location.reload();
			} else {
				const data = await response.json();
				alert(`Failed to remove embed: ${data.message || 'Unknown error'}`);
			}
		} catch (error) {
			console.error('❌ [StreamCard] Error removing embed:', error);
			alert('Failed to remove embed');
		} finally {
			savingEmbed = false;
		}
	}
</script>

{#snippet masterDownloadButton(assetId: string | undefined)}
	{#if canManage && assetId}
		{@const master = masterDownloads[assetId]}
		<div class="mt-2 flex flex-wrap items-center gap-2">
			{#if master?.status === 'ready' && master.url}
				<a
					href={master.url}
					download
					class="inline-flex items-center gap-1.5 rounded-md bg-green-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-green-800"
				>
					<Download class="h-3.5 w-3.5" />
					Download Original
				</a>
				<span class="text-xs text-green-700">Link expires in about 24 hours.</span>
			{:else if master?.status === 'requesting' || master?.status === 'preparing'}
				<span class="inline-flex items-center gap-1.5 rounded-md bg-green-200 px-3 py-1.5 text-xs font-medium text-green-900">
					<Loader2 class="h-3.5 w-3.5 animate-spin" />
					{master.status === 'requesting' ? 'Requesting…' : 'Preparing original file…'}
				</span>
				{#if master.status === 'preparing'}
					<span class="text-xs text-green-700">Can take several minutes for long recordings. Keep this page open.</span>
				{/if}
			{:else}
				<button
					type="button"
					onclick={() => prepareMaster(assetId)}
					class="inline-flex items-center gap-1.5 rounded-md border border-green-700 bg-white px-3 py-1.5 text-xs font-medium text-green-800 transition-colors hover:bg-green-50"
				>
					<Download class="h-3.5 w-3.5" />
					{master?.status === 'errored' ? 'Try Again' : 'Prepare Original Download'}
				</button>
				{#if master?.status === 'errored'}
					<span class="text-xs text-red-700">{master.error}</span>
				{/if}
			{/if}
		</div>
	{/if}
{/snippet}

<div
	class="overflow-hidden rounded-2xl border transition-all duration-300 hover:shadow-xl {isSelected ? 'border-blue-500 shadow-xl bg-blue-50' : 'border-gray-200 bg-white shadow-lg'}"
>
	<!-- Header -->
	<div class="border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white px-6 py-4">
		<div class="flex items-start justify-between">
			<div class="flex items-start gap-3 flex-1">
				{#if selectable}
					<input
						type="checkbox"
						checked={isSelected}
						onclick={(e) => {
							e.stopPropagation();
							onToggleSelect?.(stream.id);
						}}
						class="mt-1 h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500 cursor-pointer"
					/>
				{/if}
				<div class="flex-1">
					<div class="flex items-center gap-3">
						<h2 class="text-xl font-semibold text-gray-900">{stream.title}</h2>
					<span class="rounded-full px-3 py-1 text-xs font-medium {statusColor}">
						{stream.status.toUpperCase()}
					</span>
					</div>
					{#if memorialName}
						<a
							href="/admin/services/memorials/{memorialId}"
							class="mt-1 text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline"
							onclick={(e) => e.stopPropagation()}
						>
							🕊️ {memorialName}
						</a>
					{/if}
				{#if stream.description}
					<p class="mt-1 text-sm text-gray-600">{stream.description}</p>
				{/if}
				{#if stream.scheduledStartTime}
					<p class="mt-2 text-xs text-gray-500">
						Scheduled: {new Date(stream.scheduledStartTime).toLocaleString()}
					</p>
				{:else if canManage}
					<p class="mt-2 text-xs italic text-gray-400">Not scheduled yet</p>
				{/if}
				<p class="mt-1 text-xs text-gray-500">
					Created {new Date(stream.createdAt).toLocaleDateString()}
				</p>
				</div>
			</div>

			{#if canManage}
				<div class="flex items-center gap-2">
					<svelte:component
						this={visibilityIcon}
						class="h-5 w-5 {(stream.visibility || 'public') === 'public'
							? 'text-green-600'
							: 'text-gray-400'}"
					/>
				</div>
			{/if}
		</div>
	</div>

	<!-- Body -->
	<div class="p-6">
		<div class="space-y-4">
			<!-- OBS Streaming Credentials - Mux Platform (NEW) or Cloudflare (Legacy) -->
			{#if stream.mux?.rtmpUrl && stream.mux?.streamKey}
				<!-- MUX CREDENTIALS -->
				<div class="rounded-lg border-2 border-purple-200 bg-gradient-to-r from-purple-50 to-indigo-50 p-5">
					<h3 class="mb-4 flex items-center gap-2 text-base font-semibold text-purple-900">
						<Video class="h-5 w-5" />
						OBS Streaming Setup (Mux Platform)
					</h3>
					
					<p class="mb-4 text-sm text-purple-800">
						Use these credentials in OBS Studio to stream to this memorial service:
					</p>
					
					<div class="space-y-3">
						<div>
							<label class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-purple-800">RTMP Server URL</label>
							<div class="flex items-center gap-2">
								<code class="flex-1 rounded-lg bg-white px-4 py-3 text-sm text-purple-900 border border-purple-200 font-mono break-all">
									{stream.mux.rtmpUrl}
								</code>
								<button
									onclick={() => copyToClipboard(stream.mux!.rtmpUrl!, 'rtmp')}
									class="flex items-center gap-1.5 rounded-lg bg-purple-600 px-4 py-3 text-sm font-medium text-white transition-all hover:bg-purple-700 hover:shadow-md"
									title="Copy RTMP URL"
								>
									{#if copiedRtmp}
										<Check class="h-4 w-4" />
										<span>Copied!</span>
									{:else}
										<Copy class="h-4 w-4" />
										<span>Copy</span>
									{/if}
								</button>
							</div>
						</div>

						<div>
							<label class="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-purple-800">Stream Key</label>
							<div class="flex items-center gap-2">
								<code class="flex-1 rounded-lg bg-white px-4 py-3 text-sm text-purple-900 border border-purple-200 font-mono break-all">
									{stream.mux.streamKey}
								</code>
								<button
									onclick={() => copyToClipboard(stream.mux!.streamKey!, 'streamKey')}
									class="flex items-center gap-1.5 rounded-lg bg-purple-600 px-4 py-3 text-sm font-medium text-white transition-all hover:bg-purple-700 hover:shadow-md"
									title="Copy Stream Key"
								>
									{#if copiedStreamKey}
										<Check class="h-4 w-4" />
										<span>Copied!</span>
									{:else}
										<Copy class="h-4 w-4" />
										<span>Copy</span>
									{/if}
								</button>
							</div>
						</div>
					</div>
				</div>
			{/if}
			
			{#if stream.mux?.rtmpUrl}

					<div class="mt-4 rounded-lg bg-white border border-green-200 p-4">
						<p class="mb-2 text-sm font-semibold text-green-900">📋 Setup Instructions:</p>
						<ol class="space-y-1.5 text-sm text-green-800">
							<li class="flex gap-2">
								<span class="font-semibold">1.</span>
								<span>Open OBS Studio on your computer</span>
							</li>
							<li class="flex gap-2">
								<span class="font-semibold">2.</span>
								<span>Go to <strong>Settings → Stream</strong></span>
							</li>
							<li class="flex gap-2">
								<span class="font-semibold">3.</span>
								<span>Set Service to <strong>"Custom"</strong></span>
							</li>
							<li class="flex gap-2">
								<span class="font-semibold">4.</span>
								<span>Paste the RTMP Server URL above</span>
							</li>
							<li class="flex gap-2">
								<span class="font-semibold">5.</span>
								<span>Paste the Stream Key above</span>
							</li>
							<li class="flex gap-2">
								<span class="font-semibold">6.</span>
								<span>Click <strong>"Start Streaming"</strong> when ready</span>
							</li>
						</ol>
					</div>

					<p class="mt-4 text-xs text-green-700 italic">
						💡 These credentials are permanent and will work anytime you're ready to stream.
					</p>
			{/if}

			<!-- Camera hard handoff (encoder ⇄ phone on the same stream key) -->
			{#if canManage && stream.sourceType !== 'upload' && stream.mux?.liveStreamId && stream.mux?.rtmpUrl && stream.mux?.streamKey}
				<CameraHandoffPanel
					streamId={stream.id}
					streamTitle={stream.title}
					rtmpUrl={stream.mux.rtmpUrl}
					streamKey={stream.mux.streamKey}
				/>
			{/if}

			<!-- Upload/Premiere flow -->
			{#if stream.sourceType === 'upload'}
				<div class="rounded-lg border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-5">
					<h3 class="mb-3 flex items-center gap-2 text-base font-semibold text-amber-900">
						<Video class="h-5 w-5" />
						Premiere Video
					</h3>

					{#if stream.mux?.vodPlaybackId}
						<p class="text-sm text-green-800">
							✅ Video uploaded and ready. It will premiere for visitors at the scheduled
							start time{#if stream.mux?.duration} ({Math.floor(stream.mux.duration / 60)}m {Math.floor(stream.mux.duration % 60)}s){/if}.
						</p>
					{:else if stream.mux?.uploadStatus === 'asset_created'}
						<p class="text-sm text-amber-800">
							⏳ Video uploaded — Mux is still processing it. This can take a few minutes for
							longer videos. Refresh this page to check again.
						</p>
					{:else if uploadState === 'uploading'}
						<p class="mb-2 text-sm text-amber-800">Uploading… do not close this tab.</p>
						<div class="h-2 w-full overflow-hidden rounded-full bg-amber-200">
							<div
								class="h-full rounded-full bg-amber-600 transition-all"
								style="width: {uploadProgress}%"
							></div>
						</div>
						<p class="mt-1 text-xs text-amber-700">{uploadProgress}%</p>
					{:else if uploadState === 'done'}
						<p class="text-sm text-amber-800">
							⏳ Upload complete — waiting for Mux to finish processing. Refresh this page to
							check again.
						</p>
					{:else}
						<p class="mb-3 text-sm text-amber-800">
							Upload the video file for this premiere. It stays private until it goes live at
							the scheduled start time.
						</p>
						{#if uploadState === 'error'}
							<p class="mb-2 text-sm text-red-700">
								⚠️ {uploadErrorMessage}
								{#if uploadFileName}({uploadFileName}){/if}
							</p>
						{/if}
						<!-- Hidden file input, triggered by the single visible button below;
						     the upload starts immediately as soon as a file is chosen. -->
						<input
							bind:this={uploadFileInputEl}
							type="file"
							accept="video/*"
							onchange={handleFileSelected}
							disabled={uploadState === 'requesting'}
							class="hidden"
						/>
						<button
							onclick={openFilePicker}
							disabled={uploadState === 'requesting'}
							class="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
						>
							{uploadState === 'requesting'
								? 'Starting…'
								: uploadState === 'error'
									? 'Try Again'
									: 'Choose Video & Upload'}
						</button>
					{/if}
				</div>
			{/if}

	
			<!-- Status Info (RTMP streams only — upload/premiere streams show their own
			     "Premiere Video" card above, which already covers ready/processing state) -->
			{#if stream.sourceType !== 'upload'}
			{#if stream.status === 'live'}
				<div class="rounded-lg bg-red-50 p-4">
					<p class="text-sm text-red-800">
						 <strong>Live Now</strong> - Stream is currently broadcasting
					</p>
				</div>
			{:else if stream.status === 'completed' || stream.mux?.recordingReady}
				<div class="rounded-lg bg-green-50 p-4">
					<p class="text-sm font-semibold text-green-800">
						📼 {stream.mux?.recordings?.length && stream.mux.recordings.length > 1 ? `${stream.mux.recordings.length} Recordings Available` : 'Recording Available'}
					</p>
					{#if stream.mux?.recordings?.length}
						<div class="mt-2 space-y-2">
							{#each stream.mux.recordings as recording, i}
								<div class="rounded bg-green-100 p-2 text-xs text-green-700">
									<p>
										<strong>Session {i + 1}:</strong>
										<code class="bg-green-200 px-1 rounded">{recording.vodPlaybackId}</code>
										{#if recording.duration}
											— {Math.floor(recording.duration / 60)}m {Math.floor(recording.duration % 60)}s
										{/if}
									</p>
									{@render masterDownloadButton(recording.assetId)}
								</div>
							{/each}
						</div>
					{:else if stream.mux?.vodPlaybackId}
						<div class="mt-2 text-xs text-green-700">
							<p><strong>VOD Playback ID:</strong> <code class="bg-green-100 px-1 rounded">{stream.mux.vodPlaybackId}</code></p>
							{#if stream.mux?.duration}
								<p class="mt-1"><strong>Duration:</strong> {Math.floor(stream.mux.duration / 60)}m {Math.floor(stream.mux.duration % 60)}s</p>
							{/if}
							{@render masterDownloadButton(stream.mux.assetId)}
						</div>
					{/if}
				</div>
			{:else if stream.status === 'ended'}
				<div class="rounded-lg bg-yellow-50 p-4">
					<p class="text-sm text-yellow-800">
						 <strong>⏳ Processing Recording</strong> - Stream ended, recording is being prepared...
					</p>
				</div>
			{/if}
			{/if}
		</div>
	</div>

	<!-- Footer Actions -->
	{#if canManage}
		<div class="border-t border-gray-100 bg-gray-50 px-6 py-4">
			<div class="flex flex-wrap gap-3">
				{#if isStreamingLive && liveWatchUrl}
					<button
						onclick={openStream}
						class="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
					>
						<ExternalLink class="h-4 w-4" />
						Open Stream
					</button>
				{/if}

				{#if stream.status === 'live'}
					<button
						onclick={handleStop}
						disabled={loading}
						class="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50"
					>
						<StopCircle class="h-4 w-4" />
						Stop Stream
					</button>
				{/if}

				<button
					onclick={openEditTitle}
					disabled={loading}
					class="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-50"
				>
					<Pencil class="h-4 w-4" />
					Edit Title
				</button>

				<button
					onclick={openEditTime}
					disabled={loading}
					class="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-50"
				>
					<Calendar class="h-4 w-4" />
					{stream.scheduledStartTime ? 'Edit Start Time' : 'Set Start Time'}
				</button>
				{#if (stream.visibility || 'public') !== 'archived'}
					<button
						onclick={handleVisibilityToggle}
						disabled={loading}
						class="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-50"
					>
						<svelte:component this={visibilityIcon} class="h-4 w-4" />
						{(stream.visibility || 'public') === 'public' ? 'Hide' : (stream.visibility || 'public') === 'hidden' ? 'Archive' : 'Show'}
					</button>
				{/if}

				<!-- Chat is now managed at the memorial level (see the admin memorial page's
				     "Chat Moderation" section), not per-stream. -->

				<!-- Embed Button -->
				<button
					onclick={openEmbedForm}
					disabled={savingEmbed}
					class="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 {stream.embed ? 'border border-purple-300 bg-purple-50 text-purple-700 hover:bg-purple-100' : 'border border-gray-300 bg-gray-50 text-gray-700 hover:bg-gray-100'}"
					title="{stream.embed ? 'Edit' : 'Add'} video embed"
				>
					<Film class="h-4 w-4" />
					{stream.embed ? 'Edit Embed' : 'Add Embed'}
				</button>
			</div>

			<!-- Active Embed Display -->
			{#if stream.embed}
				<div class="mt-3 rounded-lg border border-purple-200 bg-purple-50 p-3">
					<div class="flex items-center justify-between">
						<div class="flex items-center gap-2">
							<Film class="h-4 w-4 text-purple-600" />
							<span class="text-sm font-medium text-purple-800">
								{stream.embed.title || 'Video Embed'} 
								<span class="text-purple-600">({stream.embed.position === 'above' ? '↑ Above' : stream.embed.position === 'below' ? '↓ Below' : '⟷ Replaces'} video)</span>
							</span>
						</div>
						<button
							onclick={handleRemoveEmbed}
							disabled={savingEmbed}
							class="text-xs text-red-600 hover:text-red-800 hover:underline disabled:opacity-50"
						>
							Remove
						</button>
					</div>
				</div>
			{/if}
		</div>
	{/if}
</div>

<!-- Edit Start Time Modal -->
{#if showEditTime}
	<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black bg-opacity-50" onclick={() => (showEditTime = false)}>
		<div class="w-full max-w-md rounded-lg bg-white p-6 shadow-xl" onclick={(e) => e.stopPropagation()}>
			<h3 class="mb-4 text-lg font-semibold text-gray-900">
				{stream.scheduledStartTime ? 'Edit Start Time' : 'Set Start Time'}
			</h3>
			
			<div class="mb-4">
				<label for="start-time" class="mb-2 block text-sm font-medium text-gray-700">
					Scheduled Start Time
				</label>
				<input
					id="start-time"
					type="datetime-local"
					bind:value={editedStartTime}
					class="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
				/>
				<p class="mt-1 text-xs text-gray-500">
					This drives the countdown and live swap shown on the public memorial page.
				</p>
			</div>

			<div class="flex gap-3">
				<button
					onclick={handleUpdateTime}
					disabled={loading}
					class="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
				>
					{loading ? 'Saving...' : 'Save'}
				</button>
				<button
					onclick={() => (showEditTime = false)}
					disabled={loading}
					class="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-50"
				>
					Cancel
				</button>
			</div>
			{#if stream.scheduledStartTime}
				<button
					onclick={handleClearTime}
					disabled={loading}
					class="mt-3 w-full rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
				>
					Clear Schedule
				</button>
			{/if}
		</div>
	</div>
{/if}

<!-- Edit Title Modal -->
{#if showEditTitle}
	<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black bg-opacity-50" onclick={() => (showEditTitle = false)}>
		<div class="w-full max-w-md rounded-lg bg-white p-6 shadow-xl" onclick={(e) => e.stopPropagation()}>
			<h3 class="mb-4 text-lg font-semibold text-gray-900">Edit Stream Title</h3>
			
			<div class="mb-4">
				<label for="stream-title" class="mb-2 block text-sm font-medium text-gray-700">
					Stream Title
				</label>
				<input
					id="stream-title"
					type="text"
					bind:value={editedTitle}
					placeholder="e.g., Celebration of Life"
					maxlength="200"
					class="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
				/>
				<p class="mt-1 text-xs text-gray-500">This title appears on the memorial page placeholder card</p>
			</div>

			<div class="flex gap-3">
				<button
					onclick={handleUpdateTitle}
					disabled={loading || !editedTitle?.trim()}
					class="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
				>
					{loading ? 'Updating...' : 'Update Title'}
				</button>
				<button
					onclick={() => (showEditTitle = false)}
					disabled={loading}
					class="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-50"
				>
					Cancel
				</button>
			</div>
		</div>
	</div>
{/if}

<!-- Embed Modal -->
{#if showEmbedForm}
	<div class="fixed inset-0 z-[200] flex items-center justify-center bg-black bg-opacity-50" onclick={() => (showEmbedForm = false)}>
		<div class="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl" onclick={(e) => e.stopPropagation()}>
			<h3 class="mb-4 text-lg font-semibold text-gray-900">
				<Film class="inline h-5 w-5 mr-2 text-purple-600" />
				{stream.embed ? 'Edit Video Embed' : 'Add Video Embed'}
			</h3>
			
			<p class="mb-4 text-sm text-gray-600">
				Add an external video embed (YouTube, Vimeo, etc.) that will appear above or below this stream's video player.
			</p>
			
			<div class="space-y-4">
				<div>
					<label for="embed-title-input" class="mb-2 block text-sm font-medium text-gray-700">
						Title (optional)
					</label>
					<input
						id="embed-title-input"
						type="text"
						bind:value={embedTitle}
						placeholder="e.g., Funeral Service Recording"
						maxlength="200"
						class="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
					/>
				</div>

				<div>
					<label for="embed-code-input" class="mb-2 block text-sm font-medium text-gray-700">
						Embed Code *
					</label>
					<textarea
						id="embed-code-input"
						bind:value={embedCode}
						placeholder='Paste iframe embed code, e.g.:
<iframe src="https://www.youtube.com/embed/..." ...></iframe>
or
<iframe src="https://player.vimeo.com/video/..." ...></iframe>'
						rows="5"
						class="w-full rounded-lg border border-gray-300 px-4 py-2 font-mono text-sm focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
					></textarea>
				</div>

				<div>
					<label class="mb-2 block text-sm font-medium text-gray-700">
						Position
					</label>
					<div class="flex flex-wrap gap-4">
						<label class="flex items-center gap-2 cursor-pointer">
							<input
								type="radio"
								name="embed-position"
								value="above"
								checked={embedPosition === 'above'}
								onchange={() => embedPosition = 'above'}
								class="h-4 w-4 text-purple-600 focus:ring-purple-500"
							/>
							<span class="text-sm text-gray-700">↑ Above video</span>
						</label>
						<label class="flex items-center gap-2 cursor-pointer">
							<input
								type="radio"
								name="embed-position"
								value="below"
								checked={embedPosition === 'below'}
								onchange={() => embedPosition = 'below'}
								class="h-4 w-4 text-purple-600 focus:ring-purple-500"
							/>
							<span class="text-sm text-gray-700">↓ Below video</span>
						</label>
						<label class="flex items-center gap-2 cursor-pointer">
							<input
								type="radio"
								name="embed-position"
								value="replace"
								checked={embedPosition === 'replace'}
								onchange={() => embedPosition = 'replace'}
								class="h-4 w-4 text-purple-600 focus:ring-purple-500"
							/>
							<span class="text-sm text-gray-700">⟷ Replace stream</span>
						</label>
					</div>
					<p class="mt-1 text-xs text-gray-500">
						"Replace stream" shows the embed instead of the video player.
					</p>
				</div>
			</div>

			<div class="mt-6 flex gap-3">
				<button
					onclick={handleSaveEmbed}
					disabled={savingEmbed || !embedCode.trim()}
					class="flex-1 rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-purple-700 disabled:opacity-50"
				>
					{savingEmbed ? 'Saving...' : 'Save Embed'}
				</button>
				<button
					onclick={() => (showEmbedForm = false)}
					disabled={savingEmbed}
					class="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-50"
				>
					Cancel
				</button>
			</div>
		</div>
	</div>
{/if}
