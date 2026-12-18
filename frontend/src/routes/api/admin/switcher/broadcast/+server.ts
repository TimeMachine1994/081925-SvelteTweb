import { json } from '@sveltejs/kit';

/**
 * Broadcast API - Updates Firestore with stream status
 *
 * Per Daily.co docs: Streaming is started/stopped via client SDK (callFrame.startLiveStreaming)
 * This API just persists the state to Firestore for the memorial page to read
 */
/**
 * DISABLED: this route wrote `streams/${memorialId}-main` — the same doc the
 * real Mux livestream uses (see ensureMainLivestream) — replacing its
 * playback URL with a Daily HLS URL (or null) and marking it completed on
 * stop, which could take a live service off the memorial page. The Daily
 * switcher isn't wired to Mux yet; use Camera handoff on the Broadcast tab.
 */
export async function POST({ locals }) {
	if (!locals.user || locals.user.role !== 'admin') {
		return json({ error: 'Unauthorized' }, { status: 403 });
	}
	return json(
		{ error: 'Switcher broadcast is disabled until it is wired to Mux' },
		{ status: 410 }
	);
}
