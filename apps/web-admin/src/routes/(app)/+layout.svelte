<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { MENUS } from '#lib/config/menus';
  import Sidebar from '#lib/components/layout/Sidebar.svelte';
  import Topbar from '#lib/components/layout/Topbar.svelte';
  import { ShieldAlert, LoaderCircle } from '@lucide/svelte';

  let { children } = $props();

  let collapsed = $state(false);
  let mobileOpen = $state(false);

  // Route guard: wajib login
  $effect(() => {
    if (auth.ready && !auth.isAuthenticated) goto('/login', { replaceState: true });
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
    <main class="p-4 sm:p-6">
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
