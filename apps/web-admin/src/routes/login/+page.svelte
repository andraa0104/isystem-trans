<script lang="ts">
  import { goto } from '$app/navigation';
  import { auth } from '#lib/stores/auth.svelte';
  import Spotlight from '#lib/components/ui/Spotlight.svelte';
  import BorderBeam from '#lib/components/ui/BorderBeam.svelte';
  import TruckScene from '#lib/components/ui/TruckScene.svelte';
  import ThemeToggle from '#lib/components/ui/ThemeToggle.svelte';
  import FloatingOrnaments from '#lib/components/ui/FloatingOrnaments.svelte';
  import { Truck, User, Lock, Eye, EyeOff, LoaderCircle, TriangleAlert } from '@lucide/svelte';

  let username = $state('');
  let password = $state('');
  let showPassword = $state(false);
  let loading = $state(false);
  let error = $state('');

  $effect(() => {
    if (auth.ready && auth.isAuthenticated) goto('/dashboard', { replaceState: true });
  });

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    if (!username.trim() || !password) {
      error = 'Username dan password wajib diisi.';
      return;
    }
    loading = true;
    try {
      await auth.login(username, password);
      await goto('/dashboard', { replaceState: true });
    } catch (err) {
      error = err instanceof Error ? err.message : 'Terjadi kesalahan.';
    } finally {
      loading = false;
    }
  }
</script>

<svelte:head><title>Login — isystem trans</title></svelte:head>

<div class="relative grid min-h-screen w-full overflow-hidden bg-slate-50 [--grid:#e2e8f0] lg:grid-cols-[1.3fr_1fr] dark:bg-slate-950 dark:[--grid:#1e293b]">
  <!-- Grid + Spotlight background -->
  <div
    class="pointer-events-none absolute inset-0 opacity-40 [background-image:linear-gradient(to_right,var(--grid)_1px,transparent_1px),linear-gradient(to_bottom,var(--grid)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]"
  ></div>
  <Spotlight fill="#59a1ff" />
  <FloatingOrnaments />
  <ThemeToggle class="absolute top-4 right-4 z-20 border border-slate-200 bg-white/80 text-slate-600 backdrop-blur hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10" />

    <!-- Ilustrasi animasi -->
    <div class="relative z-10 hidden flex-col justify-center px-12 py-10 text-slate-900 lg:flex dark:text-white xl:px-20">
      <div class="mb-2 inline-flex w-fit items-center gap-3 rounded-2xl border border-slate-200 bg-white/70 px-4 py-2 backdrop-blur dark:border-white/10 dark:bg-white/5">
        <Truck class="size-5 text-brand-600 dark:text-brand-300" />
        <span class="text-sm font-medium tracking-wide text-slate-700 dark:text-slate-200">PT. Semesta Jaya Transport</span>
      </div>
      <h1 class="text-5xl font-bold tracking-tight">
        <span class="bg-gradient-to-r from-slate-900 via-brand-700 to-violet-600 bg-clip-text dark:from-white dark:via-brand-200 dark:to-violet-300 text-transparent">isystem trans</span>
      </h1>
      <p class="mt-2 max-w-md text-slate-500 dark:text-slate-400">Fleet, SPJ, Trip Accounting &amp; Real-Time GPS Tracking.</p>
      <div class="mt-6"><TruckScene /></div>
    </div>

    <!-- Login card -->
    <div class="relative z-10 flex items-center justify-center border-slate-200 bg-white/50 px-4 py-6 backdrop-blur-sm sm:px-8 lg:border-l dark:border-white/5 dark:bg-slate-950/40">
    <div class="relative mx-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200 bg-white p-10 shadow-xl shadow-slate-900/5 backdrop-blur-xl sm:p-14 dark:border-white/10 dark:bg-white/[0.06] dark:shadow-2xl">
      <BorderBeam size={180} duration={7} />

      <div class="mb-10">
        <div class="mb-6 flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-violet-600 shadow-lg shadow-brand-600/30">
          <Truck class="size-8 text-white" />
        </div>
        <h2 class="text-4xl font-semibold text-slate-900 dark:text-white">Selamat datang</h2>
        <p class="mt-2 text-lg text-slate-500 dark:text-slate-400">Masuk ke panel admin isystem trans</p>
      </div>

      <form onsubmit={submit} class="space-y-7" novalidate>
        {#if error}
          <div class="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
            <TriangleAlert class="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        {/if}

        <div class="relative">
          <User class="pointer-events-none absolute top-1/2 left-3.5 z-10 size-5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            id="username"
            type="text"
            autocomplete="username"
            bind:value={username}
            placeholder=" "
            class="peer w-full rounded-xl border border-slate-300 bg-white py-3.5 pr-4 pl-11 text-base text-slate-900 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-slate-900/60 dark:text-white"
          />
          <label
            for="username"
            class="pointer-events-none absolute top-1/2 left-10 -translate-y-1/2 rounded px-1.5 text-base text-slate-400 transition-all duration-200 peer-focus:-top-3.5 peer-focus:left-3 peer-focus:translate-y-0 peer-focus:bg-white peer-focus:font-medium peer-focus:text-brand-600 peer-[:not(:placeholder-shown)]:-top-3.5 peer-[:not(:placeholder-shown)]:left-3 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:bg-white peer-[:not(:placeholder-shown)]:font-medium dark:text-slate-400 dark:peer-focus:bg-slate-950 dark:peer-focus:text-brand-400 dark:peer-[:not(:placeholder-shown)]:bg-slate-950"
          >
            Username
          </label>
        </div>

        <div class="relative">
          <Lock class="pointer-events-none absolute top-1/2 left-3.5 z-10 size-5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autocomplete="current-password"
            bind:value={password}
            placeholder=" "
            class="peer w-full rounded-xl border border-slate-300 bg-white py-3.5 pr-12 pl-11 text-base text-slate-900 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-slate-900/60 dark:text-white"
          />
          <label
            for="password"
            class="pointer-events-none absolute top-1/2 left-10 -translate-y-1/2 rounded px-1.5 text-base text-slate-400 transition-all duration-200 peer-focus:-top-3.5 peer-focus:left-3 peer-focus:translate-y-0 peer-focus:bg-white peer-focus:font-medium peer-focus:text-brand-600 peer-[:not(:placeholder-shown)]:-top-3.5 peer-[:not(:placeholder-shown)]:left-3 peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:bg-white peer-[:not(:placeholder-shown)]:font-medium dark:text-slate-400 dark:peer-focus:bg-slate-950 dark:peer-focus:text-brand-400 dark:peer-[:not(:placeholder-shown)]:bg-slate-950"
          >
            Password
          </label>
          <button
            type="button"
            onclick={() => (showPassword = !showPassword)}
            class="absolute top-1/2 right-3.5 z-10 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
            aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
          >
            {#if showPassword}<EyeOff class="size-5" />{:else}<Eye class="size-5" />{/if}
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          class="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 py-4 text-lg font-semibold text-white shadow-lg shadow-brand-600/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {#if loading}<LoaderCircle class="size-4 animate-spin" /> Memproses...{:else}Masuk{/if}
        </button>
      </form>
    </div>
  </div>
</div>
