/**
 * Slideshow renderer (browser only): photos → 1080p30 H.264/AAC MP4 using
 * WebCodecs via mediabunny. Encodes frame by frame (faster than real time),
 * keeping only the current and next composed photos in memory.
 */
import {
	AudioBufferSource,
	BufferTarget,
	CanvasSource,
	Mp4OutputFormat,
	Output,
	QUALITY_HIGH,
	canEncodeAudio,
	canEncodeVideo
} from 'mediabunny';
import { buildTimeline, frameState } from './timeline';
import { composeFrame } from './compose';
import { decodePhoto } from './decode';

export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;
export const FPS = 30;
const SAMPLE_RATE = 48000;
const AUDIO_CHUNK_SECONDS = 10;
const MUSIC_FADE_IN = 1;
const MUSIC_FADE_OUT = 3;

export interface RenderProgress {
	phase: 'preparing' | 'rendering' | 'finishing';
	frame: number;
	totalFrames: number;
}

export interface RenderOptions {
	photos: File[];
	photoSeconds: number;
	fadeSeconds: number;
	music?: { file: File; volume: number } | null;
	onProgress?: (p: RenderProgress) => void;
	signal?: AbortSignal;
}

export interface RenderResult {
	blob: Blob;
	seconds: number;
	width: number;
	height: number;
}

export async function supportCheck(): Promise<{ video: boolean; audio: boolean }> {
	if (typeof VideoEncoder === 'undefined') return { video: false, audio: false };
	const [video, audio] = await Promise.all([
		canEncodeVideo('avc', { width: VIDEO_WIDTH, height: VIDEO_HEIGHT }).catch(() => false),
		canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SAMPLE_RATE }).catch(() => false)
	]);
	return { video, audio };
}

async function decodeMusic(file: File): Promise<AudioBuffer> {
	const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
	try {
		return await ctx.decodeAudioData(await file.arrayBuffer());
	} catch {
		throw new Error(`Couldn't read the music file ${file.name}`);
	} finally {
		void ctx.close();
	}
}

/**
 * One chunk of the looping, faded music track as an AudioBuffer, so long
 * slideshows never hold the full mixed track in memory.
 */
function musicChunk(
	music: AudioBuffer,
	startSec: number,
	seconds: number,
	totalSeconds: number,
	volume: number
): AudioBuffer {
	const frames = Math.round(seconds * SAMPLE_RATE);
	const out = new AudioBuffer({ length: frames, numberOfChannels: 2, sampleRate: SAMPLE_RATE });
	const startFrame = Math.round(startSec * SAMPLE_RATE);
	for (let ch = 0; ch < 2; ch++) {
		const src = music.getChannelData(Math.min(ch, music.numberOfChannels - 1));
		const dst = out.getChannelData(ch);
		for (let i = 0; i < frames; i++) {
			const t = (startFrame + i) / SAMPLE_RATE;
			let gain = volume;
			if (t < MUSIC_FADE_IN) gain *= t / MUSIC_FADE_IN;
			const remaining = totalSeconds - t;
			if (remaining < MUSIC_FADE_OUT) gain *= Math.max(0, remaining / MUSIC_FADE_OUT);
			dst[i] = src[(startFrame + i) % src.length] * gain;
		}
	}
	return out;
}

export async function renderSlideshow(opts: RenderOptions): Promise<RenderResult> {
	const { photos, photoSeconds, fadeSeconds, music, onProgress, signal } = opts;
	const timeline = buildTimeline({ count: photos.length, photoSeconds, fadeSeconds, fps: FPS });
	const report = (phase: RenderProgress['phase'], frame: number) =>
		onProgress?.({ phase, frame, totalFrames: timeline.totalFrames });

	report('preparing', 0);
	const musicBuffer = music ? await decodeMusic(music.file) : null;

	const canvas = new OffscreenCanvas(VIDEO_WIDTH, VIDEO_HEIGHT);
	const ctx = canvas.getContext('2d', { alpha: false });
	if (!ctx) throw new Error('Canvas not available');

	const output = new Output({
		format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
		target: new BufferTarget()
	});
	const videoSource = new CanvasSource(canvas, {
		codec: 'avc',
		quality: QUALITY_HIGH,
		keyFrameInterval: 2
	});
	output.addVideoTrack(videoSource, { frameRate: FPS });
	const audioSource = musicBuffer
		? new AudioBufferSource({ codec: 'aac', quality: QUALITY_HIGH })
		: null;
	if (audioSource) output.addAudioTrack(audioSource);

	// Composed frames, loaded lazily; only current + next are kept.
	const frames = new Map<number, ImageBitmap>();
	async function frameFor(index: number): Promise<ImageBitmap> {
		const cached = frames.get(index);
		if (cached) return cached;
		const photo = await decodePhoto(photos[index]);
		try {
			const composed = composeFrame(photo, VIDEO_WIDTH, VIDEO_HEIGHT);
			frames.set(index, composed);
			return composed;
		} finally {
			photo.close();
		}
	}
	function release(keepFrom: number) {
		for (const [i, bmp] of frames) {
			if (i < keepFrom) {
				bmp.close();
				frames.delete(i);
			}
		}
	}

	let audioAddedUntil = 0;
	let lastKey = '';
	try {
		await output.start();

		for (let f = 0; f < timeline.totalFrames; f++) {
			if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
			const time = f / FPS;

			// Keep audio a little ahead of video so the muxer can interleave.
			while (
				audioSource &&
				musicBuffer &&
				audioAddedUntil < timeline.totalSeconds &&
				audioAddedUntil <= time + 2
			) {
				const len = Math.min(AUDIO_CHUNK_SECONDS, timeline.totalSeconds - audioAddedUntil);
				await audioSource.add(
					musicChunk(musicBuffer, audioAddedUntil, len, timeline.totalSeconds, music!.volume)
				);
				audioAddedUntil += len;
			}

			const state = frameState(timeline, f);
			const key = `${state.current}|${state.next}|${state.mix.toFixed(4)}|${state.black.toFixed(4)}`;
			if (key !== lastKey) {
				release(state.current);
				ctx.globalAlpha = 1;
				ctx.drawImage(await frameFor(state.current), 0, 0);
				if (state.next !== null && state.mix > 0) {
					ctx.globalAlpha = state.mix;
					ctx.drawImage(await frameFor(state.next), 0, 0);
				}
				if (state.black > 0) {
					ctx.globalAlpha = state.black;
					ctx.fillStyle = '#000';
					ctx.fillRect(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
				}
				ctx.globalAlpha = 1;
				lastKey = key;
			}

			await videoSource.add(time, 1 / FPS);
			if (f % 15 === 0) report('rendering', f);
		}

		audioSource?.close();
		videoSource.close();
		report('finishing', timeline.totalFrames);
		await output.finalize();
	} catch (err) {
		await output.cancel().catch(() => {});
		throw err;
	} finally {
		for (const bmp of frames.values()) bmp.close();
		frames.clear();
	}

	const buffer = (output.target as BufferTarget).buffer;
	if (!buffer) throw new Error('Video encoding produced no output');
	return {
		blob: new Blob([buffer], { type: 'video/mp4' }),
		seconds: timeline.totalSeconds,
		width: VIDEO_WIDTH,
		height: VIDEO_HEIGHT
	};
}
