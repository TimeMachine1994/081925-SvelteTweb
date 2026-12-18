import { describe, it, expect } from 'vitest';
import { toCsv } from './csv';

describe('toCsv', () => {
	it('writes a header row and one row per record', () => {
		const csv = toCsv(
			[{ a: 1, b: 'x' }],
			[
				{ label: 'A', field: 'a' },
				{ label: 'B', field: 'b' }
			]
		);
		expect(csv).toBe('A,B\r\n1,x');
	});

	it('escapes quotes, commas and newlines', () => {
		const csv = toCsv(
			[{ a: 'he said "hi"', b: 'x,y', c: 'line1\nline2' }],
			[
				{ label: 'A', field: 'a' },
				{ label: 'B', field: 'b' },
				{ label: 'C', field: 'c' }
			]
		);
		expect(csv.split('\r\n')[1]).toBe('"he said ""hi""","x,y","line1\nline2"');
	});

	it('applies formatters and blanks null/undefined', () => {
		const csv = toCsv(
			[{ paid: true, n: null }],
			[
				{ label: 'Paid', field: 'paid', formatter: (v: boolean) => (v ? 'Paid' : 'Unpaid') },
				{ label: 'N', field: 'n' },
				{ label: 'Missing', field: 'missing' }
			]
		);
		expect(csv.split('\r\n')[1]).toBe('Paid,,');
	});
});
