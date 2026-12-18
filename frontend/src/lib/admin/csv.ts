/**
 * CSV EXPORT HELPERS
 *
 * Client-side CSV generation for admin grids (bulk "Export CSV", audit log
 * export). Values are stringified via the column formatter when present.
 */

export interface CsvColumn {
	label: string;
	field: string;
	formatter?: (value: any, row: any) => string;
}

function escapeCell(value: unknown): string {
	if (value === null || value === undefined) return '';
	const str =
		typeof value === 'string'
			? value
			: typeof value === 'object'
				? JSON.stringify(value)
				: String(value);
	return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function toCsv(rows: any[], columns: CsvColumn[]): string {
	const header = columns.map((c) => escapeCell(c.label)).join(',');
	const body = rows.map((row) =>
		columns
			.map((c) => escapeCell(c.formatter ? c.formatter(row[c.field], row) : row[c.field]))
			.join(',')
	);
	return [header, ...body].join('\r\n');
}

export function todayStamp(date = new Date()): string {
	return date.toISOString().slice(0, 10);
}

export function downloadCsv(filename: string, csv: string): void {
	const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = filename;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
}
