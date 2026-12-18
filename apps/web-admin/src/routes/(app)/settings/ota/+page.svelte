<script lang="ts">
  import ModulePage from '#lib/components/ui/ModulePage.svelte';
  import { Smartphone, UploadCloud } from '@lucide/svelte';

  let version = $state('');
  let changelog = $state('');
  let mandatory = $state(false);
  let fileName = $state('');

  function onFile(e: Event) {
    fileName = (e.currentTarget as HTMLInputElement).files?.[0]?.name ?? '';
  }
</script>

<ModulePage
  menuCode="ota_releases"
  title="Mobile OTA Update"
  description="Rilis bundle aplikasi driver (Capacitor) tanpa install ulang APK."
  icon={Smartphone}
  actionLabel="Rilis Baru"
  columns={['Versi', 'Changelog', 'Wajib', 'Aktif', 'Diunggah Oleh', 'Tanggal', 'Aksi']}
  emptyText="Belum ada rilis OTA."
>
  {#snippet extra()}
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
      <h3 class="mb-4 font-semibold text-slate-900 dark:text-slate-100">Unggah Rilis Baru</h3>
      <div class="grid gap-5 md:grid-cols-2">
        <div class="space-y-4">
          <div>
            <label for="ver" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Versi (semver)</label>
            <input id="ver" bind:value={version} placeholder="1.0.2" class="w-full rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none" />
          </div>
          <div>
            <label for="cl" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Changelog</label>
            <textarea id="cl" rows="3" bind:value={changelog} class="w-full rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none"></textarea>
          </div>
          <label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <input type="checkbox" bind:checked={mandatory} class="size-4 rounded accent-brand-600" /> Update wajib (tanpa tombol tutup)
          </label>
        </div>
        <label for="zip" class="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-6 text-center hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-500/10">
          <UploadCloud class="mb-2 size-8 text-slate-400" />
          <p class="text-sm font-medium text-slate-700 dark:text-slate-200">{fileName || 'Pilih file dist-{versi}.zip'}</p>
          <p class="mt-1 text-xs text-slate-400">Hasil zip dari apps/mobile-driver/build</p>
          <input id="zip" type="file" accept=".zip" class="hidden" onchange={onFile} />
        </label>
      </div>
    </div>
  {/snippet}
</ModulePage>
