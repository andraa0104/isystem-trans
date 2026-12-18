<script lang="ts">
  import { goto } from '$app/navigation';
  import { auth } from '#lib/stores/auth.svelte';

  $effect(() => {
    if (!auth.ready) return;
    goto(auth.isAuthenticated ? '/dashboard' : '/login', { replaceState: true });
  });
</script>
