<script lang="ts">
	import AdminChatPanel from '$lib/components/admin/AdminChatPanel.svelte';
	import { SectionHeader } from '$lib/components/admin/ui';

	let { data } = $props();
	const memorial = $derived(data.memorial);
</script>

<SectionHeader title="Chat Moderation" icon="chat" />
<p class="-mt-2 mb-4 text-sm text-slate-500">
	Chat is one thread per memorial (not per stream) — this is the same conversation visitors see on
	the public memorial page.
</p>

<AdminChatPanel memorialId={memorial.id} />
