/**
 * Shared Tailwind class strings for native form controls and plain tables in
 * the admin UI. Plain strings (not wrapper components) so `bind:value` keeps
 * working directly on native elements.
 */
const control =
	'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-200 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 sm:text-sm';

export const inputClass = control;
export const selectClass = control;
export const textareaClass = `${control} font-[inherit]`;
export const checkboxClass =
	'h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-2 focus:ring-sky-200';
export const labelClass = 'text-sm font-semibold text-slate-700';
export const hintClass = 'text-xs text-slate-500';

export const tableClass = 'w-full text-sm';
export const theadRowClass =
	'border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500';
export const thClass = 'px-3 py-2 font-semibold';
export const tdClass = 'px-3 py-2.5 align-top';
export const tbodyRowClass = 'border-b border-slate-100';
