<script lang="ts">
	import { Button } from '../ui';

	interface Props {
		onAdd: () => void;
	}

	let { onAdd }: Props = $props();
</script>

<div class="flex gap-2">
	<Button variant="primary" icon="add" onclick={onAdd} class="min-h-11 sm:min-h-0">Add Block</Button
	>
</div>
