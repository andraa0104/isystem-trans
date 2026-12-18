<script lang="ts">
  import { fade, scale } from 'svelte/transition';
  import {
    ZoomIn,
    ZoomOut,
    RotateCw,
    RotateCcw,
    ExternalLink,
    X,
    Move
  } from '@lucide/svelte';

  let {
    open = $bindable(false),
    imageUrl = '',
    title = 'Bukti Struk / Foto',
    subtitle = ''
  }: {
    open: boolean;
    imageUrl: string;
    title?: string;
    subtitle?: string;
  } = $props();

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
  const SERVER_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');

  let zoom = $state(1);
  let rotation = $state(0);
  let panX = $state(0);
  let panY = $state(0);
  let dragging = $state(false);
  let dragStartX = 0;
  let dragStartY = 0;

  const resolvedUrl = $derived.by(() => {
    if (!imageUrl) return '';
    if (
      imageUrl.startsWith('http://') ||
      imageUrl.startsWith('https://') ||
      imageUrl.startsWith('data:')
    ) {
      return imageUrl;
    }
    return `${SERVER_ORIGIN}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
  });

  $effect(() => {
    if (open) {
      zoom = 1;
      rotation = 0;
      panX = 0;
      panY = 0;
    }
  });

  function setZoom(level: number) {
    zoom = Math.min(4, Math.max(0.75, level));
    if (zoom <= 1) {
      panX = 0;
      panY = 0;
    }
  }

  function resetView() {
    zoom = 1;
    rotation = 0;
    panX = 0;
    panY = 0;
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    setZoom(zoom + delta);
  }

  function onPointerDown(e: PointerEvent) {
    if (zoom <= 1) return;
    dragging = true;
    dragStartX = e.clientX - panX;
    dragStartY = e.clientY - panY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent) {
    if (!dragging) return;
    panX = e.clientX - dragStartX;
    panY = e.clientY - dragStartY;
  }

  function onPointerUp() {
    dragging = false;
  }

  function onKeydown(e: KeyboardEvent) {
    if (!open) return;
    if (e.key === 'Escape') open = false;
    if (e.key === '+' || e.key === '=') setZoom(zoom + 0.5);
    if (e.key === '-') setZoom(zoom - 0.5);
  }
</script>

<svelte:window onkeydown={onKeydown} />

{#if open && resolvedUrl}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget) open = false;
    }}
    class="no-print fixed inset-0 z-50 flex flex-col bg-slate-950/85 p-4 backdrop-blur-md sm:p-6"
  >
    <!-- Top Glass Control Toolbar -->
    <div
      transition:scale={{ duration: 180, start: 0.97 }}
      class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-slate-900/90 px-5 py-3 text-white shadow-2xl backdrop-blur-xl"
    >
      <div class="min-w-0">
        <p class="truncate text-sm font-bold text-white">{title}</p>
        {#if subtitle}
          <p class="truncate text-xs text-slate-400">{subtitle}</p>
        {/if}
      </div>

      <!-- Preset Zoom Pills (PRD: 1x / 2x / 3x) + Rotate & Actions -->
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onclick={() => setZoom(zoom - 0.5)}
          class="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/15 hover:text-white"
          title="Perkecil"
          aria-label="Perkecil"
        >
          <ZoomOut class="size-4" />
        </button>

        {#each [1, 2, 3] as preset}
          <button
            type="button"
            onclick={() => setZoom(preset)}
            class="rounded-xl px-3 py-1.5 text-xs font-bold transition
              {Math.abs(zoom - preset) < 0.1
                ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/40'
                : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white'}"
          >
            {preset}x
          </button>
        {/each}

        <button
          type="button"
          onclick={() => setZoom(zoom + 0.5)}
          class="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/15 hover:text-white"
          title="Perbesar"
          aria-label="Perbesar"
        >
          <ZoomIn class="size-4" />
        </button>

        <div class="mx-1 h-5 w-px bg-white/15"></div>

        <button
          type="button"
          onclick={() => (rotation = (rotation + 90) % 360)}
          class="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/15 hover:text-white"
          title="Putar 90°"
          aria-label="Putar 90 derajat"
        >
          <RotateCw class="size-4" />
        </button>

        <button
          type="button"
          onclick={resetView}
          class="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/15 hover:text-white"
          title="Reset tampilan"
          aria-label="Reset tampilan"
        >
          <RotateCcw class="size-4" />
        </button>

        <a
          href={resolvedUrl}
          target="_blank"
          rel="noreferrer"
          class="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/15 hover:text-white"
          title="Buka gambar asli di tab baru"
          aria-label="Buka di tab baru"
        >
          <ExternalLink class="size-4" />
        </a>

        <button
          type="button"
          onclick={() => (open = false)}
          class="ml-1 rounded-xl border border-white/15 bg-red-500/20 p-2 text-red-200 transition hover:bg-red-500 hover:text-white"
          title="Tutup (Esc)"
          aria-label="Tutup"
        >
          <X class="size-4" />
        </button>
      </div>
    </div>

    <!-- Interactive Pan & Zoom Viewport -->
    <div
      onwheel={onWheel}
      onpointerdown={onPointerDown}
      onpointermove={onPointerMove}
      onpointerup={onPointerUp}
      onpointercancel={onPointerUp}
      class="relative mx-auto mt-3 flex w-full max-w-6xl flex-1 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-slate-900/60 select-none
        {zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'}"
    >
      <img
        src={resolvedUrl}
        alt={title}
        draggable="false"
        style="transform: translate({panX}px, {panY}px) scale({zoom}) rotate({rotation}deg);"
        class="max-h-[75vh] max-w-full rounded-xl object-contain shadow-2xl transition-transform duration-75"
      />

      {#if zoom > 1}
        <div class="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/80 px-3.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur">
          <Move class="size-3.5 text-brand-400" />
          <span>Tahan &amp; geser gambar untuk menginspeksi angka nota ({Math.round(zoom * 100)}%)</span>
        </div>
      {/if}
    </div>
  </div>
{/if}
