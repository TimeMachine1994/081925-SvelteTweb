/**
 * LARIX BROADCASTER SETUP LINKS
 *
 * Builds a Larix Grove deep link (`larix://set/v1?...`) that configures the
 * Larix Broadcaster phone app to stream to a Mux live stream — used for camera
 * hard handoffs (encoder ⇄ phone on the same stream key). Format reference:
 * https://softvelum.com/larix/grove/
 *
 * The link contains the stream key, so only render it for admins.
 */

/** Joins a Mux RTMP(S) server URL and stream key with exactly one `/`. */
export function phonePublishUrl(rtmpUrl: string, streamKey: string): string {
	return `${rtmpUrl.replace(/\/+$/, '')}/${streamKey.replace(/^\/+/, '')}`;
}

/**
 * Encoder preset: 1080p30 @ 4.5 Mbps with 2-second keyframes, matching a
 * typical OBS setup and Mux's ingest recommendations, so a handoff doesn't
 * change resolution mid-stream.
 */
const ENCODER_PARAMS: Array<[string, string]> = [
	['enc[vid][res]', '1920x1080'],
	['enc[vid][fps]', '30'],
	['enc[vid][bitrate]', '4500'],
	['enc[vid][keyframe]', '2'],
	['enc[vid][orientation]', 'landscape'],
	['enc[vid][adaptiveBitrate]', '1'],
	['enc[aud][bitrate]', '128'],
	['enc[aud][channels]', '2'],
	['enc[aud][samples]', '48000']
];

export function buildLarixSetupUrl({
	rtmpUrl,
	streamKey,
	name
}: {
	rtmpUrl: string;
	streamKey: string;
	name: string;
}): string {
	const params: Array<[string, string]> = [
		['conn[][url]', phonePublishUrl(rtmpUrl, streamKey)],
		['conn[][name]', name],
		['conn[][overwrite]', 'on'],
		['conn[][active]', 'on'],
		['conn[][mode]', 'va'],
		...ENCODER_PARAMS
	];
	const query = params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
	return `larix://set/v1?${query}`;
}
