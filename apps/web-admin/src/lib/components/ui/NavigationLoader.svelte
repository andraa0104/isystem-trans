<script lang="ts">
  import { navigating } from '$app/state';
  import { fade, scale } from 'svelte/transition';
  import { MENUS } from '#lib/config/menus';
  import { LoaderCircle } from '@lucide/svelte';

  let progress = $state(0);
  let visible = $state(false);
  let showOverlay = $state(false);
  let targetLabel = $state('');

  let progressTimer: ReturnType<typeof setInterval> | null = null;
  let overlayTimer: ReturnType<typeof setTimeout> | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  function clearTimers() {
    if (progressTimer) {
      clearInterval(progressTimer);
      progressTimer = null;
    }
    if (overlayTimer) {
      clearTimeout(overlayTimer);
      overlayTimer = null;
    }
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  $effect(() => {
    const targetPath = navigating.to?.url.pathname ?? null;

    if (targetPath) {
      clearTimers();

      const matchedMenu = MENUS.find(
        (m) => targetPath === m.route || targetPath.startsWith(m.route + '/')
      );
      targetLabel = matchedMenu ? matchedMenu.name : targetPath === '/login' ? 'Halaman Login' : 'halaman';

      visible = true;
      progress = 18;

      progressTimer = setInterval(() => {
        if (progress < 88) {
          progress += Math.max(1.5, (90 - progress) * 0.14);
        }
      }, 120);

      // Tampilkan badge/overlay kaca jika navigasi berlangsung > 80ms agar tidak berkedip
      overlayTimer = setTimeout(() => {
        showOverlay = true;
      }, 80);
    } else if (visible) {
      clearTimers();
      progress = 100;
      showOverlay = false;

      hideTimer = setTimeout(() => {
        visible = false;
        progress = 0;
      }, 220);
    }

    return () => {
      clearTimers();
    };
  });
</script>

{#if visible}
  <!-- Top Glowing Gradient Progress Bar -->
  <div
    class="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-transparent"
    aria-hidden="true"
  >
    <div
      class="h-full bg-gradient-to-r from-cyan-400 via-brand-500 to-violet-500 shadow-[0_0_12px_rgba(59,130,246,0.75)] transition-all duration-200 ease-out"
      style="width: {progress}%"
    ></div>
  </div>
{/if}

{#if showOverlay}
  <!-- Subtle Glass Backdrop + Floating Loading Pill -->
  <div
    transition:fade={{ duration: 140 }}
    class="pointer-events-none fixed inset-0 z-[99] flex items-center justify-center bg-slate-950/15 backdrop-blur-[2px] dark:bg-slate-950/35"
    role="status"
    aria-live="polite"
  >
    <div
      transition:scale={{ duration: 160, start: 0.94 }}
      class="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white/95 px-5 py-3.5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)] backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/95 dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.75)]"
    >
      <div class="relative flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-brand-500 to-violet-600 text-white shadow-md shadow-brand-500/30">
        <LoaderCircle class="size-5 animate-spin" />
      </div>
      <div class="leading-tight">
        <p class="text-sm font-bold text-slate-900 dark:text-white">
          Memuat {targetLabel}...
        </p>
        <p class="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Mohon tunggu sebentar
        </p>
      </div>
    </div>
  </div>
{/if}
