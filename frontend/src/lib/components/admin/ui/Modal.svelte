<!--
Modal — accessible dialog shell shared by every admin modal.
Controlled via the bindable `open` prop. Closes on Escape / backdrop click
(unless `dismissible` is false), locks page scroll while open, focuses the
first focusable element on open and restores focus on close.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import AdminIcon from './AdminIcon.svelte';

	let {
		open = $bindable(false),
		title,
		size = 'md',
		dismissible = true,
		onClose = undefined,
		class: className = '',
		children,
		footer = undefined
	}: {
		open?: boolean;
		title: string;
		size?: 'sm' | 'md' | 'lg' | 'xl';
		dismissible?: boolean;
		onClose?: () => void;
		class?: string;
		children?: Snippet;
		footer?: Snippet;
	} = $props();

	const id = $props.id();
	let panel: HTMLDivElement | undefined = $state();

	const sizes: Record<string, string> = {
		sm: 'max-w-sm',
		md: 'max-w-lg',
		lg: 'max-w-2xl',
		xl: 'max-w-4xl'
	};

	function close() {
		if (!dismissible) return;
		onClose?.();
		open = false;
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.stopPropagation();
			close();
		}
	}

	$effect(() => {
		if (!open || !panel) return;
		const previouslyFocused = document.activeElement as HTMLElement | null;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		const focusable = panel.querySelector<HTMLElement>(
			'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
		);
		(focusable ?? panel).focus();
		return () => {
			document.body.style.overflow = previousOverflow;
			previouslyFocused?.focus?.();
		};
	});
</script>

<svelte:window onkeydown={open ? onKeydown : undefined} />

{#if open}
	<div class="fixed inset-0 z-[200] flex items-center justify-center p-4">
		<button
			type="button"
			class="absolute inset-0 cursor-default bg-slate-900/50"
			aria-label="Close dialog"
			tabindex="-1"
			onclick={close}
		></button>
		<div
			bind:this={panel}
			class="relative z-10 flex max-h-[85vh] w-full flex-col rounded-lg bg-white shadow-xl {sizes[
				size
			]} {className}"
			role="dialog"
			aria-modal="true"
			aria-labelledby="{id}-title"
			tabindex="-1"
		>
			<div class="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
				<h3 id="{id}-title" class="text-lg font-semibold text-slate-900">{title}</h3>
				{#if dismissible}
					<button
						type="button"
						class="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
						aria-label="Close"
						onclick={close}
					>
						<AdminIcon name="close" size={18} />
					</button>
				{/if}
			</div>
			<div class="min-h-0 flex-1 overflow-y-auto px-6 py-4">
				{@render children?.()}
			</div>
			{#if footer}
				<div class="flex flex-wrap justify-end gap-3 border-t border-slate-200 px-6 py-4">
					{@render footer()}
				</div>
			{/if}
		</div>
	</div>
{/if}
