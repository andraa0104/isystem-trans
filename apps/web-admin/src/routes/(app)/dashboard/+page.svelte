<script lang="ts">
  import { auth } from '#lib/stores/auth.svelte';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import BorderBeam from '#lib/components/ui/BorderBeam.svelte';
  import { Route, Fuel, Truck, ClipboardCheck, Map, FileText } from '@lucide/svelte';

  // Placeholder nol — akan diganti data API (GET /dashboard & /tracking/stream)
  const kpis = [
    { label: 'Trip Aktif', value: 0, suffix: '', prefix: '', icon: Route, tone: 'from-brand-500 to-brand-700', hint: 'SPJ berstatus ON_TRIP' },
    { label: 'BBM Bulan Ini', value: 0, suffix: '', prefix: 'Rp ', icon: Fuel, tone: 'from-amber-500 to-orange-600', hint: 'Total pengisian HOME + GO' },
    { label: 'Armada Siap', value: 0, suffix: ' unit', prefix: '', icon: Truck, tone: 'from-emerald-500 to-teal-600', hint: 'Kendaraan aktif tidak sedang trip' },
    { label: 'Menunggu Settlement', value: 0, suffix: ' SPJ', prefix: '', icon: ClipboardCheck, tone: 'from-violet-500 to-purple-700', hint: 'ARRIVED / belum CLOSED' }
  ];

  const hour = new Date().getHours();
  const greeting = hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 19 ? 'Selamat sore' : 'Selamat malam';
</script>

<div class="space-y-6">
  <div>
    <h2 class="text-2xl font-semibold text-slate-900 dark:text-slate-100">{greeting}, {auth.user?.name?.split(' ')[0]} 👋</h2>
    <p class="text-sm text-slate-500 dark:text-slate-400">Ringkasan operasional armada PT. Semesta Jaya Transport.</p>
  </div>

  <!-- Bento KPI grid -->
  <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    {#each kpis as k, i}
      <div class="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        {#if i === 0}<BorderBeam size={110} duration={5} />{/if}
        <div class="flex items-start justify-between">
          <div>
            <p class="text-sm font-medium text-slate-500 dark:text-slate-400">{k.label}</p>
            <p class="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              <NumberTicker value={k.value} prefix={k.prefix} suffix={k.suffix} />
            </p>
          </div>
          <div class="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br {k.tone} text-white shadow-lg">
            <k.icon class="size-5" />
          </div>
        </div>
        <p class="mt-3 text-xs text-slate-400">{k.hint}</p>
      </div>
    {/each}
  </div>

  <div class="grid gap-4 xl:grid-cols-3">
    <!-- Live fleet map placeholder -->
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 xl:col-span-2">
      <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
        <div>
          <h3 class="font-semibold text-slate-900 dark:text-slate-100">Peta Armada Live</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">Terhubung ke SSE <code>/tracking/stream</code></p>
        </div>
        <span class="flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span class="size-1.5 rounded-full bg-slate-400"></span> Menunggu koneksi
        </span>
      </div>
      <div class="flex h-80 flex-col items-center justify-center bg-[radial-gradient(circle_at_center,#f1f5f9,transparent_70%)] dark:bg-[radial-gradient(circle_at_center,#1e293b,transparent_70%)] text-center">
        <div class="mb-3 flex size-14 items-center justify-center rounded-2xl bg-white dark:bg-slate-900 shadow-sm ring-1 ring-slate-200 dark:ring-slate-700">
          <Map class="size-7 text-slate-400" />
        </div>
        <p class="text-sm font-medium text-slate-700 dark:text-slate-200">Peta Leaflet akan tampil di sini</p>
        <p class="mt-1 max-w-xs text-xs text-slate-400">Marker armada (DA 8700 JE, DA 8701 JE, ...) diperbarui real-time saat driver ON_TRIP.</p>
      </div>
    </div>

    <!-- Status armada -->
    <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div class="border-b border-slate-100 dark:border-slate-800 px-5 py-4">
        <h3 class="font-semibold text-slate-900 dark:text-slate-100">Status Armada</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400">Kendaraan & posisi terakhir</p>
      </div>
      <div class="divide-y divide-slate-100 dark:divide-slate-800">
        {#each [['DA 8700 JE', 'TRUCK'], ['DA 8701 JE', 'TRUCK'], ['KT 8234 BK', 'PICK UP GRANDMAX']] as [plat, tipe]}
          <div class="flex items-center gap-3 px-5 py-3.5">
            <div class="flex size-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"><Truck class="size-4" /></div>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-slate-800 dark:text-slate-100">{plat}</p>
              <p class="text-xs text-slate-400">{tipe}</p>
            </div>
            <span class="rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">Siap</span>
          </div>
        {/each}
      </div>
    </div>
  </div>

  <!-- SPJ terbaru -->
  <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
    <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
      <h3 class="font-semibold text-slate-900 dark:text-slate-100">SPJ Terbaru</h3>
      <a href="/spj" class="text-sm font-medium text-brand-600 dark:text-brand-300 hover:text-brand-700">Lihat semua →</a>
    </div>
    <div class="flex flex-col items-center py-12 text-center">
      <div class="mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400"><FileText class="size-6" /></div>
      <p class="text-sm font-medium text-slate-700 dark:text-slate-200">Belum ada SPJ</p>
      <p class="mt-1 text-xs text-slate-400">SPJ yang diterbitkan akan muncul di sini.</p>
    </div>
  </div>
</div>
