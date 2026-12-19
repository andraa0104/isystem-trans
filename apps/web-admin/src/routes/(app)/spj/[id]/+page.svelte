<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';

  onMount(() => {
    const id = page.params.id;
    goto(`/spj?spjId=${encodeURIComponent(id ?? '')}`, { replaceState: true });
  });
</script>
