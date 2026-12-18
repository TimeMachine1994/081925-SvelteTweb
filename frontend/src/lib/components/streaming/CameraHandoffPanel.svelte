<!--
CameraHandoffPanel — per-livestream controls for a camera hard handoff
(encoder ⇄ phone on the same Mux stream key).

Stop one device, start the other within Mux's reconnect window: viewers see
the branded stand-by slate in between and Mux keeps one recording. This panel
shows live Mux status, a countdown while Mux waits for the next device, a
readiness checklist and a Larix Broadcaster setup QR for the phone.
-->
<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import {
		AdminIcon,
		Alert,
		Badge,
		Button,
		CopyButton,
		QrCodePanel
	} from '$lib/components/admin/ui';
	import { adminToast } from '$lib/stores/adminToast';
	import { buildLarixSetupUrl, phonePublishUrl } from '$lib/utils/larix';
	import { formatCountdown, type HandoffState } from '$lib/utils/handoffState';

	let {
		streamId,
		streamTitle,
		rtmpUrl,
		streamKey
	}: { streamId: string; streamTitle: string; rtmpUrl: string; streamKey: string } = $props();

	interface HandoffStatus {
		muxStatus: string;
		reconnectWindow: number;
		reconnectWindowOk: boolean;
		slateReady: boolean;
		activeIngestProtocol: string | null;
		disconnectedAt: string | null;
		state: HandoffState;
		serverTime: string;
	}

	let open = $state(false);
	let status = $state<HandoffStatus | null>(null);
	let loadError = $state<string | null>(null);
	let preparing = $state(false);
	let showPhoneSetup = $state(false);
	// Client clock correction so the countdown matches the server.
	let clockSkewMs = 0;
	let now = $state(Date.now());

	const larixUrl = $derived(
		buildLarixSetupUrl({ rtmpUrl, streamKey, name: `Tributestream – ${streamTitle}` })
	);
	const publishUrl = $derived(phonePublishUrl(rtmpUrl, streamKey));

	// Live countdown between polls while waiting for the next device.
	const secondsLeft = $derived.by(() => {
		if (!status?.disconnectedAt || status.state.kind !== 'waiting') return null;
		const since = new Date(status.disconnectedAt).getTime();
		return Math.max(0, Math.ceil(status.reconnectWindow - (now + clockSkewMs - since) / 1000));
	});

	let pollTimer: ReturnType<typeof setTimeout> | null = null;
	let tickTimer: ReturnType<typeof setInterval> | null = null;
	let stopped = false;

	async function load() {
		try {
			const res = await fetch(`/api/admin/streams/${streamId}/handoff`);
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
			status = body as HandoffStatus;
			clockSkewMs = new Date(body.serverTime).getTime() - Date.now();
			loadError = null;
			// Open automatically when the stream is live or mid-handoff.
			if (!open && status.state.kind !== 'offline' && status.state.kind !== 'disabled') {
				open = true;
			}
		} catch (err) {
			loadError = (err as Error).message;
		}
	}

	function schedule() {
		if (stopped) return;
		const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
		const delay = open && visible ? 3000 : 15000;
		pollTimer = setTimeout(async () => {
			await load();
			schedule();
		}, delay);
	}

	onMount(() => {
		load().then(schedule);
		tickTimer = setInterval(() => (now = Date.now()), 1000);
	});

	onDestroy(() => {
		stopped = true;
		if (pollTimer) clearTimeout(pollTimer);
		if (tickTimer) clearInterval(tickTimer);
	});

	async function prepare() {
		preparing = true;
		try {
			const res = await fetch(`/api/admin/streams/${streamId}/handoff`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action: 'prepare' })
			});
			const body = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
			adminToast.success(
				body.appliesNextGoLive
					? 'Stand-by screen set — it applies from the next time this stream goes live'
					: 'Stream is ready for camera handoffs'
			);
			await load();
		} catch (err) {
			adminToast.error('Could not prepare stream: ' + (err as Error).message);
		} finally {
			preparing = false;
		}
	}
</script>

<div class="rounded-lg border border-slate-200 bg-white">
	<button
		type="button"
		class="flex min-h-11 w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left"
		aria-expanded={open}
		onclick={() => (open = !open)}
	>
		<span class="flex items-center gap-2 text-sm font-semibold text-slate-800">
			<AdminIcon name="smartphone" size={18} />
			Camera handoff
		</span>
		<span class="flex items-center gap-2">
			{#if status}
				{#if status.state.kind === 'live'}
					<span
						class="inline-flex items-center gap-1.5 rounded-md bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700"
					>
						<span class="h-2 w-2 animate-pulse rounded-full bg-red-600"></span>
						LIVE{status.activeIngestProtocol
							? ` — ${status.activeIngestProtocol.toUpperCase()}`
							: ''}
					</span>
				{:else if status.state.kind === 'waiting'}
					<Badge variant="warning" icon="clock">
						Waiting for next camera — {formatCountdown(secondsLeft ?? status.state.secondsLeft)} left
					</Badge>
				{:else if status.state.kind === 'ending'}
					<Badge>Ending…</Badge>
				{:else if status.state.kind === 'disabled'}
					<Badge variant="danger">Disabled</Badge>
				{:else}
					<Badge>Offline</Badge>
				{/if}
			{/if}
			<span class="text-slate-400 transition-transform" class:rotate-180={open}>
				<AdminIcon name="chevron-down" size={16} />
			</span>
		</span>
	</button>

	{#if open}
		<div class="flex flex-col gap-4 border-t border-slate-200 px-4 py-4">
			{#if loadError}
				<Alert variant="danger">Could not load live status: {loadError}</Alert>
			{/if}

			{#if status?.state.kind === 'waiting'}
				<Alert variant="warning" title="Start the other device now">
					Viewers are seeing the stand-by screen. Mux keeps the stream open for about {formatCountdown(
						secondsLeft ?? status.state.secondsLeft
					)} more (approximate).
				</Alert>
			{/if}

			<!-- Readiness checklist -->
			<div>
				<h4 class="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
					Ready for handoff
				</h4>
				<ul class="flex flex-col gap-2 text-sm">
					<li class="flex flex-wrap items-center gap-2">
						{#if status?.slateReady}
							<span class="text-green-600"><AdminIcon name="complete" size={16} /></span>
							<span class="text-slate-700">Stand-by screen set</span>
						{:else}
							<span class="text-amber-600"><AdminIcon name="incomplete" size={16} /></span>
							<span class="text-slate-700">Stand-by screen not set</span>
							<Button size="sm" variant="primary" loading={preparing} onclick={prepare}
								>Set up</Button
							>
							{#if status?.muxStatus === 'active'}
								<span class="text-xs text-slate-500">Applies from the next go-live.</span>
							{/if}
						{/if}
					</li>
					<li class="flex flex-wrap items-center gap-2">
						{#if status?.reconnectWindowOk}
							<span class="text-green-600"><AdminIcon name="complete" size={16} /></span>
							<span class="text-slate-700">
								Reconnect window: {status.reconnectWindow} seconds
							</span>
						{:else if status}
							<span class="text-amber-600"><AdminIcon name="incomplete" size={16} /></span>
							<span class="text-slate-700">
								Reconnect window is {status.reconnectWindow}s — a handoff would end the stream.
							</span>
							{#if status.slateReady}
								<Button size="sm" variant="primary" loading={preparing} onclick={prepare}
									>Fix</Button
								>
							{/if}
						{/if}
					</li>
					<li class="flex flex-col gap-2">
						<div class="flex flex-wrap items-center gap-2">
							<span class="text-sky-600"><AdminIcon name="smartphone" size={16} /></span>
							<span class="text-slate-700">Phone set up in Larix Broadcaster</span>
							<Button
								size="sm"
								icon={showPhoneSetup ? 'hidden' : 'qr'}
								onclick={() => (showPhoneSetup = !showPhoneSetup)}
							>
								{showPhoneSetup ? 'Hide phone setup' : 'Show phone setup'}
							</Button>
						</div>
						{#if showPhoneSetup}
							<div
								class="flex flex-col gap-4 rounded-md border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-start"
							>
								<QrCodePanel value={larixUrl} filenameBase="larix-{streamId}" size={180} />
								<div class="flex min-w-0 flex-1 flex-col gap-2 text-sm text-slate-600">
									<p>
										Install <strong>Larix Broadcaster</strong> (free, iOS/Android), then scan this code
										with the phone's camera. Larix adds a "Tributestream" connection for this livestream
										(1080p, 30 fps).
									</p>
									<p class="text-xs text-amber-700">
										This code contains the stream key — don't share or screenshot it.
									</p>
									<div class="flex flex-wrap gap-2">
										<Button size="sm" icon="external" href={larixUrl}>Open in Larix</Button>
										<CopyButton
											value={publishUrl}
											size="sm"
											label="Copy phone URL"
											toastMessage="Phone streaming URL copied"
										/>
									</div>
									<p class="text-xs text-slate-500">
										"Open in Larix" works when this page is open on the phone. "Copy phone URL" is
										for other RTMP apps (server and key combined).
									</p>
								</div>
							</div>
						{/if}
					</li>
				</ul>
			</div>

			<!-- Steps -->
			<div>
				<h4 class="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
					How to hand off
				</h4>
				<ol class="flex list-decimal flex-col gap-1 pl-5 text-sm text-slate-700">
					<li>Set up the phone ahead of time. Don't start streaming on it yet.</li>
					<li>Stop the current device (OBS <strong>Stop Streaming</strong>, or ■ in Larix).</li>
					<li>
						Start the other device within {status?.reconnectWindow ?? 60} seconds. Viewers see the stand-by
						screen in between, and it stays one recording.
					</li>
				</ol>
				<ul class="mt-2 flex list-disc flex-col gap-1 pl-5 text-xs font-medium text-red-700">
					<li>
						Both devices must send the <strong>same resolution and frame rate</strong> (Larix is set
						to 1080p, 30 fps — set OBS to 1920×1080, 30 fps). In testing, Mux dropped a 720p device joining
						a 1080p stream and ended the broadcast.
					</li>
					<li>Never run both devices at once — only one can stream to this key.</li>
					<li>After a stream fully ends, wait about 30 seconds before going live again.</li>
				</ul>
			</div>
		</div>
	{/if}
</div>
