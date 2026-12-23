<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, fly, scale } from 'svelte/transition';
  import { auth } from '#lib/stores/auth.svelte';
  import { compressReceiptImage } from '#lib/utils/image-compression';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import ReceiptZoomModal from '#lib/components/ui/ReceiptZoomModal.svelte';
  import {
    Fuel,
    Droplets,
    Truck,
    FileText,
    Plus,
    Search,
    RefreshCw,
    LoaderCircle,
    TriangleAlert,
    CheckCircle2,
    Inbox,
    Pencil,
    Trash2,
    X,
    Save,
    ZoomIn,
    UploadCloud,
    Calendar,
    Wallet,
    Lock,
    Sparkles,
    Check,
    ArrowUpRight,
    MapPin,
    Home,
    Route,
    Gauge,
    ExternalLink
  } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
  const SERVER_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');

  type TabKey = 'logs' | 'chain';
  type FuelCategory = 'HOME' | 'GO';

  const CATEGORY_META: Record<
    FuelCategory,
    { label: string; short: string; hint: string; badge: string; active: string }
  > = {
    HOME: {
      label: 'HOME — Isi Sebelum Berangkat',
      short: 'HOME',
      hint: 'Pengisian di pool/pangkalan sebelum berangkat. Menambah stok BBM saat berangkat.',
      badge:
        'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
      active: 'border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/25'
    },
    GO: {
      label: 'GO — Isi di Perjalanan',
      short: 'GO',
      hint: 'Pengisian di SPBU selama perjalanan. Menambah konsumsi & rata-rata harga BBM.',
      badge:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
      active: 'border-amber-600 bg-amber-600 text-white shadow-sm shadow-amber-600/25'
    }
  };

  const DEFAULT_FUEL_TYPES = ['DEXLITE', 'SOLAR', 'PERTAMINA DEX', 'PERTALITE', 'PERTAMAX'];
  const QUICK_LITERS = [50, 100, 150, 200];

  interface VehicleBrief {
    id: number;
    vehicleCode: string;
    plateNumber: string;
    vehicleType: string;
  }

  interface SpjOption {
    id: number;
    spjNumber: number;
    spjCode: string;
    destination: string;
    customerName: string;
    status: string;
    fuelStockInitial: number;
    fuelPriceInitial: number;
    fuelStockDepart: number;
    fuelAvgPrice: number;
    fuelStockRemaining: number | null;
    fuelUsedLiter: number;
    kmPerLiter: number;
    totalFuelRp: number;
    actualDistanceKm: number;
    vehicle: VehicleBrief;
    driver: { id: number; nik: string; name: string; position: string };
  }

  interface FuelRow {
    id: number;
    spjId: number;
    vehicleId: number;
    driverId: number;
    refillDate: string;
    fuelType: string;
    liters: number;
    pricePerLiter: number;
    totalRp: number;
    category: FuelCategory;
    receiptPhotoUrl: string | null;
    lat: number | null;
    lng: number | null;
    createdAt: string;
    spj: {
      id: number;
      spjCode: string;
      destination: string;
      status: string;
      fuelStockInitial: number;
      fuelPriceInitial: number;
      vehicle: VehicleBrief;
    } | null;
    driver: { id: number; nik: string; name: string; position: string };
    creator: { id: number; name: string; username: string };
    isLockedByClosedSpj: boolean;
  }

  let activeTab = $state<TabKey>('logs');

  let fuels = $state<FuelRow[]>([]);
  let openSpjs = $state<SpjOption[]>([]);
  let allSpjs = $state<SpjOption[]>([]);
  let fuelTypes = $state<string[]>(DEFAULT_FUEL_TYPES);
  let refPrices = $state<Record<string, number>>({});
  let priceSource = $state<'LIVE' | 'CACHE' | 'DB_FALLBACK' | ''>('');
  let loadingPrices = $state(false);
  let loading = $state(true);
  let error = $state('');

  let toast = $state<{ type: 'success' | 'error'; message: string } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function showToast(message: string, type: 'success' | 'error' = 'success') {
    toast = { type, message };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast = null;
    }, 3600);
  }

  // Filters
  let query = $state('');
  let categoryFilter = $state<'ALL' | FuelCategory>('ALL');
  let spjFilter = $state<string>('ALL');

  // KPI
  const totalFuelRecords = $derived(fuels.length);
  const totalLiters = $derived(fuels.reduce((s, f) => s + (Number(f.liters) || 0), 0));
  const totalSpendRp = $derived(fuels.reduce((s, f) => s + (Number(f.totalRp) || 0), 0));
  const currentMonthSpendRp = $derived.by(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return fuels
      .filter((f) => f.refillDate.startsWith(ym))
      .reduce((s, f) => s + (Number(f.totalRp) || 0), 0);
  });
  const avgPricePerLiter = $derived(totalLiters > 0 ? totalSpendRp / totalLiters : 0);
  const homeCount = $derived(fuels.filter((f) => f.category === 'HOME').length);
  const goCount = $derived(fuels.filter((f) => f.category === 'GO').length);

  const filteredFuels = $derived(
    fuels.filter((f) => {
      const matchCat = categoryFilter === 'ALL' || f.category === categoryFilter;
      const matchSpj = spjFilter === 'ALL' || String(f.spjId) === spjFilter;
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        f.fuelType.toLowerCase().includes(q) ||
        f.driver.name.toLowerCase().includes(q) ||
        (f.spj?.spjCode.toLowerCase().includes(q) ?? false) ||
        (f.spj?.destination.toLowerCase().includes(q) ?? false) ||
        (f.spj?.vehicle.plateNumber.toLowerCase().includes(q) ?? false) ||
        (f.spj?.vehicle.vehicleCode.toLowerCase().includes(q) ?? false);
      return matchCat && matchSpj && matchQuery;
    })
  );

  // Tab 2: Rantai BBM per SPJ
  const spjChain = $derived(
    allSpjs.map((spj) => {
      const rows = fuels.filter((f) => f.spjId === spj.id);
      const homeLiters = rows
        .filter((r) => r.category === 'HOME')
        .reduce((s, r) => s + r.liters, 0);
      const goLiters = rows
        .filter((r) => r.category === 'GO')
        .reduce((s, r) => s + r.liters, 0);
      const totalRp = rows.reduce((s, r) => s + r.totalRp, 0);
      return { spj, rows, rowCount: rows.length, homeLiters, goLiters, totalRp };
    })
  );

  // Lightbox
  let lightboxOpen = $state(false);
  let lightboxUrl = $state('');
  let lightboxTitle = $state('Struk BBM');
  let lightboxSubtitle = $state('');

  function resolvePhotoUrl(url: string | null | undefined): string {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
      return url;
    }
    return `${SERVER_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  function openLightbox(url: string | null | undefined, title: string, subtitle = '') {
    const resolved = resolvePhotoUrl(url);
    if (!resolved) return;
    lightboxUrl = resolved;
    lightboxTitle = title;
    lightboxSubtitle = subtitle;
    lightboxOpen = true;
  }

  // Modal state
  let fuelModalOpen = $state(false);
  let editingFuelId = $state<number | null>(null);
  let formSpjId = $state<string>('');
  let formDate = $state('');
  let formCategory = $state<FuelCategory>('GO');
  let formFuelType = $state('DEXLITE');
  let formLiters = $state<number>(0);
  let formPrice = $state<number>(0);
  let existingPhotoUrl = $state<string | null>(null);
  let removeExistingPhoto = $state(false);

  let compressedFile = $state<File | null>(null);
  let localPreviewUrl = $state<string | null>(null);
  let compressingPhoto = $state(false);
  let compressionInfo = $state<{ originalKB: number; compressedKB: number; savings: number } | null>(null);

  let formError = $state('');
  let savingFuel = $state(false);

  let deleteConfirm = $state<{ id: number; title: string; subtitle: string } | null>(null);
  let deleting = $state(false);

  const selectedModalSpj = $derived(
    allSpjs.find((s) => String(s.id) === String(formSpjId)) ?? null
  );

  const formTotalRp = $derived(
    Math.round((Number(formLiters) || 0) * (Number(formPrice) || 0))
  );

  // Proyeksi rata-rata harga BBM tertimbang (PRD 01 §2.1)
  const projectedChain = $derived.by(() => {
    const spj = selectedModalSpj;
    if (!spj) return null;
    const others = fuels.filter((f) => f.spjId === spj.id && f.id !== editingFuelId);
    const homeL = others.filter((f) => f.category === 'HOME').reduce((s, f) => s + f.liters, 0);
    const goL = others.filter((f) => f.category === 'GO').reduce((s, f) => s + f.liters, 0);
    const costSum = others.reduce((s, f) => s + f.liters * f.pricePerLiter, 0);

    const newL = Number(formLiters) || 0;
    const newP = Number(formPrice) || 0;
    const newHome = formCategory === 'HOME' ? newL : 0;
    const newGo = formCategory === 'GO' ? newL : 0;

    const pool = spj.fuelStockInitial + homeL + goL + newL;
    const avg =
      pool > 0 ? (spj.fuelStockInitial * spj.fuelPriceInitial + costSum + newL * newP) / pool : 0;

    return {
      stockDepart: spj.fuelStockInitial + homeL + newHome,
      totalLiters: spj.fuelStockInitial + homeL + goL + newL,
      goLiters: goL + newGo,
      avgPrice: avg
    };
  });

  function todayIsoDate(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatRupiahInput(val: number): string {
    const n = Math.round(Number(val) || 0);
    return n > 0 ? new Intl.NumberFormat('id-ID').format(n) : '';
  }

  function handlePriceInput(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');
    const numeric = digits ? parseInt(digits, 10) : 0;
    formPrice = numeric;
    input.value = numeric > 0 ? new Intl.NumberFormat('id-ID').format(numeric) : '';
  }

  function toInputDate(iso: string | null | undefined): string {
    return iso ? iso.slice(0, 10) : todayIsoDate();
  }

  function formatRupiah(val: number): string {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  }

  function formatLiter(val: number): string {
    return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(val || 0)} L`;
  }

  function formatDate(iso: string | null | undefined): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function spjStatusBadge(status: string): { label: string; cls: string } {
    switch (status) {
      case 'DRAFT':
        return { label: 'DRAFT', cls: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300' };
      case 'ON_TRIP':
        return { label: 'ON TRIP', cls: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300' };
      case 'ARRIVED':
        return { label: 'TIBA', cls: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300' };
      case 'VERIFIED_ACCOUNTING':
        return { label: 'VERIFIED', cls: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300' };
      case 'CLOSED':
        return { label: 'CLOSED', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300' };
      default:
        return { label: status, cls: 'border-slate-200 bg-slate-100 text-slate-600' };
    }
  }

  function authHeaders(): Record<string, string> {
    return { Authorization: `Bearer ${auth.token}` };
  }

  async function loadAll() {
    loading = true;
    error = '';
    try {
      const [listRes, optRes] = await Promise.all([
        fetch(`${API_BASE}/fuel`, { headers: authHeaders() }),
        fetch(`${API_BASE}/fuel/options`, { headers: authHeaders() })
      ]);

      if (!listRes.ok) {
        const body = await listRes.json().catch(() => ({}));
        throw new Error(body.message ?? `Gagal memuat log BBM (${listRes.status})`);
      }
      fuels = await listRes.json();

      if (optRes.ok) {
        const opts = await optRes.json();
        openSpjs = opts.openSpjs ?? [];
        allSpjs = opts.allSpjs ?? [];
        fuelTypes = opts.fuelTypes?.length ? opts.fuelTypes : DEFAULT_FUEL_TYPES;
      }
      fetchRefPrices(false);
    } catch (e) {
      error = e instanceof Error ? e.message : 'Tidak dapat terhubung ke server API.';
    } finally {
      loading = false;
    }
  }

  async function fetchRefPrices(forceRefresh = false) {
    loadingPrices = true;
    try {
      const res = await fetch(
        `${API_BASE}/fuel/prices${forceRefresh ? '?refresh=true' : ''}`,
        { headers: authHeaders() }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.prices) {
          refPrices = data.prices;
          priceSource = data.source ?? 'DB_FALLBACK';
          if (fuelModalOpen && editingFuelId === null && refPrices[formFuelType]) {
            formPrice = refPrices[formFuelType];
          }
        }
      }
    } catch {
      // Abaikan jika gagal mengambil harga referensi
    } finally {
      loadingPrices = false;
    }
  }

  function selectFuelType(ft: string) {
    formFuelType = ft;
    if (refPrices[ft]) {
      formPrice = refPrices[ft];
    }
  }

  function cleanupPreviewBlob() {
    if (localPreviewUrl && localPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    localPreviewUrl = null;
    compressedFile = null;
    compressionInfo = null;
  }

  function lastPriceFor(spjId: number): number {
    const last = fuels.find((f) => f.spjId === spjId);
    return last?.pricePerLiter ?? 0;
  }

  function openCreateFuel(preselectedSpjId?: number, category?: FuelCategory) {
    cleanupPreviewBlob();
    editingFuelId = null;
    const spj =
      (preselectedSpjId ? openSpjs.find((s) => s.id === preselectedSpjId) : null) ??
      openSpjs[0] ??
      null;
    formSpjId = spj ? String(spj.id) : '';
    formDate = todayIsoDate();
    formCategory = category ?? 'GO';
    formFuelType = fuelTypes[0] ?? 'DEXLITE';
    formLiters = 0;
    formPrice = refPrices[formFuelType] || (spj ? lastPriceFor(spj.id) || spj.fuelPriceInitial || 0 : 0);
    existingPhotoUrl = null;
    removeExistingPhoto = false;
    formError = '';
    fuelModalOpen = true;
  }

  function openEditFuel(row: FuelRow) {
    cleanupPreviewBlob();
    editingFuelId = row.id;
    formSpjId = String(row.spjId);
    formDate = toInputDate(row.refillDate);
    formCategory = row.category;
    formFuelType = row.fuelType;
    formLiters = row.liters;
    formPrice = row.pricePerLiter;
    existingPhotoUrl = row.receiptPhotoUrl;
    removeExistingPhoto = false;
    formError = '';
    fuelModalOpen = true;
  }

  async function handleFileChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const rawFile = input.files?.[0];
    if (!rawFile) return;

    if (rawFile.size > 10 * 1024 * 1024) {
      formError = 'Ukuran foto maksimal 10 MB.';
      input.value = '';
      return;
    }

    compressingPhoto = true;
    formError = '';
    try {
      cleanupPreviewBlob();
      const result = await compressReceiptImage(rawFile);
      compressedFile = result.file;
      localPreviewUrl = result.previewUrl;
      compressionInfo = {
        originalKB: result.originalSizeKB,
        compressedKB: result.compressedSizeKB,
        savings: result.savingsPercent
      };
      removeExistingPhoto = false;
    } catch {
      formError = 'Gagal memproses gambar. Pastikan format JPG, PNG, atau WebP.';
    } finally {
      compressingPhoto = false;
      input.value = '';
    }
  }

  async function handleSaveFuel(e: SubmitEvent) {
    e.preventDefault();
    formError = '';

    if (!formSpjId) {
      formError = 'Dokumen SPJ aktif wajib dipilih terlebih dahulu.';
      return;
    }
    if (!formDate) {
      formError = 'Tanggal pengisian wajib diisi.';
      return;
    }
    if (!formFuelType.trim()) {
      formError = 'Jenis BBM wajib dipilih.';
      return;
    }
    if (!(Number(formLiters) > 0)) {
      formError = 'Jumlah liter harus lebih dari 0.';
      return;
    }
    if (!(Number(formPrice) >= 0)) {
      formError = 'Harga per liter tidak valid.';
      return;
    }

    savingFuel = true;
    try {
      const fd = new FormData();
      fd.append('spjId', String(formSpjId));
      fd.append('refillDate', formDate);
      fd.append('category', formCategory);
      fd.append('fuelType', formFuelType.trim());
      fd.append('liters', String(Number(formLiters)));
      fd.append('pricePerLiter', String(Number(formPrice)));

      if (editingFuelId !== null && removeExistingPhoto && !compressedFile) {
        fd.append('removePhoto', 'true');
      }
      if (compressedFile) {
        fd.append('receiptPhoto', compressedFile, compressedFile.name);
      }

      const isCreate = editingFuelId === null;
      const res = await fetch(
        isCreate ? `${API_BASE}/fuel` : `${API_BASE}/fuel/${editingFuelId}`,
        { method: isCreate ? 'POST' : 'PATCH', headers: authHeaders(), body: fd }
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data.message) ? data.message.join(', ') : data.message;
        throw new Error(msg ?? 'Gagal menyimpan catatan BBM.');
      }

      fuelModalOpen = false;
      cleanupPreviewBlob();
      await loadAll();
      showToast(
        isCreate
          ? 'Catatan BBM berhasil disimpan & rantai BBM SPJ diperbarui.'
          : 'Catatan BBM berhasil diperbarui.'
      );
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.';
    } finally {
      savingFuel = false;
    }
  }

  async function executeDelete() {
    if (!deleteConfirm) return;
    deleting = true;
    try {
      const res = await fetch(`${API_BASE}/fuel/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? 'Gagal menghapus catatan BBM.');

      deleteConfirm = null;
      await loadAll();
      showToast('Catatan BBM berhasil dihapus & rantai BBM SPJ dihitung ulang.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus catatan BBM.', 'error');
      deleteConfirm = null;
    } finally {
      deleting = false;
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (lightboxOpen) return;
    if (deleteConfirm && !deleting) deleteConfirm = null;
    else if (fuelModalOpen && !savingFuel) fuelModalOpen = false;
  }

  onMount(() => {
    const params = new URLSearchParams(window.location.search);
    const urlSpjId = params.get('spjId');
    if (urlSpjId) spjFilter = urlSpjId;
    loadAll();
  });
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<svelte:head><title>Log BBM — isystem trans</title></svelte:head>

<ReceiptZoomModal
  bind:open={lightboxOpen}
  imageUrl={lightboxUrl}
  title={lightboxTitle}
  subtitle={lightboxSubtitle}
/>

{#if toast}
  <div
    transition:fly={{ y: -16, duration: 220 }}
    class="fixed top-20 right-6 z-50 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-xl
      {toast.type === 'success'
        ? 'border-emerald-200/80 bg-white/95 text-emerald-700 dark:border-emerald-500/30 dark:bg-slate-900/95 dark:text-emerald-300'
        : 'border-red-200/80 bg-white/95 text-red-700 dark:border-red-500/30 dark:bg-slate-900/95 dark:text-red-300'}"
  >
    {#if toast.type === 'success'}
      <CheckCircle2 class="size-4 shrink-0 text-emerald-500" />
    {:else}
      <TriangleAlert class="size-4 shrink-0 text-red-500" />
    {/if}
    <span>{toast.message}</span>
    <button onclick={() => (toast = null)} class="ml-1 rounded-lg p-1 opacity-60 hover:opacity-100" aria-label="Tutup notifikasi">
      <X class="size-3.5" />
    </button>
  </div>
{/if}

<div class="space-y-6">
  <!-- Hero Header + Segmented Tabs -->
  <div class="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <div class="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-cyan-500/10 blur-3xl dark:bg-cyan-500/15"></div>
    <div class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/15"></div>

    <div class="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
      <div class="flex items-start gap-4">
        <div class="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-600 text-white shadow-[0_8px_20px_-4px_rgba(14,165,233,0.55),inset_0_1px_1px_rgba(255,255,255,0.45)]">
          <Fuel class="size-6" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Log BBM (Fuel Logs)
            </h2>
            <span class="hidden rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 sm:inline-flex dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
              HOME &amp; GO • Rata-rata Tertimbang
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Pencatatan pengisian BBM sebelum berangkat (HOME) dan di perjalanan (GO) dengan perhitungan harga rata-rata tertimbang otomatis ke kolom Transportasi Form Dinas.
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          onclick={loadAll}
          disabled={loading}
          title="Muat ulang log BBM"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>

        {#if auth.can('fuel_logs', 'create')}
          <button
            onclick={() => openCreateFuel()}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <Plus class="size-4" /> Catat Isi BBM
          </button>
        {/if}
      </div>
    </div>

    <div class="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800/80">
      <div
        role="tablist"
        aria-label="Tab Log BBM dan Rantai BBM per SPJ"
        class="inline-flex rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'logs'}
          onclick={() => (activeTab = 'logs')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'logs'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Fuel class="size-4" />
          <span>Log Pengisian BBM</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-bold {activeTab === 'logs' ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white' : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}">
            {totalFuelRecords}
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'chain'}
          onclick={() => (activeTab = 'chain')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'chain'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Droplets class="size-4" />
          <span>Rantai BBM per SPJ</span>
          <span class="rounded-full px-2 py-0.5 text-xs font-bold {activeTab === 'chain' ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white' : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}">
            {allSpjs.length} SPJ
          </span>
        </button>
      </div>

    </div>
  </div>

  {#if error}
    <div class="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
      <div class="flex items-center gap-2.5">
        <TriangleAlert class="size-4 shrink-0" />
        <span>{error}</span>
      </div>
      <button onclick={loadAll} class="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700">Coba lagi</button>
    </div>
  {/if}

  <!-- TAB 1 -->
  {#if activeTab === 'logs'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Transaksi BBM</p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                <NumberTicker value={totalFuelRecords} suffix=" kali" />
              </p>
              <p class="mt-0.5 text-[11px] text-slate-400">{homeCount} HOME • {goCount} GO</p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"><Fuel class="size-5" /></div>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Volume BBM</p>
              <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                <NumberTicker value={Math.round(totalLiters)} suffix=" L" />
              </p>
              <p class="mt-0.5 text-[11px] text-slate-400">Rata-rata {formatRupiah(avgPricePerLiter)}/L</p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"><Droplets class="size-5" /></div>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Belanja BBM Bulan Ini</p>
              <p class="mt-1 text-2xl font-bold text-brand-600 dark:text-brand-400">
                <NumberTicker value={Math.round(currentMonthSpendRp)} prefix="Rp " />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><Calendar class="size-5" /></div>
          </div>
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Akumulasi Biaya BBM</p>
              <p class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400">
                <NumberTicker value={Math.round(totalSpendRp)} prefix="Rp " />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"><Wallet class="size-5" /></div>
          </div>
        </div>
      </div>

      <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div class="flex flex-wrap items-center gap-1.5">
            {#each [
              { key: 'ALL', label: 'Semua Kategori' },
              { key: 'HOME', label: 'HOME (Sebelum Berangkat)' },
              { key: 'GO', label: 'GO (Di Perjalanan)' }
            ] as const as f (f.key)}
              <button
                onclick={() => (categoryFilter = f.key)}
                class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                  {categoryFilter === f.key
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
              >
                {f.label}
              </button>
            {/each}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select
              bind:value={spjFilter}
              aria-label="Filter dokumen SPJ"
              class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
            >
              <option value="ALL">Semua Dokumen SPJ ({allSpjs.length})</option>
              {#each allSpjs as spj (spj.id)}
                <option value={String(spj.id)}>{spj.spjCode} — {spj.vehicle.plateNumber} ({spj.destination})</option>
              {/each}
            </select>

            <div class="relative flex-1 sm:flex-initial">
              <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                bind:value={query}
                placeholder="Cari SPJ, plat, driver, jenis BBM..."
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none sm:w-64 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {#if query}
                <button onclick={() => (query = '')} class="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label="Bersihkan pencarian">
                  <X class="size-3.5" />
                </button>
              {/if}
            </div>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th class="px-5 py-3.5">Tanggal &amp; Dokumen SPJ</th>
                <th class="px-4 py-3.5">Armada &amp; Driver</th>
                <th class="px-4 py-3.5">Kategori</th>
                <th class="px-4 py-3.5">Jenis BBM</th>
                <th class="px-4 py-3.5 text-right">Volume</th>
                <th class="px-4 py-3.5 text-right">Harga / Liter</th>
                <th class="px-4 py-3.5 text-right">Total Biaya</th>
                <th class="px-4 py-3.5 text-center">Struk</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr>
                  <td colspan="9" class="px-4 py-16 text-center text-slate-400">
                    <LoaderCircle class="mx-auto mb-2.5 size-7 animate-spin text-sky-500" />
                    <p class="text-sm font-medium">Memuat log pengisian BBM...</p>
                  </td>
                </tr>
              {:else if filteredFuels.length === 0}
                <tr>
                  <td colspan="9" class="px-4 py-16 text-center">
                    <div class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"><Inbox class="size-6" /></div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">Belum ada catatan pengisian BBM</p>
                    <p class="mt-1 text-xs text-slate-400">Klik tombol "Catat Isi BBM" untuk mencatat pengisian HOME atau GO pada SPJ aktif.</p>
                  </td>
                </tr>
              {:else}
                {#each filteredFuels as row (row.id)}
                  {@const cMeta = CATEGORY_META[row.category]}
                  <tr class="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <p class="text-xs font-semibold text-slate-800 dark:text-slate-200">{formatDate(row.refillDate)}</p>
                      {#if row.spj}
                        <a
                          href="/settlements?spjId={row.spj.id}"
                          title="Lihat Form Dinas {row.spj.spjCode}"
                          class="mt-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition
                            {row.isLockedByClosedSpj
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'}"
                        >
                          {#if row.isLockedByClosedSpj}<Lock class="size-3" />{:else}<FileText class="size-3" />{/if}
                          <span>{row.spj.spjCode}</span>
                        </a>
                      {/if}
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      {#if row.spj}
                        <div class="flex items-center gap-1.5">
                          <span class="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15">{row.spj.vehicle.plateNumber}</span>
                          <span class="font-mono text-[11px] text-slate-400">{row.spj.vehicle.vehicleCode}</span>
                        </div>
                      {/if}
                      <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">{row.driver.name}</p>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold {cMeta.badge}">
                        {#if row.category === 'HOME'}<Home class="size-3" />{:else}<Route class="size-3" />{/if}
                        {cMeta.short}
                      </span>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span class="rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">{row.fuelType}</span>
                      {#if row.lat !== null && row.lng !== null}
                        <a
                          href="https://www.google.com/maps?q={row.lat},{row.lng}"
                          target="_blank"
                          rel="noreferrer"
                          title="Lokasi SPBU (GPS)"
                          class="ml-1.5 inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:text-brand-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <MapPin class="size-3 text-rose-500" /> GPS
                        </a>
                      {/if}
                    </td>

                    <td class="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-800 whitespace-nowrap dark:text-slate-100">{formatLiter(row.liters)}</td>
                    <td class="px-4 py-3.5 text-right tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300">{formatRupiah(row.pricePerLiter)}</td>
                    <td class="px-4 py-3.5 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap dark:text-white">{formatRupiah(row.totalRp)}</td>

                    <td class="px-4 py-3.5 text-center whitespace-nowrap">
                      {#if row.receiptPhotoUrl}
                        <button
                          type="button"
                          title="Perbesar foto struk (1x / 2x / 3x)"
                          onclick={() =>
                            openLightbox(
                              row.receiptPhotoUrl,
                              `Struk BBM ${row.category} — ${row.spj?.spjCode ?? ''}`,
                              `${formatDate(row.refillDate)} • ${row.fuelType} ${formatLiter(row.liters)} • ${formatRupiah(row.totalRp)}`
                            )}
                          class="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                        >
                          <ZoomIn class="size-3.5" /> Zoom
                        </button>
                      {:else}
                        <span class="text-xs text-slate-400">—</span>
                      {/if}
                    </td>

                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center justify-end gap-1.5">
                        {#if auth.can('fuel_logs', 'edit')}
                          <button
                            disabled={row.isLockedByClosedSpj}
                            title={row.isLockedByClosedSpj ? 'Terkunci karena SPJ sudah CLOSED' : 'Edit catatan BBM'}
                            aria-label="Edit catatan BBM"
                            onclick={() => openEditFuel(row)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 disabled:pointer-events-none disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                          >
                            <Pencil class="size-4" />
                          </button>
                        {/if}
                        {#if auth.can('fuel_logs', 'delete')}
                          <button
                            disabled={row.isLockedByClosedSpj}
                            title={row.isLockedByClosedSpj ? 'Terkunci karena SPJ sudah CLOSED' : 'Hapus catatan BBM'}
                            aria-label="Hapus catatan BBM"
                            onclick={() =>
                              (deleteConfirm = {
                                id: row.id,
                                title: `Hapus catatan BBM ${row.category}?`,
                                subtitle: `Pengisian ${row.fuelType} ${formatLiter(row.liters)} senilai ${formatRupiah(row.totalRp)} pada SPJ ${row.spj?.spjCode ?? ''} akan dihapus permanen dan rantai BBM serta Form Dinas dihitung ulang.`
                              })}
                            class="inline-flex items-center justify-center rounded-xl border border-red-200/80 bg-white p-2 text-red-600 transition hover:-translate-y-0.5 hover:bg-red-50 disabled:pointer-events-none disabled:opacity-35 dark:border-red-500/30 dark:bg-slate-800/80 dark:text-red-400 dark:hover:bg-red-500/15"
                          >
                            <Trash2 class="size-4" />
                          </button>
                        {/if}
                      </div>
                    </td>
                  </tr>
                {/each}
              {/if}
            </tbody>
          </table>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          <span>Menampilkan <strong>{filteredFuels.length}</strong> dari <strong>{totalFuelRecords}</strong> catatan pengisian BBM</span>
          <span>Total biaya BBM masuk kolom <strong>TRANSPORTASI</strong> Form Dinas</span>
        </div>
      </div>
    </div>
  {/if}

  <!-- TAB 2 -->
  {#if activeTab === 'chain'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-4">
      <div>
        <h3 class="text-base font-bold text-slate-900 dark:text-white">Rantai BBM &amp; Efisiensi per Dokumen SPJ</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Stok awal (dari SPJ sebelumnya) + isi HOME = stok berangkat. Harga rata-rata dihitung tertimbang dari stok awal, HOME, dan GO.
        </p>
      </div>

      {#if spjChain.length === 0}
        <div class="rounded-2xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          Belum ada dokumen SPJ terdaftar.
        </div>
      {:else}
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {#each spjChain as item (item.spj.id)}
            {@const st = spjStatusBadge(item.spj.status)}
            <div class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 via-sky-500 to-brand-600"></div>

              <div>
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3">
                    <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-brand-600 text-white shadow-sm"><Truck class="size-5" /></div>
                    <div>
                      <p class="font-mono text-xs font-bold text-slate-900 dark:text-white">{item.spj.spjCode}</p>
                      <span class="mt-0.5 inline-block rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15">{item.spj.vehicle.plateNumber}</span>
                    </div>
                  </div>
                  <span class="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold {st.cls}">
                    {#if item.spj.status === 'CLOSED'}<Lock class="size-3" />{/if}
                    {st.label}
                  </span>
                </div>

                <p class="mt-3 truncate text-xs text-slate-500 dark:text-slate-400">{item.spj.destination} • {item.spj.driver.name}</p>

                <div class="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Stok Awal</p>
                    <p class="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">{formatLiter(item.spj.fuelStockInitial)}</p>
                  </div>
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Isi HOME</p>
                    <p class="mt-0.5 text-sm font-bold tabular-nums text-sky-600 dark:text-sky-400">+{formatLiter(item.homeLiters)}</p>
                  </div>
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Isi GO</p>
                    <p class="mt-0.5 text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">+{formatLiter(item.goLiters)}</p>
                  </div>
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Harga Rata-rata</p>
                    <p class="mt-0.5 text-sm font-bold tabular-nums text-violet-600 dark:text-violet-400">{formatRupiah(item.spj.fuelAvgPrice)}</p>
                  </div>
                </div>

                <div class="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div class="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <Gauge class="size-3.5 text-emerald-500" />
                    <span>Efisiensi: <strong class="text-slate-800 dark:text-slate-100">{item.spj.kmPerLiter > 0 ? `${item.spj.kmPerLiter.toFixed(2)} km/L` : '—'}</strong></span>
                  </div>
                  <div class="text-right text-slate-500 dark:text-slate-400">
                    Sisa: <strong class="text-slate-800 dark:text-slate-100">{item.spj.fuelStockRemaining !== null ? formatLiter(item.spj.fuelStockRemaining) : '—'}</strong>
                  </div>
                </div>

                <div class="mt-3 flex items-center justify-between text-xs">
                  <span class="font-medium text-slate-500 dark:text-slate-400">Total Biaya BBM ({item.rowCount} nota)</span>
                  <span class="text-base font-extrabold tabular-nums text-slate-900 dark:text-white">{formatRupiah(item.totalRp)}</span>
                </div>
              </div>

              <div class="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                <button
                  onclick={() => {
                    spjFilter = String(item.spj.id);
                    activeTab = 'logs';
                  }}
                  class="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
                >
                  <span>Lihat log</span>
                  <ArrowUpRight class="size-3.5" />
                </button>

                <div class="flex items-center gap-1.5">
                  {#if item.spj.status !== 'CLOSED' && auth.can('fuel_logs', 'create')}
                    <button
                      onclick={() => openCreateFuel(item.spj.id)}
                      class="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Plus class="size-3" /> Isi BBM
                    </button>
                  {/if}
                  <a
                    href="/settlements?spjId={item.spj.id}"
                    class="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                  >
                    Form Dinas <ExternalLink class="size-3" />
                  </a>
                </div>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

<!-- MODAL TAMBAH / EDIT BBM -->
{#if fuelModalOpen}
  {@const activePreviewImg =
    localPreviewUrl ?? (!removeExistingPhoto ? resolvePhotoUrl(existingPhotoUrl) : '')}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingFuel) fuelModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] lg:grid-cols-[320px_1fr] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Left Dark 3D Panel -->
      <div class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-7 text-white lg:flex">
        <div class="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:28px_28px]"></div>
        <div class="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-cyan-500/25 blur-3xl"></div>
        <div class="pointer-events-none absolute -right-16 -bottom-16 size-56 rounded-full bg-brand-500/20 blur-3xl"></div>

        <div class="relative">
          <span class="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-300">
            <Sparkles class="size-3 text-cyan-400" /> Live Preview Struk BBM
          </span>

          <div class="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md">
            <div class="flex items-center justify-between gap-2">
              <div class="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br {formCategory === 'HOME' ? 'from-sky-400 to-brand-600' : 'from-amber-400 to-orange-600'} text-white shadow-md">
                <Fuel class="size-6" />
              </div>
              <span class="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-white">
                {selectedModalSpj?.vehicle.plateNumber ?? 'PILIH SPJ'}
              </span>
            </div>

            <div class="mt-3.5 flex items-center gap-2">
              <span class="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200">{formCategory}</span>
              <span class="text-xs font-bold text-white">{formFuelType || 'Jenis BBM'}</span>
            </div>

            <p class="mt-2 text-xs text-slate-400">
              {formatLiter(Number(formLiters) || 0)} × {formatRupiah(Number(formPrice) || 0)}/L
            </p>
            <p class="mt-1 text-2xl font-extrabold tabular-nums text-cyan-300">{formatRupiah(formTotalRp)}</p>

            <div class="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-400">Dokumen SPJ</span>
                <span class="font-semibold text-white">{selectedModalSpj?.spjCode ?? '—'}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Tanggal</span>
                <span class="font-semibold text-white">{formatDate(formDate)}</span>
              </div>
              {#if projectedChain}
                <div class="flex justify-between border-t border-white/10 pt-2">
                  <span class="text-slate-400">Stok Berangkat</span>
                  <span class="font-semibold tabular-nums text-sky-300">{formatLiter(projectedChain.stockDepart)}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-slate-400">Harga Rata-rata</span>
                  <span class="font-semibold tabular-nums text-violet-300">{formatRupiah(projectedChain.avgPrice)}/L</span>
                </div>
              {/if}
            </div>

            {#if compressionInfo}
              <div class="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-[11px] text-emerald-200">
                WebP Ready: <strong>{compressionInfo.originalKB} KB → {compressionInfo.compressedKB} KB</strong>
                ({compressionInfo.savings > 0 ? `hemat ${compressionInfo.savings}%` : 'optimal'})
              </div>
            {/if}
          </div>
        </div>

        <div class="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">Integrasi Form Dinas</p>
          <p class="mt-1.5 text-xs leading-relaxed text-slate-300">
            Total biaya BBM masuk kolom <strong>TRANSPORTASI</strong> Form Dinas. Harga rata-rata tertimbang & stok berangkat SPJ dihitung ulang otomatis.
          </p>
        </div>
      </div>

      <!-- Right Form -->
      <div class="flex max-h-[90vh] min-h-0 flex-col overflow-hidden">
        <div class="flex shrink-0 items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-9 dark:border-slate-800">
          <div>
            <h3 class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              {editingFuelId === null ? 'Catat Pengisian BBM' : 'Edit Pengisian BBM'}
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              Pilih SPJ aktif, kategori HOME/GO, lalu isi volume & harga — total dihitung otomatis.
            </p>
          </div>
          <button type="button" onclick={() => (fuelModalOpen = false)} class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200" aria-label="Tutup">
            <X class="size-5" />
          </button>
        </div>

        <form onsubmit={handleSaveFuel} class="flex min-h-0 flex-1 flex-col" novalidate>
          <div class="flex-1 space-y-7 overflow-y-auto px-7 py-6 sm:px-9">
            {#if formError}
              <div class="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                <TriangleAlert class="size-4 shrink-0" /> <span>{formError}</span>
              </div>
            {/if}

            <!-- 1 -->
            <div class="space-y-4">
              <div class="flex items-center gap-2">
                <span class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">1</span>
                <h4 class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">Dokumen SPJ &amp; Tanggal Pengisian</h4>
              </div>

              {#if openSpjs.length === 0 && editingFuelId === null}
                <div class="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                  <p class="font-bold">Belum ada dokumen SPJ aktif (non-CLOSED).</p>
                  <p class="mt-1">Terbitkan SPJ terlebih dahulu pada menu <a href="/spj" class="font-bold underline">Daftar SPJ</a>.</p>
                </div>
              {/if}

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label for="f-spj" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">Dokumen SPJ Aktif (Belum CLOSED)</label>
                  <div class="relative">
                    <FileText class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <select id="f-spj" bind:value={formSpjId} class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm font-semibold text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white">
                      <option value="">— Pilih Nomor SPJ —</option>
                      {#each openSpjs as spj (spj.id)}
                        <option value={String(spj.id)}>{spj.spjCode} • {spj.vehicle.plateNumber} ({spj.destination})</option>
                      {/each}
                    </select>
                  </div>
                </div>

                <div>
                  <label for="f-date" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">Tanggal Pengisian</label>
                  <div class="relative">
                    <Calendar class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <input id="f-date" type="date" bind:value={formDate} class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white" />
                  </div>
                </div>
              </div>

              {#if selectedModalSpj}
                <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                  <span class="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                    <Truck class="size-3.5 text-sky-500" />
                    {selectedModalSpj.vehicle.plateNumber} ({selectedModalSpj.vehicle.vehicleType}) • {selectedModalSpj.driver.name}
                  </span>
                  <span class="font-semibold text-slate-700 dark:text-slate-200">
                    Stok Awal: <strong class="text-brand-600 dark:text-brand-400">{formatLiter(selectedModalSpj.fuelStockInitial)}</strong>
                    @ {formatRupiah(selectedModalSpj.fuelPriceInitial)}/L
                  </span>
                </div>
              {/if}
            </div>

            <!-- 2 -->
            <div class="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800">
              <div class="flex items-center gap-2">
                <span class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">2</span>
                <h4 class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">Kategori Pengisian (HOME / GO)</h4>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                {#each ['HOME', 'GO'] as const as cat (cat)}
                  {@const meta = CATEGORY_META[cat]}
                  {@const isSel = formCategory === cat}
                  <button
                    type="button"
                    onclick={() => (formCategory = cat)}
                    class="flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition
                      {isSel ? meta.active : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'}"
                  >
                    <div class="flex items-start gap-3">
                      <div class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl {isSel ? 'bg-white/20 text-white' : 'bg-white text-slate-600 shadow-2xs dark:bg-slate-900 dark:text-slate-300'}">
                        {#if cat === 'HOME'}<Home class="size-4.5" />{:else}<Route class="size-4.5" />{/if}
                      </div>
                      <div>
                        <p class="text-sm font-bold">{meta.label}</p>
                        <p class="mt-0.5 text-xs leading-relaxed opacity-80">{meta.hint}</p>
                      </div>
                    </div>
                    {#if isSel}<Check class="mt-0.5 size-4.5 shrink-0" />{/if}
                  </button>
                {/each}
              </div>
            </div>

            <!-- 3 -->
            <div class="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800">
              <div class="flex items-center gap-2">
                <span class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">3</span>
                <h4 class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">Jenis BBM, Volume &amp; Harga</h4>
              </div>

              <div>
                <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span class="block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">Jenis BBM</span>
                  <div class="flex items-center gap-2">
                    {#if priceSource}
                      <span class="rounded-full border px-2 py-0.5 text-[10px] font-semibold {priceSource === 'LIVE' ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300' : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'}">
                        {priceSource === 'LIVE' ? 'Harga Live' : priceSource === 'CACHE' ? 'Harga Ref (Cache)' : 'Harga Ref (DB)'}
                      </span>
                    {/if}
                    <button
                      type="button"
                      onclick={() => fetchRefPrices(true)}
                      disabled={loadingPrices}
                      title="Perbarui harga BBM referensi"
                      class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-brand-300 hover:text-brand-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <RefreshCw class="size-3 {loadingPrices ? 'animate-spin' : ''}" />
                      Sync Harga
                    </button>
                  </div>
                </div>
                <div class="flex flex-wrap gap-2">
                  {#each fuelTypes as ft (ft)}
                    <button
                      type="button"
                      onclick={() => selectFuelType(ft)}
                      class="rounded-xl border px-3.5 py-2 text-xs font-bold transition
                        {formFuelType === ft
                          ? 'border-brand-600 bg-brand-600 text-white shadow-2xs'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}"
                    >
                      {ft}
                      {#if refPrices[ft]}
                        <span class="ml-1 font-normal opacity-80">({formatRupiah(refPrices[ft])})</span>
                      {/if}
                    </button>
                  {/each}
                </div>
              </div>

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label for="f-liter" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">Volume Pengisian (Liter)</label>
                  <div class="relative">
                    <Droplets class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-sky-500" />
                    <input id="f-liter" type="number" min="0" step="0.01" bind:value={formLiters} class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-base font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white" />
                  </div>
                  <div class="mt-2 flex flex-wrap gap-1.5">
                    {#each QUICK_LITERS as l}
                      <button type="button" onclick={() => (formLiters = l)} class="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">{l} L</button>
                    {/each}
                  </div>
                </div>

                <div>
                  <label for="f-price" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">Harga per Liter (Rp)</label>
                  <div class="relative">
                    <span class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-bold text-slate-400">Rp</span>
                    <input
                      id="f-price"
                      type="text"
                      inputmode="numeric"
                      placeholder="0"
                      value={formatRupiahInput(formPrice)}
                      oninput={handlePriceInput}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-base font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                  <p class="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Total biaya: <strong class="text-slate-800 dark:text-slate-100">{formatRupiah(formTotalRp)}</strong>
                  </p>
                </div>
              </div>
            </div>

            <!-- 4 -->
            <div class="space-y-3 border-t border-slate-100 pt-6 dark:border-slate-800">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">4</span>
                  <h4 class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">Lampiran Foto Struk SPBU</h4>
                </div>
                <span class="text-[11px] font-medium text-slate-400">Kompresi Otomatis WebP 1600px</span>
              </div>

              {#if activePreviewImg}
                <div class="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                  <img src={activePreviewImg} alt="Preview Struk BBM" class="size-24 shrink-0 rounded-xl border border-slate-200 object-cover shadow-xs dark:border-slate-700" />
                  <div class="min-w-0 flex-1 text-sm">
                    <p class="truncate font-bold text-slate-800 dark:text-slate-100">{compressedFile ? compressedFile.name : 'Foto Struk Tersimpan'}</p>
                    {#if compressionInfo}
                      <p class="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">Terkompresi: {compressionInfo.originalKB} KB → {compressionInfo.compressedKB} KB WebP (hemat {compressionInfo.savings}%)</p>
                    {:else}
                      <p class="mt-1 text-xs text-slate-400">Klik Zoom untuk memeriksa detail angka pada struk.</p>
                    {/if}
                    <div class="mt-3 flex flex-wrap items-center gap-2">
                      <button type="button" onclick={() => openLightbox(activePreviewImg, 'Pratinjau Struk BBM')} class="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300">
                        <ZoomIn class="size-3.5" /> Perbesar (Zoom)
                      </button>
                      <button
                        type="button"
                        onclick={() => {
                          cleanupPreviewBlob();
                          removeExistingPhoto = true;
                        }}
                        class="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-400"
                      >
                        <Trash2 class="size-3.5" /> Hapus Foto
                      </button>
                    </div>
                  </div>
                </div>
              {:else}
                <label for="f-photo" class="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-400 hover:bg-brand-50/40 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-brand-500/50">
                  {#if compressingPhoto}
                    <LoaderCircle class="mb-2 size-8 animate-spin text-brand-500" />
                    <span class="text-sm font-semibold text-brand-600">Mengompres foto struk ke WebP 1600px...</span>
                  {:else}
                    <UploadCloud class="mb-2 size-8 text-slate-400" />
                    <span class="text-sm font-semibold text-slate-700 dark:text-slate-200">Klik di sini untuk mengunggah foto struk pengisian BBM</span>
                    <span class="mt-1 text-xs text-slate-400">Mendukung JPG, PNG, WebP (maks. 10 MB) — otomatis dikompres hemat storage VPS</span>
                  {/if}
                  <input id="f-photo" type="file" accept="image/jpeg,image/png,image/webp" onchange={handleFileChange} class="hidden" />
                </label>
              {/if}
            </div>
          </div>

          <div class="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-9 dark:border-slate-800 dark:bg-slate-950/40">
            <button type="button" onclick={() => (fuelModalOpen = false)} class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">Batal</button>
            <button type="submit" disabled={savingFuel || compressingPhoto} class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60">
              {#if savingFuel}
                <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
              {:else}
                <Save class="size-4" /> {editingFuelId === null ? 'Simpan Catatan BBM' : 'Simpan Perubahan'}
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

<!-- MODAL HAPUS -->
{#if deleteConfirm}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !deleting) deleteConfirm = null;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div transition:scale={{ duration: 200, start: 0.96 }} class="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] dark:border-slate-800 dark:bg-slate-900">
      <div class="p-7 sm:p-8">
        <div class="flex items-start gap-4">
          <div class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"><Trash2 class="size-6" /></div>
          <div class="min-w-0 flex-1">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">{deleteConfirm.title}</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{deleteConfirm.subtitle}</p>
          </div>
        </div>
      </div>
      <div class="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-950/40">
        <button type="button" disabled={deleting} onclick={() => (deleteConfirm = null)} class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">Batal</button>
        <button type="button" disabled={deleting} onclick={executeDelete} class="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-red-600/25 transition hover:bg-red-700 disabled:opacity-60">
          {#if deleting}
            <LoaderCircle class="size-4 animate-spin" /> Menghapus...
          {:else}
            <Trash2 class="size-4" /> Ya, Hapus
          {/if}
        </button>
      </div>
    </div>
  </div>
{/if}
