<script lang="ts">
	import { onMount } from 'svelte';
	import { AdminIcon, CopyButton, Modal, QrCodePanel } from '$lib/components/admin/ui';
	import { adminToast } from '$lib/stores/adminToast';

	let { data } = $props();

	// --- State ---
	let isLive = $state(false);
	let liveDuration = $state(0);
	let activeSpeakerId = $state<string | null>(null);
	let daily: any = null; // DailyIframe instance
	let participants = $state<any[]>([]);
	let hlsUrl = $state<string | null>(null);
	let liveTimer: ReturnType<typeof setInterval> | null = null;
	let isLoading = $state(false);

	// Derived - Filter out blocked/duplicate participants
	let validParticipants = $derived(
		participants.filter((p) => {
			// Show all participants EXCEPT those with explicitly blocked tracks
			// This allows cameras to appear even if tracks haven't started yet
			// Only filter out if we know both video AND audio are blocked (duplicate sessions)
			const videoBlocked = p.videoTrack === null && !p.hasVideo && !p.local;
			const audioBlocked = p.audioTrack === null && !p.hasAudio && !p.local;

			// Keep everyone except confirmed blocked duplicates
			// (Blocked duplicates have no tracks AND aren't local admin AND are named the same as another participant)
			return !(
				videoBlocked &&
				audioBlocked &&
				participants.filter((other) => other.name === p.name).length > 1
			);
		})
	);
	let participantCount = $derived(validParticipants.length);

	// Program monitor video element
	let programVideoEl: HTMLVideoElement;

	// Debug state
	let showDebug = $state(false);
	let debugLogs = $state<string[]>([]);

	// QR Code modal state
	let showQRModal = $state(false);
	let cameraJoinUrl = $state<string | null>(null);
	let cameraLabel = $state<string>('');

	function debugLog(message: string, data?: any) {
		const timestamp = new Date().toLocaleTimeString();
		const logEntry = data
			? `[${timestamp}] ${message}: ${JSON.stringify(data, null, 2)}`
			: `[${timestamp}] ${message}`;
		debugLogs = [...debugLogs.slice(-50), logEntry]; // Keep last 50 logs
		console.log(`🔧 ${message}`, data || '');
	}

	// Svelte action to attach video track to element
	function attachTrack(node: HTMLVideoElement, participant: any) {
		function update(p: any) {
			if (p?.videoTrack) {
				const stream = new MediaStream([p.videoTrack]);
				node.srcObject = stream;
				node.play().catch((err) => console.log('Autoplay blocked:', err));
			} else {
				node.srcObject = null;
			}
		}
		update(participant);
		return { update };
	}

	onMount(async () => {
		// Check if Daily is configured
		if (!data.dailyConfig?.configured) {
			console.warn('⚠️ Daily.co is not configured. Add PRIVATE_DAILY_API_KEY to .env');
			return;
		}

		// Dynamically import DailyIframe
		const DailyIframe = (await import('@daily-co/daily-js')).default;

		if (!data.dailyConfig?.roomUrl) {
			console.error('No Daily Room URL found');
			return;
		}

		// Initialize Daily Call Object (Headless)
		// We use createCallObject because we are rendering custom video elements
		daily = DailyIframe.createCallObject({
			url: data.dailyConfig.roomUrl,
			token: data.dailyConfig.token,
			subscribeToTracksAutomatically: true
		});

		// Event Listeners
		daily
			.on('joined-meeting', (e: any) => {
				debugLog('✅ Joined meeting', { participants: Object.keys(daily.participants()).length });
				updateParticipants();
			})
			.on('participant-joined', (e: any) => {
				debugLog('👤 Participant joined', {
					name: e.participant?.user_name,
					id: e.participant?.session_id
				});
				updateParticipants();
			})
			.on('participant-updated', (e: any) => {
				debugLog('🔄 Participant updated', {
					name: e.participant?.user_name,
					video: e.participant?.tracks?.video?.state,
					audio: e.participant?.tracks?.audio?.state
				});
				updateParticipants();
			})
			.on('participant-left', (e: any) => {
				debugLog('👋 Participant left', { name: e.participant?.user_name });
				updateParticipants();
			})
			.on('track-started', (e: any) => {
				debugLog('🎥 Track started', {
					participant: e.participant?.user_name,
					kind: e.track?.kind,
					state: e.participant?.tracks?.[e.track?.kind]?.state
				});
				updateParticipants();
			})
			.on('track-stopped', (e: any) => {
				debugLog('⏹️ Track stopped', {
					participant: e.participant?.user_name,
					kind: e.track?.kind
				});
				updateParticipants();
			})
			.on('active-speaker-change', (e: any) => {
				// If we haven't manually overridden, follow the active speaker
				// activeSpeakerId = e.activeSpeaker.peerId;
				// actually we want to control it manually usually
			})
			.on('error', (e: any) => {
				debugLog('❌ Daily Error', e);
				console.error('Daily Error:', e);
			});

		// Join the room
		await daily.join();
		console.log('Joined Daily room as Admin');
	});

	function updateParticipants() {
		if (!daily) return;
		const p = daily.participants();

		debugLog(
			'📊 Raw participants',
			Object.keys(p).map((key) => ({
				id: p[key].session_id,
				name: p[key].user_name,
				videoState: p[key].tracks?.video?.state,
				audioState: p[key].tracks?.audio?.state,
				hasTrack: !!p[key].tracks?.video?.persistentTrack
			}))
		);

		participants = Object.values(p).map((participant: any) => {
			const videoTrackInfo = participant.tracks?.video;
			const audioTrackInfo = participant.tracks?.audio;

			return {
				id: participant.session_id,
				name: participant.user_name || 'Guest',
				type: participant.local ? 'admin' : 'camera',
				hasVideo: videoTrackInfo?.state === 'playable',
				hasAudio: audioTrackInfo?.state === 'playable',
				local: participant.local,
				// Only use track if it's playable
				videoTrack: videoTrackInfo?.state === 'playable' ? videoTrackInfo.persistentTrack : null,
				audioTrack: audioTrackInfo?.state === 'playable' ? audioTrackInfo.persistentTrack : null
			};
		});

		debugLog(
			'✅ Processed participants',
			participants.map((p) => ({
				name: p.name,
				hasVideo: p.hasVideo,
				hasTrack: !!p.videoTrack
			}))
		);

		// Update program monitor if active speaker has new track
		requestAnimationFrame(() => updateProgramMonitor());
	}

	function updateProgramMonitor() {
		if (!programVideoEl || !activeSpeakerId) return;
		const activeParticipant = participants.find((p) => p.id === activeSpeakerId);
		if (activeParticipant?.videoTrack) {
			const currentTrack = (programVideoEl.srcObject as MediaStream)?.getVideoTracks()[0];
			if (currentTrack?.id !== activeParticipant.videoTrack.id) {
				programVideoEl.srcObject = new MediaStream([activeParticipant.videoTrack]);
			}
		}
	}

	// --- Actions ---
	/**
	 * Per Daily.co docs: Use client SDK callFrame.startLiveStreaming()
	 * The caller must have "streaming admin" or room-owner privileges (is_owner: true in token)
	 *
	 * For RTMP: provide rtmpUrl
	 * For HLS: requires streaming_endpoints configured on room, then use endpoint param
	 *
	 * Since HLS requires S3 bucket config, we'll use RTMP to a service OR
	 * Daily's built-in HLS which returns an hls_url in the response
	 */
	// Records the broadcast state server-side. The Daily stream itself has
	// already started/stopped at this point, so a failure here only means the
	// memorial's status wasn't updated — tell the operator rather than undo.
	async function recordBroadcast(action: 'start' | 'stop', hls: string | null = null) {
		try {
			const res = await fetch('/api/admin/switcher/broadcast', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					memorialId: data.memorial.id,
					action,
					...(action === 'start' ? { hlsUrl: hls } : {})
				})
			});
			if (!res.ok) {
				const body = await res.json().catch(() => ({}));
				throw new Error(body.message || body.error || `HTTP ${res.status}`);
			}
		} catch (err) {
			console.error('Failed to record broadcast state:', err);
			adminToast.error(
				`Broadcast ${action === 'start' ? 'started' : 'stopped'}, but saving its status failed: ${(err as Error).message}`
			);
		}
	}

	// Going live from the switcher is disabled: it isn't wired to Mux yet and
	// its server route used to overwrite the memorial's main Mux livestream.
	const BROADCAST_DISABLED = true;

	async function toggleBroadcast() {
		if (BROADCAST_DISABLED || isLoading || !daily) return;
		isLoading = true;

		try {
			if (!isLive) {
				// START streaming using Daily client SDK
				// Per docs: callFrame.startLiveStreaming({ layout: { preset: 'active-participant' } })
				const streamResult = await daily.startLiveStreaming({
					layout: {
						preset: 'active-participant' // Shows active speaker with others in sidebar
					}
					// Note: Without rtmpUrl or endpoint, Daily may not produce output
					// For production, configure streaming_endpoints on room for HLS
					// OR provide rtmpUrl to stream to YouTube/Twitch/etc
				});

				console.log('🔴 startLiveStreaming result:', streamResult);

				isLive = true;
				liveDuration = 0;
				liveTimer = setInterval(() => {
					liveDuration++;
				}, 1000);

				// Update Firestore via API
				await recordBroadcast('start', streamResult?.hls_url || null);

				if (streamResult?.hls_url) {
					hlsUrl = streamResult.hls_url;
				}
			} else {
				// STOP streaming using Daily client SDK
				await daily.stopLiveStreaming();
				console.log('⚪ Stream stopped');

				isLive = false;
				hlsUrl = null;
				if (liveTimer) {
					clearInterval(liveTimer);
					liveTimer = null;
				}

				// Update Firestore via API
				await recordBroadcast('stop');
			}
		} catch (err) {
			console.error('Broadcast toggle error:', err);
			adminToast.error('Failed to toggle broadcast: ' + (err as Error).message);
		} finally {
			isLoading = false;
		}
	}

	// --- Layout Helpers ---
	function formatDuration(seconds: number) {
		const m = Math.floor(seconds / 60);
		const s = seconds % 60;
		return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
	}

	function switchCamera(id: string) {
		console.log('Switching to camera:', id);
		activeSpeakerId = id;

		// Update program monitor video
		requestAnimationFrame(() => updateProgramMonitor());

		// Per Daily docs: Use updateLiveStreaming to change layout mid-stream
		// preset: 'single-participant' focuses on one participant
		if (daily && isLive) {
			daily
				.updateLiveStreaming({
					layout: {
						preset: 'single-participant',
						session_id: id // Focus on this participant
					}
				})
				.then(() => {
					console.log('✅ Layout updated to focus on:', id);
				})
				.catch((err: Error) => {
					console.error('Failed to update layout:', err);
				});
		}
	}

	async function generateInvite(label: string) {
		try {
			const res = await fetch('/api/admin/switcher/invite', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					memorialId: data.memorial.id,
					cameraLabel: label
				})
			});
			const json = await res.json().catch(() => ({}));
			if (!res.ok || !json.joinUrl) {
				throw new Error(json.message || json.error || `HTTP ${res.status}`);
			}
			// QR code is rendered locally by QrCodePanel — the join URL carries a
			// room token and must never be sent to a third-party QR service.
			cameraJoinUrl = json.joinUrl;
			cameraLabel = label;
			showQRModal = true;
		} catch (err) {
			console.error('Failed to create camera invite:', err);
			adminToast.error('Could not create camera link: ' + (err as Error).message);
		}
	}

	function closeQRModal() {
		showQRModal = false;
		cameraJoinUrl = null;
		cameraLabel = '';
	}
</script>

<svelte:head>
	<title>Video Switcher · {data.memorial.name} · Tributestream Admin</title>
</svelte:head>

<div class="flex min-h-screen flex-col bg-gray-900 text-white">
	<!-- Configuration Warning -->
	{#if !data.dailyConfig?.configured}
		<div class="flex items-center gap-3 border-b border-yellow-700 bg-yellow-900/50 px-4 py-3">
			<span class="text-yellow-400"><AdminIcon name="incomplete" size={20} /></span>
			<div>
				<p class="font-medium text-yellow-300">Daily.co Not Configured</p>
				<p class="text-sm text-yellow-400/70">
					Add <code class="rounded bg-black/30 px-1">PRIVATE_DAILY_API_KEY</code> to your .env file to
					enable livestreaming.
				</p>
			</div>
		</div>
	{/if}

	<!-- 1. HEADER -->
	<header
		class="flex flex-wrap items-center justify-between gap-4 border-b border-gray-700 bg-gray-800 p-4"
	>
		<div class="flex items-center gap-4">
			<a
				href={`/admin/services/memorials/${data.memorial.id}/broadcast`}
				class="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
			>
				<AdminIcon name="back" size={16} /> Back to Broadcast
			</a>
			<div class="rounded bg-gray-700 p-2 text-gray-400">
				<AdminIcon name="monitor" size={20} />
			</div>
			<div>
				<h1 class="text-lg font-bold">{data.memorial.name}</h1>
				<div class="flex items-center gap-2 text-xs text-gray-400">
					<span class="h-2 w-2 rounded-full {isLive ? 'bg-red-500' : 'bg-gray-500'}"></span>
					{isLive ? 'LIVE BROADCAST' : 'OFFLINE'}
					{#if isLive}
						<span class="ml-2 font-mono">{formatDuration(liveDuration)}</span>
					{/if}
				</div>
			</div>
		</div>

		<div class="flex items-center gap-4">
			<div
				class="flex items-center gap-2 rounded-full border border-gray-700 bg-gray-800 px-3 py-1 text-gray-400"
			>
				<AdminIcon name="smartphone" size={16} />
				<span class="text-sm font-medium text-white">{participantCount} Sources</span>
			</div>

			<button
				class="flex items-center gap-2 rounded-full px-6 py-2 font-bold transition-all
				{isLive
					? 'border border-red-500 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white'
					: 'bg-red-600 text-white hover:bg-red-700'}
				{isLoading || BROADCAST_DISABLED ? 'cursor-not-allowed opacity-50' : ''}"
				onclick={toggleBroadcast}
				disabled={isLoading || BROADCAST_DISABLED}
				title={BROADCAST_DISABLED
					? 'Not connected to Mux yet — use Camera handoff on the Broadcast tab'
					: undefined}
			>
				{#if isLoading}
					<span
						class="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
					></span>
					{isLive ? 'STOPPING...' : 'STARTING...'}
				{:else if isLive}
					<AdminIcon name="power" size={18} /> END STREAM
				{:else}
					<AdminIcon name="live" size={18} /> GO LIVE
				{/if}
			</button>
		</div>
	</header>

	{#if BROADCAST_DISABLED}
		<div
			class="flex flex-wrap items-center gap-2 border-b border-amber-700 bg-amber-900/40 px-4 py-2 text-sm text-amber-200"
		>
			<AdminIcon name="info" size={16} />
			Going live from the switcher isn't connected to Mux yet. To switch between your encoder and a phone,
			use
			<a
				href={`/admin/services/memorials/${data.memorial.id}/broadcast`}
				class="font-semibold underline hover:text-white">Camera handoff on the Broadcast tab</a
			>.
		</div>
	{/if}

	<!-- HLS URL Banner (when live) -->
	{#if isLive && hlsUrl}
		<div
			class="flex flex-wrap items-center justify-between gap-2 border-b border-green-700 bg-green-900/50 px-4 py-2"
		>
			<div class="flex items-center gap-2 text-sm text-green-400">
				<span class="h-2 w-2 animate-pulse rounded-full bg-green-500"></span>
				<span>HLS Stream Active</span>
			</div>
			<div class="flex items-center gap-2">
				<code class="max-w-md truncate rounded bg-black/30 px-2 py-1 text-xs text-green-300"
					>{hlsUrl}</code
				>
				<CopyButton value={hlsUrl} size="sm" label="Copy" toastMessage="HLS URL copied" />
			</div>
		</div>
	{/if}

	<!-- 2. MAIN CONTENT (Program & Previews) -->
	<div class="flex flex-1 flex-col gap-6 overflow-hidden p-6">
		<!-- PROGRAM MONITOR (Top) -->
		<div class="flex min-h-0 flex-1 justify-center">
			<div
				class="group relative aspect-video w-full max-w-5xl overflow-hidden rounded-lg border border-gray-800 bg-black shadow-2xl"
			>
				<!-- Active Video Feed -->
				<video
					bind:this={programVideoEl}
					autoplay
					playsinline
					muted
					class="absolute inset-0 h-full w-full bg-black object-contain"
				></video>

				<!-- Placeholder when no source selected -->
				{#if !activeSpeakerId}
					<div class="absolute inset-0 flex items-center justify-center text-gray-600">
						<p>Select a source below to preview</p>
					</div>
				{/if}

				<!-- Program Badge -->
				<div
					class="absolute top-4 right-4 rounded bg-red-600 px-2 py-1 text-xs font-bold text-white shadow-sm"
				>
					PROGRAM OUT
				</div>

				<!-- Active Source Name -->
				{#if activeSpeakerId}
					<div class="absolute bottom-4 left-4 rounded bg-black/70 px-3 py-1 text-sm text-white">
						{participants.find((p) => p.id === activeSpeakerId)?.name || 'Unknown'}
					</div>
				{/if}
			</div>
		</div>

		<!-- SOURCE TRAY (Bottom) -->
		<div class="flex h-48 gap-4 overflow-x-auto px-2 pb-2 [scrollbar-color:#374151_#1f2937]">
			<!-- ADD SOURCE CARD -->
			<button
				class="group flex w-64 flex-shrink-0 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gray-600 bg-gray-800 text-gray-400 transition-all hover:border-gray-400 hover:text-white"
				onclick={() => generateInvite('Camera ' + (participants.length + 1))}
			>
				<div class="rounded-full bg-gray-700 p-3 group-hover:bg-gray-600">
					<AdminIcon name="qr" size={24} />
				</div>
				<span class="text-sm font-medium">Connect Camera</span>
				<span class="text-xs text-gray-500">Scan QR or Copy Link</span>
			</button>

			<!-- CAMERA PREVIEWS -->
			{#each validParticipants as p (p.id)}
				<button
					class="relative w-64 flex-shrink-0 overflow-hidden rounded-lg border-2 bg-black transition-all
					{activeSpeakerId === p.id
						? 'border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]'
						: 'border-gray-700 hover:border-gray-500'}"
					onclick={() => switchCamera(p.id)}
				>
					<!-- Real Video Feed -->
					<video
						use:attachTrack={p}
						autoplay
						playsinline
						muted
						class="absolute inset-0 h-full w-full object-cover"
					></video>

					<!-- Fallback if no video -->
					{#if !p.hasVideo}
						<div
							class="absolute inset-0 flex items-center justify-center bg-gray-800 text-gray-600"
						>
							<AdminIcon name="video-off" size={32} />
						</div>
					{/if}

					<!-- Label Overlay -->
					<div
						class="absolute right-0 bottom-0 left-0 flex items-end justify-between bg-gradient-to-t from-black/80 to-transparent p-3 pt-8"
					>
						<div class="text-left">
							<div class="truncate text-sm font-bold">{p.name}</div>
							<div class="flex items-center gap-1 text-xs text-gray-400">
								{#if p.hasAudio}
									<AdminIcon name="mic" size={10} />
								{:else}
									<AdminIcon name="mic-off" size={10} class="text-red-400" />
								{/if}
								{p.type}
							</div>
						</div>
						{#if activeSpeakerId === p.id}
							<div class="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold">LIVE</div>
						{/if}
					</div>
				</button>
			{/each}
		</div>
	</div>

	<!-- QR CODE MODAL -->
	<Modal open={showQRModal} title={`Connect ${cameraLabel}`} size="sm" onClose={closeQRModal}>
		{#if cameraJoinUrl}
			<div class="flex flex-col items-center gap-4">
				<QrCodePanel value={cameraJoinUrl} filenameBase="camera-join" size={240} />
				<div class="w-full text-sm text-slate-600">
					<p class="mb-1 font-medium text-slate-800">Scan with your phone camera to join</p>
					<p class="text-xs text-slate-500">
						Or copy the link below and open it in a mobile browser.
					</p>
				</div>
				<p class="w-full rounded-md bg-slate-100 p-3 font-mono text-xs break-all text-slate-700">
					{cameraJoinUrl}
				</p>
			</div>
		{/if}
		{#snippet footer()}
			{#if cameraJoinUrl}
				<CopyButton value={cameraJoinUrl} label="Copy Link" toastMessage="Camera link copied" />
			{/if}
		{/snippet}
	</Modal>

	<!-- DEBUG PANEL -->
	<div class="fixed right-4 bottom-20 z-50">
		<button
			class="flex items-center gap-1.5 rounded-lg bg-gray-800 px-3 py-2 font-mono text-sm text-white shadow-lg transition-colors hover:bg-gray-700"
			onclick={() => (showDebug = !showDebug)}
		>
			Debug
			<AdminIcon name={showDebug ? 'chevron-down' : 'chevron-up'} size={14} />
		</button>

		{#if showDebug}
			<div
				class="absolute right-0 bottom-12 max-h-96 w-96 overflow-hidden rounded-lg bg-gray-900 text-green-400 shadow-2xl"
			>
				<div class="flex items-center justify-between bg-gray-800 p-2 text-xs font-bold text-white">
					<span>Debug Console ({debugLogs.length} logs)</span>
					<button
						onclick={() => (debugLogs = [])}
						class="rounded px-2 py-1 text-red-400 transition-colors hover:text-red-300"
					>
						Clear
					</button>
				</div>
				<div class="max-h-64 overflow-y-auto p-2 font-mono text-xs">
					{#each debugLogs as log, i (i)}
						<pre
							class="mb-1 border-b border-gray-700 pb-1 whitespace-pre-wrap text-green-300">{log}</pre>
					{/each}
					{#if debugLogs.length === 0}
						<p class="text-gray-500">No logs yet...</p>
					{/if}
				</div>
				<div class="space-y-1 bg-gray-800 p-2 text-xs">
					<div class="flex justify-between text-white">
						<span>Valid Sources:</span>
						<span class="font-bold">{validParticipants.length}</span>
					</div>
					<div class="flex justify-between text-white">
						<span>Total Participants:</span>
						<span class="font-bold text-gray-400">{participants.length}</span>
					</div>
					<div class="flex justify-between text-white">
						<span>Active:</span>
						<span class="font-bold"
							>{activeSpeakerId
								? participants.find((p) => p.id === activeSpeakerId)?.name || 'Unknown'
								: 'None'}</span
						>
					</div>
					<div class="flex justify-between text-white">
						<span>Live:</span>
						<span class="font-bold {isLive ? 'text-red-400' : 'text-gray-400'}"
							>{isLive ? 'YES' : 'NO'}</span
						>
					</div>
				</div>
			</div>
		{/if}
	</div>
</div>
