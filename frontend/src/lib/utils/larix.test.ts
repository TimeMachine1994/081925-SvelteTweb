import { describe, it, expect } from 'vitest';
import { buildLarixSetupUrl, phonePublishUrl } from './larix';

describe('phonePublishUrl', () => {
	it('joins server and key with one slash', () => {
		expect(phonePublishUrl('rtmps://global-live.mux.com:443/app', 'abc')).toBe(
			'rtmps://global-live.mux.com:443/app/abc'
		);
		expect(phonePublishUrl('rtmps://global-live.mux.com:443/app/', '/abc')).toBe(
			'rtmps://global-live.mux.com:443/app/abc'
		);
	});
});

describe('buildLarixSetupUrl', () => {
	const url = buildLarixSetupUrl({
		rtmpUrl: 'rtmps://global-live.mux.com:443/app',
		streamKey: 'key-123',
		name: 'Tributestream – Jane & John'
	});

	it('uses the Larix Grove scheme with an escaped connection URL', () => {
		expect(url.startsWith('larix://set/v1?')).toBe(true);
		expect(url).toContain(
			'conn[][url]=' + encodeURIComponent('rtmps://global-live.mux.com:443/app/key-123')
		);
	});

	it('escapes the connection name', () => {
		expect(url).toContain('conn[][name]=' + encodeURIComponent('Tributestream – Jane & John'));
		expect(url).not.toContain('Jane & John');
	});

	it('includes the overwrite flag and 1080p30 encoder preset', () => {
		expect(url).toContain('conn[][overwrite]=on');
		expect(url).toContain('enc[vid][res]=1920x1080');
		expect(url).toContain('enc[vid][keyframe]=2');
	});
});
