<script lang="ts">
  // Port Magic UI "Border Beam" ke Svelte 5
  let {
    size = 120,
    duration = 6,
    from = '#59a1ff',
    to = '#8b5cf6',
    borderWidth = 1.5
  }: { size?: number; duration?: number; from?: string; to?: string; borderWidth?: number } = $props();
</script>

<div
  class="pointer-events-none absolute inset-0 rounded-[inherit] border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"
  style="border-width: {borderWidth}px; border-style: solid;"
>
  <div
    class="animate-beam absolute aspect-square"
    style="width: {size}px; offset-path: rect(0 auto auto 0 round {size}px); animation-duration: {duration}s; background: linear-gradient(to left, {from}, {to}, transparent);"
  ></div>
</div>
