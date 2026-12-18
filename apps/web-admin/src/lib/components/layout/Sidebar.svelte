<script lang="ts">
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { MENUS, GROUP_ORDER } from '#lib/config/menus';
  import { Truck, Sparkles } from '@lucide/svelte';

  let {
    collapsed = $bindable(false),
    mobileOpen = $bindable(false)
  }: { collapsed: boolean; mobileOpen: boolean } = $props();

  let tooltip = $state<{ label: string; group: string; top: number } | null>(null);

  const groups = $derived(
    GROUP_ORDER.map((g) => ({
      name: g,
      items: MENUS.filter((m) => m.group === g && auth.can(m.code, 'view'))
    })).filter((g) => g.items.length > 0)
  );

  const isActive = (route: string) =>
    page.url.pathname === route || page.url.pathname.startsWith(route + '/');

  // Palet 3D Jewel / Glossy Tile per grup menu
  function getGroupAccent(groupName: string) {
    switch (groupName) {
      case 'Utama':
        return {
          tileActive: 'from-blue-400 via-brand-500 to-indigo-600 shadow-[0_6px_16px_-2px_rgba(59,130,246,0.7),inset_0_1px_1px_rgba(255,255,255,0.65)]',
          tileIdle: 'group-hover:from-blue-50 group-hover:to-indigo-100/80 group-hover:text-blue-600 group-hover:border-blue-200 dark:group-hover:from-blue-500/30 dark:group-hover:to-indigo-600/30 dark:group-hover:text-blue-300 dark:group-hover:border-blue-400/30',
          glow: 'shadow-[0_12px_26px_-6px_rgba(37,99,235,0.55),inset_0_1px_1px_rgba(255,255,255,0.45),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
          led: 'from-cyan-300 to-blue-500 shadow-[0_0_12px_rgba(56,189,248,0.95)]',
          dot: 'bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.8)]'
        };
      case 'Operasional':
        return {
          tileActive: 'from-cyan-400 via-sky-500 to-blue-600 shadow-[0_6px_16px_-2px_rgba(14,165,233,0.7),inset_0_1px_1px_rgba(255,255,255,0.65)]',
          tileIdle: 'group-hover:from-cyan-50 group-hover:to-sky-100/80 group-hover:text-cyan-600 group-hover:border-cyan-200 dark:group-hover:from-cyan-500/30 dark:group-hover:to-blue-600/30 dark:group-hover:text-cyan-300 dark:group-hover:border-cyan-400/30',
          glow: 'shadow-[0_12px_26px_-6px_rgba(14,165,233,0.5),inset_0_1px_1px_rgba(255,255,255,0.45),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
          led: 'from-cyan-200 to-sky-400 shadow-[0_0_12px_rgba(34,211,238,0.95)]',
          dot: 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]'
        };
      case 'Akuntansi':
        return {
          tileActive: 'from-emerald-400 via-teal-500 to-cyan-600 shadow-[0_6px_16px_-2px_rgba(16,185,129,0.7),inset_0_1px_1px_rgba(255,255,255,0.65)]',
          tileIdle: 'group-hover:from-emerald-50 group-hover:to-teal-100/80 group-hover:text-emerald-600 group-hover:border-emerald-200 dark:group-hover:from-emerald-500/30 dark:group-hover:to-teal-600/30 dark:group-hover:text-emerald-300 dark:group-hover:border-emerald-400/30',
          glow: 'shadow-[0_12px_26px_-6px_rgba(16,185,129,0.48),inset_0_1px_1px_rgba(255,255,255,0.45),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
          led: 'from-emerald-200 to-teal-400 shadow-[0_0_12px_rgba(52,211,153,0.95)]',
          dot: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
        };
      case 'Master Data':
        return {
          tileActive: 'from-indigo-400 via-violet-500 to-purple-600 shadow-[0_6px_16px_-2px_rgba(139,92,246,0.7),inset_0_1px_1px_rgba(255,255,255,0.65)]',
          tileIdle: 'group-hover:from-violet-50 group-hover:to-indigo-100/80 group-hover:text-violet-600 group-hover:border-violet-200 dark:group-hover:from-indigo-500/30 dark:group-hover:to-violet-600/30 dark:group-hover:text-indigo-300 dark:group-hover:border-indigo-400/30',
          glow: 'shadow-[0_12px_26px_-6px_rgba(139,92,246,0.5),inset_0_1px_1px_rgba(255,255,255,0.45),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
          led: 'from-violet-200 to-indigo-400 shadow-[0_0_12px_rgba(167,139,250,0.95)]',
          dot: 'bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.8)]'
        };
      default:
        return {
          tileActive: 'from-fuchsia-400 via-purple-500 to-violet-600 shadow-[0_6px_16px_-2px_rgba(192,38,211,0.7),inset_0_1px_1px_rgba(255,255,255,0.65)]',
          tileIdle: 'group-hover:from-fuchsia-50 group-hover:to-purple-100/80 group-hover:text-fuchsia-600 group-hover:border-fuchsia-200 dark:group-hover:from-fuchsia-500/30 dark:group-hover:to-purple-600/30 dark:group-hover:text-fuchsia-300 dark:group-hover:border-fuchsia-400/30',
          glow: 'shadow-[0_12px_26px_-6px_rgba(192,38,211,0.48),inset_0_1px_1px_rgba(255,255,255,0.45),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
          led: 'from-pink-200 to-fuchsia-400 shadow-[0_0_12px_rgba(232,121,249,0.95)]',
          dot: 'bg-fuchsia-400 shadow-[0_0_8px_rgba(232,121,249,0.8)]'
        };
    }
  }

  function showItemTooltip(e: MouseEvent, label: string, group: string) {
    if (!collapsed) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    tooltip = {
      label,
      group,
      top: rect.top + rect.height / 2
    };
  }

  function hideItemTooltip() {
    tooltip = null;
  }
</script>

{#if mobileOpen}
  <button
    class="no-print fixed inset-0 z-30 bg-slate-950/65 backdrop-blur-md lg:hidden"
    aria-label="Tutup menu"
    onclick={() => (mobileOpen = false)}
  ></button>
{/if}

<!-- Floating 3D Liquid-Glass Sidebar Dock -->
<aside
  onmouseleave={hideItemTooltip}
  class="sidebar-3d no-print fixed inset-y-0 left-0 z-40 flex flex-col overflow-hidden border border-slate-200/80 bg-white/85 text-slate-700 backdrop-blur-2xl transition-all duration-300 ease-out dark:border-white/15 dark:bg-slate-950/88 dark:text-slate-200
    lg:top-3 lg:bottom-3 lg:left-3 lg:rounded-[28px]
    {collapsed ? 'lg:w-[82px]' : 'lg:w-[264px]'} w-[264px]
    {mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}"
>
  <!-- Ambient Liquid Aurora Orbs (Refracted Behind Frosted Glass) -->
  <div class="aurora-orb-1 pointer-events-none absolute -top-20 -left-16 size-60 rounded-full bg-brand-500/30 blur-3xl"></div>
  <div class="aurora-orb-2 pointer-events-none absolute top-1/3 -right-20 size-64 rounded-full bg-violet-500/25 blur-3xl"></div>
  <div class="pointer-events-none absolute -bottom-20 left-1/4 size-56 rounded-full bg-cyan-500/20 blur-3xl"></div>

  <!-- Top Glossy Specular Dome Reflection -->
  <div class="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-white/[0.12] via-white/[0.03] to-transparent"></div>
  <!-- Left Vertical Glass Rim Highlight -->
  <div class="pointer-events-none absolute inset-y-6 left-0 w-px bg-gradient-to-b from-transparent via-white/35 to-transparent"></div>

  <!-- 3D Glossy Brand Prism Card -->
  <div class="relative shrink-0 p-3 pb-2">
    <div
      class="relative flex items-center gap-3.5 overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-slate-50/90 p-2.5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.12),inset_0_1px_1px_rgba(255,255,255,0.9)] backdrop-blur-xl dark:border-white/15 dark:from-white/[0.13] dark:to-white/[0.03] dark:shadow-[0_10px_25px_-6px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.35)]
        {collapsed ? 'lg:justify-center lg:p-2' : ''}"
    >
      <!-- Glossy Top Edge Line -->
      <div class="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-white/60"></div>

      <!-- 3D Sculpted Squircle Emblem -->
      <div
        class="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-gradient-to-br from-sky-400 via-brand-600 to-violet-600 shadow-[0_8px_18px_-3px_rgba(59,130,246,0.5),inset_0_1.5px_1.5px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.35)] ring-1 ring-white/25"
      >
        <!-- Glossy Upper Lens Arc -->
        <div class="pointer-events-none absolute inset-x-0.5 top-0.5 h-1/2 rounded-t-[11px] bg-gradient-to-b from-white/50 to-transparent"></div>
        <Truck class="relative size-5.5 text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]" />
      </div>

      {#if !collapsed}
        <div class="min-w-0 flex-1 leading-tight">
          <div class="flex items-center gap-1.5">
            <p class="truncate text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white dark:drop-shadow-xs">
              isystem trans
            </p>
            <Sparkles class="size-3.5 shrink-0 text-brand-500 dark:text-cyan-300" />
          </div>
          <p class="mt-0.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-300/75">
            PT. Semesta Jaya Transport
          </p>
        </div>
      {/if}
    </div>
  </div>

  <!-- Navigation Scroll Area -->
  <nav class="nav-scroll relative flex-1 space-y-5 overflow-y-auto px-3 pt-3 pb-4">
    {#each groups as group (group.name)}
      {@const accent = getGroupAccent(group.name)}
      <div>
        {#if !collapsed}
          <div class="mb-2 flex items-center gap-2 px-3">
            <span class="size-1.5 rounded-full {accent.dot}"></span>
            <p class="text-[10px] font-extrabold tracking-[0.16em] text-slate-400 uppercase dark:text-slate-400/90">
              {group.name}
            </p>
            <div class="h-px flex-1 bg-gradient-to-r from-slate-200 to-transparent dark:from-white/10"></div>
          </div>
        {:else}
          <div class="mx-3 mb-2.5 hidden h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent first:hidden lg:block dark:via-white/15"></div>
        {/if}

        <ul class="space-y-1.5">
          {#each group.items as item (item.code)}
            {@const active = isActive(item.route)}
            <li>
              <a
                href={item.route}
                onclick={() => {
                  mobileOpen = false;
                  hideItemTooltip();
                }}
                onmouseenter={(e) => showItemTooltip(e, item.name, group.name)}
                onmouseleave={hideItemTooltip}
                aria-label={item.name}
                class="menu-capsule group relative flex items-center gap-3 overflow-hidden rounded-2xl px-2.5 py-2 text-[13.5px] transition-all duration-200
                  {active
                    ? `border border-slate-200/90 bg-gradient-to-b from-white to-slate-50/90 font-semibold text-slate-900 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.14),inset_0_1px_1px_rgba(255,255,255,0.9)] dark:border-white/25 dark:from-white/[0.22] dark:via-white/[0.11] dark:to-white/[0.05] dark:text-white dark:${accent.glow}`
                    : 'border border-transparent font-medium text-slate-600 hover:-translate-y-[1.5px] hover:border-slate-200/80 hover:bg-white/80 hover:text-slate-900 hover:shadow-[0_6px_14px_-4px_rgba(15,23,42,0.08)] dark:text-slate-300/80 dark:hover:border-white/15 dark:hover:bg-gradient-to-b dark:hover:from-white/[0.11] dark:hover:to-white/[0.03] dark:hover:text-white dark:hover:shadow-[0_10px_20px_-6px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.2)]'}
                  {collapsed ? 'lg:justify-center lg:px-0 lg:py-2' : ''}"
              >
                <!-- Top Specular Gloss Line on Active / Hover -->
                {#if active}
                  <span class="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent"></span>
                {/if}

                <!-- Glossy Shimmer Sweep on Hover -->
                <span
                  class="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
                ></span>

                <!-- 3D Squircle Icon Tile -->
                <span
                  class="relative flex size-9 shrink-0 items-center justify-center rounded-xl transition-all duration-200 group-hover:scale-105
                    {active
                      ? `bg-gradient-to-br text-white ${accent.tileActive}`
                      : 'border border-slate-200 bg-slate-100 text-slate-700 shadow-xs group-hover:border-brand-500 group-hover:bg-brand-600 group-hover:text-white group-hover:shadow-md dark:border-white/15 dark:bg-slate-800/90 dark:text-slate-200 dark:group-hover:border-brand-400 dark:group-hover:bg-brand-500 dark:group-hover:text-white'}"
                >
                  <item.icon class="size-[18px]" strokeWidth={2.1} />
                </span>

                {#if !collapsed}
                  <span class="relative truncate tracking-[0.01em]">{item.name}</span>

                  <!-- 3D Glowing LED Pill Indicator -->
                  {#if active}
                    <span class="ml-auto h-5 w-1.5 shrink-0 rounded-full bg-gradient-to-b {accent.led}"></span>
                  {/if}
                {:else if active}
                  <!-- Mini LED Dot when Collapsed -->
                  <span class="absolute top-1/2 right-1 hidden h-4 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b lg:block {accent.led}"></span>
                {/if}
              </a>
            </li>
          {/each}
        </ul>
      </div>
    {/each}
  </nav>
</aside>

<!-- Unclipped Floating 3D Glass Tooltip (Desktop Collapsed Dock Mode) -->
{#if collapsed && tooltip}
  <div
    style="top: {tooltip.top}px;"
    class="no-print pointer-events-none fixed left-[104px] z-50 hidden -translate-y-1/2 items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-[0_14px_30px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl lg:flex dark:border-white/20 dark:bg-slate-900/90 dark:text-white dark:shadow-[0_14px_30px_-6px_rgba(0,0,0,0.65),inset_0_1px_1px_rgba(255,255,255,0.3)]"
  >
    <span class="text-[10px] font-bold tracking-wider text-brand-600 uppercase dark:text-brand-300">{tooltip.group}</span>
    <span class="text-slate-300 dark:text-white/30">•</span>
    <span>{tooltip.label}</span>
  </div>
{/if}

<style>
  .sidebar-3d {
    box-shadow:
      0 20px 50px -12px rgba(15, 23, 42, 0.14),
      inset 0 1.5px 1px rgba(255, 255, 255, 0.9);
  }

  :global(.dark) .sidebar-3d {
    box-shadow:
      0 26px 60px -12px rgba(2, 6, 23, 0.72),
      0 0 0 1px rgba(255, 255, 255, 0.06),
      inset 0 1.5px 1px rgba(255, 255, 255, 0.32),
      inset 1px 0 1px rgba(255, 255, 255, 0.14),
      inset 0 -1px 2px rgba(0, 0, 0, 0.45);
  }

  .aurora-orb-1 {
    animation: drift 11s ease-in-out infinite alternate;
  }

  .aurora-orb-2 {
    animation: drift 14s ease-in-out infinite alternate-reverse;
  }

  @keyframes drift {
    0% {
      transform: translate(0, 0) scale(1);
    }
    100% {
      transform: translate(16px, 24px) scale(1.15);
    }
  }

  /* Custom sleek glass scrollbar */
  .nav-scroll::-webkit-scrollbar {
    width: 4px;
  }
  .nav-scroll::-webkit-scrollbar-track {
    background: transparent;
  }
  .nav-scroll::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.12);
    border-radius: 9999px;
  }
  .nav-scroll::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 255, 255, 0.25);
  }
</style>
