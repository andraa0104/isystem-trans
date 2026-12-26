<script lang="ts">
  import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import { fade } from 'svelte/transition';
  import { auth } from '#lib/stores/auth.svelte';
  import { MENUS } from '#lib/config/menus';
  import Sidebar from '#lib/components/layout/Sidebar.svelte';
  import Topbar from '#lib/components/layout/Topbar.svelte';
  import { ShieldAlert, LoaderCircle } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

  let { children } = $props();

  let collapsed = $state(false);
  let mobileOpen = $state(false);

  // Route transition loading inside content area
  let pageLoading = $state(false);
  let loadingTarget = $state('');
  let loadingTimer: ReturnType<typeof setTimeout> | null = null;
  let loadStartedAt = 0;

  beforeNavigate((nav) => {
    const toPath = nav.to?.url.pathname;
    if (!toPath || toPath === page.url.pathname) return;
    const matched = MENUS.find((m) => toPath === m.route || toPath.startsWith(m.route + '/'));
    loadingTarget = matched ? matched.name : 'halaman';
    loadStartedAt = Date.now();
    if (loadingTimer) {
      clearTimeout(loadingTimer);
      loadingTimer = null;
    }
    pageLoading = true;
  });

  afterNavigate(() => {
    if (!pageLoading) return;
    const elapsed = Date.now() - loadStartedAt;
    const remaining = Math.max(0, 320 - elapsed);
    if (loadingTimer) clearTimeout(loadingTimer);
    loadingTimer = setTimeout(() => {
      pageLoading = false;
      loadingTimer = null;
    }, remaining);
  });

  // Route guard: wajib login
  $effect(() => {
    if (auth.ready && !auth.isAuthenticated) goto('/login', { replaceState: true });
  });

  // Presence heartbeat (every 30s while authenticated)
  $effect(() => {
    if (!auth.ready || !auth.isAuthenticated || !auth.token) return;
    const token = auth.token;
    const ping = () => {
      void fetch(`${API_BASE}/users/heartbeat`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      }).catch(() => {});
    };
    ping();
    const timer = setInterval(ping, 30_000);
    return () => clearInterval(timer);
  });

  const currentMenu = $derived(MENUS.find((m) => page.url.pathname === m.route || page.url.pathname.startsWith(m.route + '/')));
  const allowed = $derived(!currentMenu || auth.can(currentMenu.code, 'view'));

  function logout() {
    auth.logout();
    goto('/login', { replaceState: true });
  }
</script>

{#if !auth.ready || !auth.isAuthenticated}
  <div class="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-800/60 text-slate-400">
    <LoaderCircle class="size-6 animate-spin" />
  </div>
{:else}
  <Sidebar bind:collapsed bind:mobileOpen />
  <div class="min-h-screen transition-all duration-300 {collapsed ? 'lg:pl-[96px]' : 'lg:pl-[280px]'}">
    <Topbar {collapsed} onmenu={() => (mobileOpen = true)} ontoggle={() => (collapsed = !collapsed)} onlogout={logout} />
    <main class="relative min-h-[calc(100vh-88px)] p-4 sm:p-6">
      {#if pageLoading}
        <div
          transition:fade={{ duration: 150 }}
          class="fixed inset-y-0 right-0 left-0 z-40 flex items-center justify-center bg-slate-50/75 backdrop-blur-[2px] transition-[left] duration-300 dark:bg-slate-950/75 {collapsed ? 'lg:left-[96px]' : 'lg:left-[280px]'}"
          role="status"
          aria-live="polite"
        >
          <div class="flex flex-col items-center gap-3 rounded-3xl border border-slate-200/90 bg-white px-8 py-6 text-center shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.65)]">
            <div class="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-brand-500 to-violet-600 text-white shadow-lg shadow-brand-500/25">
              <LoaderCircle class="size-6 animate-spin" />
            </div>
            <div>
              <p class="text-sm font-bold text-slate-900 dark:text-white">
                Memuat {loadingTarget}...
              </p>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Sedang menyiapkan halaman yang Anda buka
              </p>
            </div>
          </div>
        </div>
      {/if}

      {#if allowed}
        {@render children()}
      {:else}
        <div class="mx-auto mt-24 max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <ShieldAlert class="mx-auto mb-4 size-10 text-amber-500" />
          <h2 class="text-lg font-semibold text-slate-900 dark:text-slate-100">Akses ditolak</h2>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Anda tidak memiliki izin untuk membuka menu ini. Hubungi Super Admin.</p>
        </div>
      {/if}
    </main>
  </div>
{/if}
