<script lang="ts">
  import { Sparkles, KeyRound, Eye, EyeOff, FlaskConical, Save } from '@lucide/svelte';

  let apiKey = $state('');
  let showKey = $state(false);
  let model = $state('gemini-2.5-flash');
  let ocrEnabled = $state(true);
  let threshold = $state(0.75);

  const models = ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'];
</script>

<div class="mx-auto max-w-3xl space-y-5">
  <div class="flex items-start gap-4">
    <div class="flex size-11 items-center justify-center rounded-2xl bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300"><Sparkles class="size-5" /></div>
    <div>
      <h2 class="text-xl font-semibold text-slate-900 dark:text-slate-100">Gemini Vision AI</h2>
      <p class="text-sm text-slate-500 dark:text-slate-400">Konfigurasi OCR odometer untuk aplikasi driver.</p>
    </div>
  </div>

  <div class="space-y-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
    <div>
      <label for="apikey" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Gemini API Key</label>
      <div class="relative">
        <KeyRound class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
        <input
          id="apikey"
          type={showKey ? 'text' : 'password'}
          bind:value={apiKey}
          placeholder="AIza..."
          class="w-full rounded-xl border border-slate-200 dark:border-slate-800 py-2.5 pr-11 pl-10 text-sm focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20 focus:outline-none"
        />
        <button type="button" onclick={() => (showKey = !showKey)} class="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label="Tampilkan key">
          {#if showKey}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
        </button>
      </div>
      <p class="mt-1.5 text-xs text-slate-400">Disimpan terenkripsi (AES-256-GCM) di server. Kosongkan jika tidak ingin mengubah.</p>
    </div>

    <div>
      <label for="model" class="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Model Vision Aktif</label>
      <select id="model" bind:value={model} class="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm focus:border-brand-400 focus:outline-none">
        {#each models as m}<option value={m}>{m}</option>{/each}
      </select>
      <p class="mt-1.5 text-xs text-slate-400">Daftar akan dimuat langsung dari <code>models.list()</code> setelah API key tersimpan.</p>
    </div>

    <div class="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
      <div>
        <p class="text-sm font-medium text-slate-800 dark:text-slate-100">Aktifkan OCR Odometer</p>
        <p class="text-xs text-slate-500 dark:text-slate-400">Jika nonaktif, driver mengisi KM secara manual.</p>
      </div>
      <button
        role="switch"
        aria-checked={ocrEnabled}
        aria-label="Aktifkan OCR"
        onclick={() => (ocrEnabled = !ocrEnabled)}
        class="relative h-6 w-11 rounded-full transition {ocrEnabled ? 'bg-brand-600' : 'bg-slate-300'}"
      >
        <span class="absolute top-0.5 left-0.5 size-5 rounded-full bg-white dark:bg-slate-900 shadow transition {ocrEnabled ? 'translate-x-5' : ''}"></span>
      </button>
    </div>

    <div>
      <div class="mb-1.5 flex items-center justify-between">
        <label for="thr" class="text-sm font-medium text-slate-700 dark:text-slate-200">Batas Minimum Confidence</label>
        <span class="rounded-md bg-brand-50 dark:bg-brand-500/15 px-2 py-0.5 text-sm font-semibold text-brand-700 dark:text-brand-300">{threshold.toFixed(2)}</span>
      </div>
      <input id="thr" type="range" min="0" max="1" step="0.05" bind:value={threshold} class="w-full accent-brand-600" />
      <p class="mt-1 text-xs text-slate-400">Hasil di bawah angka ini ditandai amber (perlu verifikasi manual).</p>
    </div>

    <div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 dark:border-slate-800 pt-5">
      <button class="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
        <FlaskConical class="size-4" /> Test Model Ready
      </button>
      <button class="flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
        <Save class="size-4" /> Simpan Pengaturan
      </button>
    </div>
  </div>
</div>
