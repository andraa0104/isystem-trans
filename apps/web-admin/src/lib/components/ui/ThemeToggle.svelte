<script lang="ts">
  import { theme } from '#lib/stores/theme.svelte';
  import { Sun, Moon } from '@lucide/svelte';

  let { class: className = '' }: { class?: string } = $props();
</script>

<button
  type="button"
  onclick={() => theme.toggle()}
  class="inline-flex items-center justify-center rounded-xl transition-all duration-200 {className}"
  title={theme.current === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
  aria-label={theme.current === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
>
  {#if theme.current === 'dark'}
    <Sun class="size-[18px]" strokeWidth={2.1} />
  {:else}
    <Moon class="size-[18px]" strokeWidth={2.1} />
  {/if}
</button>
