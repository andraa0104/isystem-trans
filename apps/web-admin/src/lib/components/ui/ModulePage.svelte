<script lang="ts">
  import type { Component, Snippet } from 'svelte';
  import { auth } from '#lib/stores/auth.svelte';
  import { Plus, Search, Download, Inbox } from '@lucide/svelte';

  let {
    menuCode,
    title,
    description,
    icon: Icon,
    columns,
    actionLabel = 'Tambah Data',
    filters = [],
    emptyText = 'Belum ada data.',
    toolbar,
    extra
  }: {
    menuCode: string;
    title: string;
    description: string;
    icon: Component<any>;
    columns: string[];
    actionLabel?: string;
    filters?: string[];
    emptyText?: string;
    toolbar?: Snippet;
    extra?: Snippet;
  } = $props();

  let activeFilter = $state('Semua');
  let query = $state('');
</script>

<div class="space-y-5">
  <div class="flex flex-wrap items-start justify-between gap-4">
    <div class="flex items-start gap-4">
      <div class="flex size-11 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300">
        <Icon class="size-5" />
      </div>
      <div>
        <h2 class="text-xl font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400">{description}</p>
      </div>
    </div>
    <div class="flex items-center gap-2">
      {@render toolbar?.()}
      <button class="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
        <Download class="size-4" /> Ekspor
      </button>
      {#if auth.can(menuCode, 'create')}
        <button class="flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-brand-600/30 hover:bg-brand-700">
          <Plus class="size-4" /> {actionLabel}
        </button>
      {/if}
    </div>
  </div>

  {@render extra?.()}

  <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 p-4">
      <div class="flex flex-wrap gap-1.5">
        {#each ['Semua', ...filters] as f}
          <button
            onclick={() => (activeFilter = f)}
            class="rounded-lg px-3 py-1.5 text-xs font-medium transition
              {activeFilter === f ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'}"
          >
            {f}
          </button>
        {/each}
      </div>
      <div class="relative">
        <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
        <input
          bind:value={query}
          placeholder="Cari..."
          class="w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 py-2 pr-3 pl-9 text-sm focus:border-brand-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
        />
      </div>
    </div>

    <!-- Tabel statis ringan (PRD: tabel padat tanpa animasi berat) -->
    <div class="overflow-x-auto">
      <table class="w-full text-left text-sm">
        <thead class="bg-slate-50 dark:bg-slate-800/60 text-xs tracking-wide text-slate-500 dark:text-slate-400 uppercase">
          <tr>
            {#each columns as col}
              <th class="px-4 py-3 font-semibold whitespace-nowrap">{col}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colspan={columns.length} class="px-4 py-16">
              <div class="flex flex-col items-center text-center">
                <div class="mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
                  <Inbox class="size-6" />
                </div>
                <p class="text-sm font-medium text-slate-700 dark:text-slate-200">{emptyText}</p>
                <p class="mt-1 text-xs text-slate-400">Data akan tampil setelah modul terhubung ke API.</p>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
      <span>0 data</span>
      <span>Halaman 1 dari 1</span>
    </div>
  </div>
</div>
