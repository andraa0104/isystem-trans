<script lang="ts">
  import { fly } from 'svelte/transition';
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { MENUS, ROLE_LABEL } from '#lib/config/menus';
  import ThemeToggle from '#lib/components/ui/ThemeToggle.svelte';
  import {
    Menu,
    PanelLeftClose,
    PanelLeftOpen,
    Bell,
    ChevronDown,
    User,
    LogOut,
    CalendarDays,
    Shield,
    Sparkles
  } from '@lucide/svelte';

  let {
    collapsed = false,
    onmenu,
    ontoggle,
    onlogout
  }: { collapsed?: boolean; onmenu: () => void; ontoggle: () => void; onlogout: () => void } = $props();

  let menuOpen = $state(false);

  const current = $derived(
    MENUS.find((m) => page.url.pathname === m.route || page.url.pathname.startsWith(m.route + '/'))
  );
  const isProfilePage = $derived(page.url.pathname.startsWith('/profile'));

  const pageTitle = $derived(
    current?.name ?? (isProfilePage ? 'Profile Akun' : 'isystem trans')
  );
  const pageGroup = $derived(
    current?.group ?? (isProfilePage ? 'Akun Pengguna' : 'Panel Admin')
  );

  const today = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const initials = $derived(
    (auth.user?.name ?? '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0] ?? '')
      .join('')
      .toUpperCase() || '?'
  );

  const roleDisplay = $derived(
    auth.user ? (ROLE_LABEL[auth.user.role] ?? auth.user.role) : ''
  );

  // Sinkronkan warna emblem 3D halaman aktif dengan grup di Sidebar
  function getGroupBadgeGradient(groupName: string) {
    switch (groupName) {
      case 'Utama':
        return 'from-blue-400 via-brand-500 to-indigo-600 shadow-[0_6px_14px_-2px_rgba(59,130,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.65)]';
      case 'Operasional':
        return 'from-cyan-400 via-sky-500 to-blue-600 shadow-[0_6px_14px_-2px_rgba(14,165,233,0.55),inset_0_1px_1px_rgba(255,255,255,0.65)]';
      case 'Akuntansi':
        return 'from-emerald-400 via-teal-500 to-cyan-600 shadow-[0_6px_14px_-2px_rgba(16,185,129,0.55),inset_0_1px_1px_rgba(255,255,255,0.65)]';
      case 'Master Data':
        return 'from-indigo-400 via-violet-500 to-purple-600 shadow-[0_6px_14px_-2px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.65)]';
      default:
        return 'from-fuchsia-400 via-purple-500 to-violet-600 shadow-[0_6px_14px_-2px_rgba(192,38,211,0.55),inset_0_1px_1px_rgba(255,255,255,0.65)]';
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && menuOpen) menuOpen = false;
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- Floating 3D Liquid-Glass Topbar Wrapper (Sejajar dengan Floating Sidebar top-3) -->
<div class="no-print sticky top-0 z-30 px-4 pt-3 sm:px-6">
  <header
    class="topbar-3d relative flex h-[66px] items-center gap-3.5 rounded-[24px] border border-slate-200/80 bg-white/85 px-3.5 text-slate-700 backdrop-blur-2xl transition-all duration-300 sm:px-5 dark:border-white/15 dark:bg-slate-950/88 dark:text-slate-200"
  >
    <!-- Inner Clipped Decorative Layer (Aurora Orbs & Glossy Specular Sheen — tidak memotong dropdown) -->
    <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      <div class="absolute -top-12 left-16 size-44 rounded-full bg-brand-500/15 blur-3xl dark:bg-brand-500/25"></div>
      <div class="absolute -right-10 -bottom-14 size-44 rounded-full bg-violet-500/15 blur-3xl dark:bg-violet-500/20"></div>
      <!-- Top Glossy Specular Dome Reflection -->
      <div class="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/50 to-transparent dark:from-white/[0.09]"></div>
      <!-- Top Rim Crystal Line -->
      <div class="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent dark:via-white/45"></div>
    </div>

    <!-- Left Controls: Mobile Drawer / Desktop Collapse Toggle (3D Tactile Tile) -->
    <button
      type="button"
      onclick={onmenu}
      class="relative inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-500 hover:bg-brand-600 hover:text-white hover:shadow-md lg:hidden dark:border-white/15 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-brand-400 dark:hover:bg-brand-500 dark:hover:text-white"
      aria-label="Buka menu navigasi"
    >
      <Menu class="size-[18px]" strokeWidth={2.1} />
    </button>

    <button
      type="button"
      onclick={ontoggle}
      class="relative hidden size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-500 hover:bg-brand-600 hover:text-white hover:shadow-md lg:inline-flex dark:border-white/15 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-brand-400 dark:hover:bg-brand-500 dark:hover:text-white"
      title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
      aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
    >
      {#if collapsed}
        <PanelLeftOpen class="size-[18px]" strokeWidth={2.1} />
      {:else}
        <PanelLeftClose class="size-[18px]" strokeWidth={2.1} />
      {/if}
    </button>

    <!-- Divider -->
    <div class="hidden h-7 w-px bg-gradient-to-b from-transparent via-slate-200 to-transparent sm:block dark:via-white/15"></div>

    <!-- Active Page 3D Emblem + Breadcrumb Title -->
    <div class="relative flex min-w-0 items-center gap-3">
      <div
        class="relative hidden size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br text-white ring-1 ring-white/25 sm:flex {getGroupBadgeGradient(pageGroup)}"
      >
        <span class="pointer-events-none absolute inset-x-0.5 top-0.5 h-[45%] rounded-t-[9px] bg-gradient-to-b from-white/45 to-transparent"></span>
        {#if current}
          <current.icon class="relative size-[18px]" strokeWidth={2.1} />
        {:else}
          <User class="relative size-[18px]" strokeWidth={2.1} />
        {/if}
      </div>

      <div class="min-w-0 leading-tight">
        <div class="hidden items-center gap-1.5 sm:flex">
          <span class="text-[10px] font-extrabold tracking-[0.14em] text-brand-600 uppercase dark:text-brand-300">
            {pageGroup}
          </span>
        </div>
        <h1 class="truncate text-[15px] font-extrabold tracking-tight text-slate-900 sm:text-base dark:text-white">
          {pageTitle}
        </h1>
      </div>
    </div>

    <!-- Right Cluster: Date Capsule, Theme Toggle, Notifications & 3D User Menu -->
    <div class="relative ml-auto flex items-center gap-2 sm:gap-2.5">
      <!-- Frosted Date Capsule -->
      <div
        class="hidden items-center gap-2 rounded-xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/90 px-3 py-2 text-xs font-semibold text-slate-600 shadow-[0_2px_8px_-3px_rgba(15,23,42,0.08),inset_0_1px_1px_rgba(255,255,255,0.9)] xl:flex dark:border-white/12 dark:from-white/[0.08] dark:to-white/[0.02] dark:text-slate-300 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.18)]"
      >
        <CalendarDays class="size-3.5 text-brand-500 dark:text-cyan-300" strokeWidth={2.1} />
        <span>{today}</span>
      </div>

      <!-- 3D Theme Toggle Tile -->
      <ThemeToggle
        class="size-10 border border-slate-200 bg-slate-100 text-slate-700 shadow-xs hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-500 hover:text-white hover:shadow-md dark:border-white/15 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-amber-400 dark:hover:bg-amber-500 dark:hover:text-white"
      />

      <!-- 3D Notification Bell Tile -->
      <button
        type="button"
        class="relative inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-500 hover:bg-brand-600 hover:text-white hover:shadow-md dark:border-white/15 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-brand-400 dark:hover:bg-brand-500 dark:hover:text-white"
        title="Notifikasi Sistem"
        aria-label="Notifikasi"
      >
        <Bell class="size-[18px]" strokeWidth={2.1} />
        <span class="absolute top-2 right-2 flex size-2">
          <span class="absolute inline-flex size-full animate-ping rounded-full bg-rose-400 opacity-75"></span>
          <span class="relative inline-flex size-2 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]"></span>
        </span>
      </button>

      <!-- 3D Glossy User Profile Prism Trigger & Dropdown -->
      <div class="relative">
        <button
          type="button"
          onclick={() => (menuOpen = !menuOpen)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          class="group relative flex items-center gap-2.5 overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white to-slate-50/90 py-1.5 pr-3 pl-1.5 text-left shadow-[0_6px_16px_-6px_rgba(15,23,42,0.12),inset_0_1px_1px_rgba(255,255,255,0.9)] transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-white/15 dark:from-white/[0.12] dark:to-white/[0.03] dark:shadow-[0_8px_20px_-6px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] dark:hover:border-white/25"
        >
          <!-- 3D Sculpted Squircle Avatar -->
          <div
            class="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-sky-400 via-brand-600 to-violet-600 text-xs font-extrabold text-white shadow-[0_4px_12px_-2px_rgba(59,130,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.65)] ring-1 ring-white/25"
          >
            <span class="pointer-events-none absolute inset-x-0.5 top-0.5 h-[45%] rounded-t-[9px] bg-gradient-to-b from-white/45 to-transparent"></span>
            <span class="relative">{initials}</span>
          </div>

          <div class="hidden min-w-0 leading-tight sm:block">
            <p class="max-w-32 truncate text-xs font-bold text-slate-900 dark:text-white">
              {auth.user?.name}
            </p>
            <p class="mt-0.5 truncate text-[10px] font-semibold text-slate-500 dark:text-slate-300/80">
              {roleDisplay}
            </p>
          </div>

          <ChevronDown
            class="size-4 text-slate-400 transition-transform duration-200 group-hover:text-slate-700 dark:group-hover:text-white {menuOpen ? 'rotate-180 text-brand-500' : ''}"
          />
        </button>

        {#if menuOpen}
          <!-- Invisible Backdrop to Close Dropdown -->
          <button
            type="button"
            class="fixed inset-0 z-30 cursor-default"
            aria-label="Tutup menu akun"
            onclick={() => (menuOpen = false)}
          ></button>

          <!-- Floating 3D Liquid-Glass Dropdown Menu -->
          <div
            role="menu"
            transition:fly={{ y: 8, duration: 180 }}
            class="dropdown-3d absolute right-0 z-40 mt-2.5 w-64 overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 p-2 backdrop-blur-2xl dark:border-white/15 dark:bg-slate-900/95"
          >
            <!-- Top Glossy Edge -->
            <div class="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent dark:via-white/40"></div>

            <!-- User Summary Header inside Dropdown -->
            <div class="mb-1.5 flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <div
                class="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-sky-400 via-brand-600 to-violet-600 text-xs font-extrabold text-white shadow-sm ring-1 ring-white/25"
              >
                <span class="pointer-events-none absolute inset-x-0.5 top-0.5 h-[45%] rounded-t-[9px] bg-gradient-to-b from-white/45 to-transparent"></span>
                <span class="relative">{initials}</span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1">
                  <p class="truncate text-sm font-bold text-slate-900 dark:text-white">{auth.user?.name}</p>
                  <Sparkles class="size-3 shrink-0 text-brand-500 dark:text-cyan-300" />
                </div>
                <p class="truncate text-xs text-slate-500 dark:text-slate-400">@{auth.user?.username}</p>
                <span class="mt-1 inline-flex items-center gap-1 rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
                  <Shield class="size-2.5" />
                  {roleDisplay}
                </span>
              </div>
            </div>

            <!-- Profile Action -->
            <a
              href="/profile"
              role="menuitem"
              onclick={() => (menuOpen = false)}
              class="group flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-100/90 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/[0.08] dark:hover:text-white"
            >
              <span class="flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-2xs transition group-hover:border-brand-500 group-hover:bg-brand-600 group-hover:text-white dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:group-hover:border-brand-400 dark:group-hover:bg-brand-500">
                <User class="size-4" strokeWidth={2.1} />
              </span>
              <div class="leading-tight">
                <p>Profile</p>
                <p class="text-[11px] font-normal text-slate-400">Ubah nama, username &amp; sandi</p>
              </div>
            </a>

            <!-- Logout Action -->
            <button
              type="button"
              role="menuitem"
              onclick={() => {
                menuOpen = false;
                onlogout();
              }}
              class="group mt-1 flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm font-semibold text-red-600 transition-all hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/12"
            >
              <span class="flex size-8 items-center justify-center rounded-lg border border-red-200/80 bg-red-50/70 text-red-600 transition group-hover:border-red-500 group-hover:bg-red-600 group-hover:text-white dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-400 dark:group-hover:bg-red-500 dark:group-hover:text-white">
                <LogOut class="size-4" strokeWidth={2.1} />
              </span>
              <div class="leading-tight">
                <p>Keluar</p>
                <p class="text-[11px] font-normal text-red-400/80">Akhiri sesi login saat ini</p>
              </div>
            </button>
          </div>
        {/if}
      </div>
    </div>
  </header>
</div>

<style>
  .topbar-3d {
    box-shadow:
      0 18px 42px -12px rgba(15, 23, 42, 0.12),
      inset 0 1.5px 1px rgba(255, 255, 255, 0.9);
  }

  :global(.dark) .topbar-3d {
    box-shadow:
      0 22px 50px -12px rgba(2, 6, 23, 0.72),
      0 0 0 1px rgba(255, 255, 255, 0.06),
      inset 0 1.5px 1px rgba(255, 255, 255, 0.3),
      inset 0 -1px 2px rgba(0, 0, 0, 0.45);
  }

  .dropdown-3d {
    box-shadow:
      0 24px 50px -12px rgba(15, 23, 42, 0.22),
      inset 0 1px 1px rgba(255, 255, 255, 0.9);
  }

  :global(.dark) .dropdown-3d {
    box-shadow:
      0 26px 60px -12px rgba(0, 0, 0, 0.8),
      0 0 0 1px rgba(255, 255, 255, 0.06),
      inset 0 1px 1px rgba(255, 255, 255, 0.25);
  }
</style>
