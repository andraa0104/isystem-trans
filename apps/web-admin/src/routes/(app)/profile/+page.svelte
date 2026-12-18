<script lang="ts">
  import { auth } from '#lib/stores/auth.svelte';
  import { ROLE_LABEL } from '#lib/config/menus';
  import { User, AtSign, Lock, Shield, Eye, EyeOff, Save, LoaderCircle, CheckCircle2, TriangleAlert } from '@lucide/svelte';

  let name = $state(auth.user?.name ?? '');
  let username = $state(auth.user?.username ?? '');
  let password = $state('');
  let showPassword = $state(false);
  let saving = $state(false);
  let error = $state('');
  let success = $state('');

  const roleLabel = $derived(auth.user ? ROLE_LABEL[auth.user.role] : '-');

  $effect(() => {
    if (auth.user && !name && !username) {
      name = auth.user.name;
      username = auth.user.username;
    }
  });

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    error = '';
    success = '';

    if (!name.trim() || !username.trim()) {
      error = 'Nama lengkap dan username wajib diisi.';
      return;
    }

    if (password.trim() && password.trim().length < 3) {
      error = 'Password minimal 3 karakter.';
      return;
    }

    saving = true;
    try {
      await auth.updateProfile({
        name: name.trim(),
        username: username.trim(),
        password: password.trim() || undefined
      });
      password = '';
      success = 'Profil berhasil diperbarui.';
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal memperbarui profil.';
    } finally {
      saving = false;
    }
  }
</script>

<svelte:head><title>Profile Akun — isystem trans</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-5">
  <div class="flex items-start gap-4">
    <div class="flex size-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
      <User class="size-5" />
    </div>
    <div>
      <h2 class="text-xl font-semibold text-slate-900 dark:text-slate-100">Profile Akun</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400">Kelola nama lengkap, username, dan password akun Anda.</p>
    </div>
  </div>

  <form onsubmit={handleSubmit} class="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900" novalidate>
    {#if error}
      <div class="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
        <TriangleAlert class="mt-0.5 size-4 shrink-0" />
        <span>{error}</span>
      </div>
    {/if}

    {#if success}
      <div class="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
        <CheckCircle2 class="mt-0.5 size-4 shrink-0" />
        <span>{success}</span>
      </div>
    {/if}

    <div>
      <label for="name" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Nama Lengkap</label>
      <div class="relative">
        <User class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
        <input
          id="name"
          type="text"
          bind:value={name}
          placeholder="Masukkan nama lengkap"
          class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100"
        />
      </div>
    </div>

    <div>
      <label for="username" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Username</label>
      <div class="relative">
        <AtSign class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
        <input
          id="username"
          type="text"
          bind:value={username}
          placeholder="Masukkan username"
          class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100"
        />
      </div>
    </div>

    <div>
      <label for="password" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Password Baru</label>
      <div class="relative">
        <Lock class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
        <input
          id="password"
          type={showPassword ? 'text' : 'password'}
          bind:value={password}
          autocomplete="new-password"
          placeholder="Kosongkan jika tidak ingin mengubah password"
          class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-11 pl-10 text-sm text-slate-900 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100"
        />
        <button
          type="button"
          onclick={() => (showPassword = !showPassword)}
          class="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
        >
          {#if showPassword}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
        </button>
      </div>
    </div>

    <div>
      <label for="role" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Role</label>
      <div class="relative">
        <Shield class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
        <input
          id="role"
          type="text"
          value={roleLabel}
          readonly
          disabled
          class="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 py-2.5 pr-3.5 pl-10 text-sm font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-400"
        />
      </div>
      <p class="mt-1 text-xs text-slate-400">Role hanya dapat dibaca dan diatur oleh Super Admin.</p>
    </div>

    <div class="flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
      <button
        type="submit"
        disabled={saving}
        class="flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/30 transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {#if saving}
          <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
        {:else}
          <Save class="size-4" /> Simpan Perubahan
        {/if}
      </button>
    </div>
  </form>
</div>
