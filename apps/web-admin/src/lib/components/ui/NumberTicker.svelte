<script lang="ts">
  // Port Magic UI "Number Ticker" ke Svelte 5
  let {
    value,
    prefix = '',
    suffix = '',
    decimals = 0,
    duration = 1400
  }: { value: number; prefix?: string; suffix?: string; decimals?: number; duration?: number } = $props();

  let display = $state(0);

  $effect(() => {
    const target = value;
    const start = performance.now();
    const from = display;
    let raf = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      display = from + (target - from) * eased;
      if (p < 1) raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  });

  const formatted = $derived(
    display.toLocaleString('id-ID', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  );
</script>

<span class="tabular-nums">{prefix}{formatted}{suffix}</span>
