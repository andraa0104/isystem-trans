<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';

  onMount(() => {
    const id = page.params.spjId;
    goto(`/settlements?spjId=${encodeURIComponent(id ?? '')}`, { replaceState: true });
  });
</script>
