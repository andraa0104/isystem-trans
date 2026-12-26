<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, fly, scale } from 'svelte/transition';
  import { auth } from '#lib/stores/auth.svelte';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import {
    Truck,
    Fuel,
    Gauge,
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
    Hash,
    Calendar,
    Wallet,
    Sparkles,
    WandSparkles,
    MapPin,
    Check,
    Wrench,
    Navigation,
    ShieldCheck
  } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

  const PRESET_VEHICLE_TYPES = [
    { value: 'PICK UP', label: 'PICK UP', hint: 'Niaga ringan (Gran Max, Carry, L300)' },
    { value: 'TRUCK KECIL', label: 'TRUCK KECIL', hint: 'Engkel / CDE (4 Roda)' },
    { value: 'TRUCK SEDANG', label: 'TRUCK SEDANG', hint: 'Double / CDD (6 Roda)' },
    { value: 'TRUCK BESAR', label: 'TRUCK BESAR', hint: 'Fuso / Tronton / Heavy Duty' },
    { value: 'WINGBOX', label: 'WINGBOX', hint: 'Box hidrolik sayap / logistik' }
  ] as const;

  const COMMON_BRANDS = [
    'Mitsubishi',
    'Hino',
    'Isuzu',
    'Daihatsu',
    'Toyota',
    'Suzuki',
    'UD Trucks',
    'Mercedes-Benz',
    'Hyundai'
  ];

  type EngineType = 'DIESEL' | 'GASOLINE';
  type TabKey = 'vehicles' | 'telemetry';

  interface ActiveTrip {
    id: number;
    spjCode: string;
    destination: string;
    driver: { id: number; nik: string; name: string };
  }

  interface VehicleRow {
    id: number;
    vehicleCode: string;
    plateNumber: string;
    vehicleType: string;
    brand: string | null;
    model: string | null;
    engineType: EngineType;
    acquisitionYear: number | null;
    acquisitionDate: string | null;
    productionDate: string | null;
    currentKm: number;
    currentFuelStock: number;
    currentFuelAvgPrice: number;
    fuelValueRp: number;
    lastLat: number | null;
    lastLng: number | null;
    lastSpeed: number | null;
    lastTrackedAt: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    activeTrip: ActiveTrip | null;
    totalTrips: number;
    totalServices: number;
  }

  // Active Tab
  let activeTab = $state<TabKey>('vehicles');

  // Data States
  let vehicles = $state<VehicleRow[]>([]);
  let loading = $state(true);
  let error = $state('');

  // Floating Toast
  let toast = $state<{ type: 'success' | 'error'; message: string } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function showToast(message: string, type: 'success' | 'error' = 'success') {
    toast = { type, message };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast = null;
    }, 3500);
  }

  // Filter & Search States (Tab 1)
  let query = $state('');
  let typeFilter = $state('Semua');
  let statusFilter = $state<'ALL' | 'READY' | 'ON_TRIP' | 'INACTIVE'>('ALL');

  // Dynamic list of unique vehicle types in DB
  const uniqueTypes = $derived(
    Array.from(new Set(vehicles.map((v) => v.vehicleType))).sort()
  );

  // KPI Metrics (Svelte 5 $derived)
  const totalVehicles = $derived(vehicles.length);
  const readyVehiclesCount = $derived(
    vehicles.filter((v) => v.isActive && !v.activeTrip).length
  );
  const totalFuelStockLiters = $derived(
    vehicles.reduce((sum, v) => sum + (Number(v.currentFuelStock) || 0), 0)
  );
  const totalFuelValueRp = $derived(
    vehicles.reduce(
      (sum, v) => sum + (Number(v.currentFuelStock) || 0) * (Number(v.currentFuelAvgPrice) || 0),
      0
    )
  );

  const filteredVehicles = $derived(
    vehicles.filter((v) => {
      const matchType = typeFilter === 'Semua' || v.vehicleType === typeFilter;
      const matchStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'READY' && v.isActive && !v.activeTrip) ||
        (statusFilter === 'ON_TRIP' && !!v.activeTrip) ||
        (statusFilter === 'INACTIVE' && !v.isActive);
      const q = query.trim().toLowerCase();
      const engineLabel = v.engineType === 'GASOLINE' ? 'bensin gasoline' : 'diesel solar';
      const matchQuery =
        !q ||
        v.vehicleCode.toLowerCase().includes(q) ||
        v.plateNumber.toLowerCase().includes(q) ||
        v.vehicleType.toLowerCase().includes(q) ||
        (v.brand?.toLowerCase().includes(q) ?? false) ||
        (v.model?.toLowerCase().includes(q) ?? false) ||
        engineLabel.includes(q) ||
        (v.acquisitionYear ? String(v.acquisitionYear).includes(q) : false);
      return matchType && matchStatus && matchQuery;
    })
  );

  // Modal Tambah / Edit Kendaraan
  let vehicleModalOpen = $state(false);
  let editingVehicleId = $state<number | null>(null);
  let formCode = $state('');
  let formPlate = $state('');
  let formType = $state('TRUCK SEDANG');
  let formBrand = $state('');
  let formModel = $state('');
  let formEngineType = $state<EngineType>('DIESEL');
  let formAcquisitionDate = $state<string>('');
  let formProductionDate = $state<string>('');
  let formKm = $state<number>(0);
  let formFuelStock = $state<number>(0);
  let formFuelPrice = $state<number>(0);
  let formIsActive = $state(true);
  let formError = $state('');
  let savingVehicle = $state(false);
  let generatingCode = $state(false);

  const previewFuelValueRp = $derived(
    Math.round((Number(formFuelStock) || 0) * (Number(formFuelPrice) || 0))
  );

  // Modal Konfirmasi Hapus
  let deleteConfirm = $state<{
    id: number;
    title: string;
    subtitle: string;
  } | null>(null);
  let deleting = $state(false);

  function getVehicleStyle(type: string) {
    const upper = type.toUpperCase();
    if (upper.includes('PICK UP') || upper.includes('VAN')) {
      return {
        badge:
          'border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300',
        avatar: 'from-cyan-500 to-sky-600',
        bar: 'from-cyan-400 via-sky-500 to-blue-500'
      };
    }
    if (upper.includes('BESAR') || upper.includes('TRONTON') || upper.includes('WINGBOX') || upper.includes('FUSO')) {
      return {
        badge:
          'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300',
        avatar: 'from-indigo-500 to-violet-600',
        bar: 'from-indigo-500 via-violet-500 to-purple-500'
      };
    }
    if (upper.includes('KECIL') || upper.includes('ENGKEL') || upper.includes('CDE')) {
      return {
        badge:
          'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300',
        avatar: 'from-teal-500 to-emerald-600',
        bar: 'from-teal-400 via-emerald-500 to-cyan-500'
      };
    }
    return {
      badge:
        'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300',
      avatar: 'from-brand-500 to-indigo-600',
      bar: 'from-brand-500 via-indigo-500 to-violet-500'
    };
  }

  function formatRupiah(amount: number) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(Number.isFinite(amount) ? amount : 0);
  }

  function formatNumber(val: number, maxDecimals = 0) {
    return new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDecimals
    }).format(Number.isFinite(val) ? val : 0);
  }

  function formatDateShort(d: string | null | undefined) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (deleteConfirm && !deleting) deleteConfirm = null;
    else if (vehicleModalOpen && !savingVehicle) vehicleModalOpen = false;
  }

  async function loadAll() {
    loading = true;
    error = '';
    try {
      const res = await fetch(`${API_BASE}/vehicles`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? `Gagal memuat data kendaraan (${res.status})`);
      }

      vehicles = await res.json();
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal terhubung ke server API.';
    } finally {
      loading = false;
    }
  }

  async function fetchAutoCode() {
    generatingCode = true;
    try {
      const res = await fetch(`${API_BASE}/vehicles/next-code`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (res.ok) {
        const data: { nextCode: string } = await res.json();
        formCode = data.nextCode;
      }
    } catch {
      const next = vehicles.length + 1;
      formCode = `SJTV${String(next).padStart(4, '0')}`;
    } finally {
      generatingCode = false;
    }
  }

  async function openCreateVehicle() {
    editingVehicleId = null;
    formCode = '';
    formPlate = '';
    formType = 'TRUCK SEDANG';
    formBrand = '';
    formModel = '';
    formEngineType = 'DIESEL';
    formAcquisitionDate = '';
    formProductionDate = '';
    formKm = 0;
    formFuelStock = 0;
    formFuelPrice = 0;
    formIsActive = true;
    formError = '';
    vehicleModalOpen = true;
    await fetchAutoCode();
  }

  function openEditVehicle(v: VehicleRow) {
    editingVehicleId = v.id;
    formCode = v.vehicleCode;
    formPlate = v.plateNumber;
    formType = v.vehicleType;
    formBrand = v.brand ?? '';
    formModel = v.model ?? '';
    formEngineType = v.engineType ?? 'DIESEL';
    formAcquisitionDate = v.acquisitionDate ? v.acquisitionDate.slice(0, 10) : '';
    formProductionDate = v.productionDate ? v.productionDate.slice(0, 10) : '';
    formKm = v.currentKm;
    formFuelStock = v.currentFuelStock;
    formFuelPrice = v.currentFuelAvgPrice;
    formIsActive = v.isActive;
    formError = '';
    vehicleModalOpen = true;
  }

  async function handleSaveVehicle(e: SubmitEvent) {
    e.preventDefault();
    formError = '';

    if (!formCode.trim() || !formPlate.trim() || !formType.trim()) {
      formError = 'Kode kendaraan, plat nomor, dan jenis kendaraan wajib diisi.';
      return;
    }

    if (formProductionDate && formAcquisitionDate && formProductionDate > formAcquisitionDate) {
      formError = 'Waktu produksi kendaraan tidak boleh lebih baru daripada waktu perolehan.';
      return;
    }

    if (Number(formKm) < 0 || Number(formFuelStock) < 0 || Number(formFuelPrice) < 0) {
      formError = 'Odometer, stok BBM, dan harga BBM tidak boleh bernilai negatif.';
      return;
    }

    savingVehicle = true;
    try {
      const payload = {
        vehicleCode: formCode.trim().toUpperCase(),
        plateNumber: formPlate.trim().toUpperCase().replace(/\s+/g, ' '),
        vehicleType: formType.trim().toUpperCase(),
        brand: formBrand.trim() || null,
        model: formModel.trim() || null,
        engineType: formEngineType,
        acquisitionDate: formAcquisitionDate.trim() || null,
        productionDate: formProductionDate.trim() || null,
        currentKm: Math.round(Number(formKm) || 0),
        currentFuelStock: Number(formFuelStock) || 0,
        currentFuelAvgPrice: Number(formFuelPrice) || 0,
        isActive: formIsActive
      };

      const url =
        editingVehicleId === null
          ? `${API_BASE}/vehicles`
          : `${API_BASE}/vehicles/${editingVehicleId}`;
      const method = editingVehicleId === null ? 'POST' : 'PATCH';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal menyimpan data kendaraan.');
      }

      const isCreate = editingVehicleId === null;
      vehicleModalOpen = false;
      await loadAll();
      showToast(
        isCreate
          ? 'Unit kendaraan baru berhasil ditambahkan.'
          : 'Data kendaraan berhasil diperbarui.'
      );
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.';
    } finally {
      savingVehicle = false;
    }
  }

  async function executeDelete() {
    if (!deleteConfirm) return;
    deleting = true;
    try {
      const res = await fetch(`${API_BASE}/vehicles/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${auth.token}` }
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Gagal menghapus kendaraan.');
      }

      deleteConfirm = null;
      await loadAll();
      showToast('Unit kendaraan berhasil dihapus.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus kendaraan.', 'error');
      deleteConfirm = null;
    } finally {
      deleting = false;
    }
  }

  onMount(loadAll);
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<svelte:head><title>Master Kendaraan — isystem trans</title></svelte:head>

<!-- Floating Toast Notification -->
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
    <button
      onclick={() => (toast = null)}
      class="ml-1 rounded-lg p-1 opacity-60 hover:opacity-100"
      aria-label="Tutup notifikasi"
    >
      <X class="size-3.5" />
    </button>
  </div>
{/if}

<div class="space-y-6">
  <!-- Modern Hero Header + Segmented Pill Tabs (Seragam dengan User & Driver) -->
  <div class="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <!-- Ambient Decorative Mesh -->
    <div class="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/15"></div>
    <div class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15"></div>

    <div class="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
      <div class="flex items-start gap-4">
        <div
          class="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-brand-600 to-violet-600 text-white shadow-[0_8px_20px_-4px_rgba(79,70,229,0.5),inset_0_1px_1px_rgba(255,255,255,0.4)]"
        >
          <Truck class="size-6" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Master Kendaraan
            </h2>
            <span class="hidden rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 sm:inline-flex dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
              Rantai Odometer &amp; BBM
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Kelola unit armada, odometer terakhir, sisa stok BBM berantai, dan harga rata-rata tertimbang.
          </p>
        </div>
      </div>

      <!-- Primary Actions -->
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          onclick={loadAll}
          disabled={loading}
          title="Muat ulang data armada"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>

        {#if auth.can('master_vehicles', 'create')}
          <button
            onclick={openCreateVehicle}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <Plus class="size-4" /> Tambah Kendaraan
          </button>
        {/if}
      </div>
    </div>

    <!-- Segmented Tab Bar -->
    <div class="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800/80">
      <div
        role="tablist"
        aria-label="Tab Master Kendaraan dan Stok BBM"
        class="inline-flex rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'vehicles'}
          onclick={() => (activeTab = 'vehicles')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'vehicles'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Truck class="size-4" />
          <span>Data Armada</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'vehicles'
                ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {totalVehicles}
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'telemetry'}
          onclick={() => (activeTab = 'telemetry')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'telemetry'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Fuel class="size-4" />
          <span>Rantai BBM &amp; Telemetri</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'telemetry'
                ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {formatNumber(totalFuelStockLiters, 1)} L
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
      <button
        onclick={loadAll}
        class="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
      >
        Coba lagi
      </button>
    </div>
  {/if}

  <!-- ========================================== -->
  <!-- TAB 1: DATA ARMADA KENDARAAN               -->
  <!-- ========================================== -->
  {#if activeTab === 'vehicles'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      <!-- 4 KPI Bento Cards (PRD NumberTicker) -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Unit Armada</p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                <NumberTicker value={totalVehicles} suffix=" unit" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <Truck class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Armada Siap Jalan</p>
              <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                <NumberTicker value={readyVehiclesCount} suffix=" unit" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <ShieldCheck class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Stok BBM Tangki</p>
              <p class="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                <NumberTicker value={totalFuelStockLiters} decimals={1} suffix=" L" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <Fuel class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Nilai Saldo BBM Tangki</p>
              <p class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400">
                <NumberTicker value={Math.round(totalFuelValueRp)} prefix="Rp " />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
              <Wallet class="size-5" />
            </div>
          </div>
        </div>
      </div>

      <!-- Lightweight Static Operational Table Card (PRD 2.2) -->
      <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <!-- Filter & Search Toolbar -->
        <div class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              onclick={() => (typeFilter = 'Semua')}
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                {typeFilter === 'Semua'
                  ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
            >
              Semua Jenis
            </button>
            {#each uniqueTypes as vt (vt)}
              <button
                onclick={() => (typeFilter = vt)}
                class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                  {typeFilter === vt
                    ? 'bg-brand-600 text-white shadow-xs shadow-brand-600/30'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
              >
                {vt}
              </button>
            {/each}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select
              bind:value={statusFilter}
              aria-label="Filter status armada"
              class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
            >
              <option value="ALL">Semua Status</option>
              <option value="READY">Siap Jalan</option>
              <option value="ON_TRIP">Sedang On Trip</option>
              <option value="INACTIVE">Nonaktif</option>
            </select>

            <div class="relative flex-1 sm:flex-initial">
              <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                bind:value={query}
                placeholder="Cari kode, plat, merk, tipe, mesin..."
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none sm:w-64 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {#if query}
                <button
                  onclick={() => (query = '')}
                  class="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Bersihkan pencarian"
                >
                  <X class="size-3.5" />
                </button>
              {/if}
            </div>
          </div>
        </div>

        <!-- Static Dense Operational Table -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th class="px-5 py-3.5">Unit &amp; Plat Nomor</th>
                <th class="px-4 py-3.5">Jenis, Merk &amp; Mesin</th>
                <th class="px-4 py-3.5">Odometer Terakhir</th>
                <th class="px-4 py-3.5">Stok BBM (L)</th>
                <th class="px-4 py-3.5">Harga Rata-rata BBM</th>
                <th class="px-4 py-3.5">Status</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr>
                  <td colspan="7" class="px-4 py-16 text-center text-slate-400">
                    <LoaderCircle class="mx-auto mb-2.5 size-7 animate-spin text-brand-500" />
                    <p class="text-sm font-medium">Memuat data kendaraan...</p>
                  </td>
                </tr>
              {:else if filteredVehicles.length === 0}
                <tr>
                  <td colspan="7" class="px-4 py-16 text-center">
                    <div class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <Inbox class="size-6" />
                    </div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Tidak ada unit kendaraan yang cocok
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      Coba ubah filter jenis armada atau kata kunci pencarian.
                    </p>
                  </td>
                </tr>
              {:else}
                {#each filteredVehicles as v (v.id)}
                  {@const vStyle = getVehicleStyle(v.vehicleType)}
                  <tr class="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <!-- Icon + Plate Badge + Code -->
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-3.5">
                        <div
                          class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br {vStyle.avatar} text-white shadow-sm ring-1 ring-white/20"
                        >
                          <Truck class="size-5" />
                        </div>
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <span class="rounded-lg border border-slate-300 bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider text-white dark:border-white/20 dark:bg-slate-950">
                              {v.plateNumber}
                            </span>
                            {#if v.totalTrips > 0}
                              <span class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {v.totalTrips} SPJ
                              </span>
                            {/if}
                          </div>
                          <p class="mt-1 font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {v.vehicleCode}
                          </p>
                        </div>
                      </div>
                    </td>

                    <!-- Vehicle Type, Brand/Model, Engine & Year -->
                    <td class="px-4 py-3.5">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold {vStyle.badge}">
                          {v.vehicleType}
                        </span>
                        <span
                          class="inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold
                            {v.engineType === 'GASOLINE'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'}"
                        >
                          {v.engineType === 'GASOLINE' ? 'Bensin' : 'Diesel'}
                        </span>
                      </div>
                      {#if v.brand || v.model}
                        <p class="mt-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                          {[v.brand, v.model].filter(Boolean).join(' ')}
                        </p>
                      {/if}
                      <p class="mt-0.5 text-[11px] text-slate-400">
                        Produksi: {formatDateShort(v.productionDate)} • Perolehan: {v.acquisitionDate ? formatDateShort(v.acquisitionDate) : (v.acquisitionYear ?? '—')}
                      </p>
                    </td>

                    <!-- Chained Odometer -->
                    <td class="px-4 py-3.5">
                      <div class="inline-flex items-center gap-1.5 font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                        <Gauge class="size-4 text-slate-400" />
                        {formatNumber(v.currentKm)} <span class="text-xs font-normal text-slate-400">km</span>
                      </div>
                    </td>

                    <!-- Chained Fuel Stock -->
                    <td class="px-4 py-3.5">
                      <div class="inline-flex items-center gap-1.5 font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                        <Fuel class="size-4 text-amber-500" />
                        {formatNumber(v.currentFuelStock, 2)} <span class="text-xs font-normal text-slate-400">L</span>
                      </div>
                    </td>

                    <!-- Weighted Avg Fuel Price & Tank Value -->
                    <td class="px-4 py-3.5 tabular-nums">
                      <p class="font-semibold text-slate-800 dark:text-slate-100">
                        {formatRupiah(v.currentFuelAvgPrice)} <span class="text-xs font-normal text-slate-400">/ L</span>
                      </p>
                      <p class="text-[11px] text-slate-400">
                        Nilai: {formatRupiah(v.fuelValueRp)}
                      </p>
                    </td>

                    <!-- Status -->
                    <td class="px-4 py-3.5">
                      {#if v.activeTrip}
                        <span
                          title="Driver: {v.activeTrip.driver.name} • Tujuan: {v.activeTrip.destination}"
                          class="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                        >
                          <span class="size-1.5 animate-pulse rounded-full bg-amber-500"></span>
                          On Trip ({v.activeTrip.spjCode})
                        </span>
                      {:else}
                        <span
                          class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold
                            {v.isActive
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}"
                        >
                          <span
                            class="size-1.5 rounded-full {v.isActive ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'}"
                          ></span>
                          {v.isActive ? 'Siap Jalan' : 'Nonaktif'}
                        </span>
                      {/if}
                    </td>

                    <!-- Icon-only Actions -->
                    <td class="px-5 py-3.5 text-right">
                      <div class="inline-flex items-center justify-end gap-1.5">
                        <button
                          title="Lihat detail rantai BBM & telemetri"
                          aria-label="Lihat detail rantai BBM & telemetri"
                          onclick={() => (activeTab = 'telemetry')}
                          class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-violet-500/40 dark:hover:bg-violet-500/15 dark:hover:text-violet-300"
                        >
                          <Gauge class="size-4" />
                        </button>

                        {#if auth.can('master_vehicles', 'edit')}
                          <button
                            title="Edit data kendaraan"
                            aria-label="Edit data kendaraan"
                            onclick={() => openEditVehicle(v)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                          >
                            <Pencil class="size-4" />
                          </button>
                        {/if}

                        {#if auth.can('master_vehicles', 'delete')}
                          <button
                            title="Hapus kendaraan"
                            aria-label="Hapus kendaraan"
                            onclick={() =>
                              (deleteConfirm = {
                                id: v.id,
                                title: `Hapus kendaraan "${v.plateNumber}" (${v.vehicleCode})?`,
                                subtitle:
                                  'Unit kendaraan yang belum memiliki histori perjalanan SPJ, BBM, maupun Service akan dihapus permanen.'
                              })}
                            class="inline-flex items-center justify-center rounded-xl border border-red-200/80 bg-white p-2 text-red-600 transition hover:-translate-y-0.5 hover:bg-red-50 dark:border-red-500/30 dark:bg-slate-800/80 dark:text-red-400 dark:hover:bg-red-500/15"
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

        <div class="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          <span>Menampilkan <strong>{filteredVehicles.length}</strong> dari <strong>{totalVehicles}</strong> unit armada</span>
          <span>Odometer &amp; stok BBM diperbarui otomatis saat SPJ ditutup (CLOSED)</span>
        </div>
      </div>
    </div>
  {/if}

  <!-- ========================================== -->
  <!-- TAB 2: RANTAI BBM & TELEMETRI ARMADA       -->
  <!-- ========================================== -->
  {#if activeTab === 'telemetry'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-6">
      <div>
        <div class="mb-3">
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Kartu Armada — Saldo Awal SPJ Berikutnya &amp; GPS Terakhir
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Nilai di bawah ini otomatis menjadi <code>km_initial</code>, <code>fuel_stock_initial</code>, dan <code>fuel_price_initial</code> saat penerbitan SPJ baru.
          </p>
        </div>

        <!-- Bento Fleet Grid (PRD 2.2: BorderBeam highlight on active ON_TRIP fleet cards) -->
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {#each vehicles as v (v.id)}
            {@const vStyle = getVehicleStyle(v.vehicleType)}
            <div
              class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              {#if v.activeTrip}
              {:else}
                <div class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r {vStyle.bar}"></div>
              {/if}

              <div>
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3">
                    <div
                      class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br {vStyle.avatar} text-white shadow-sm"
                    >
                      <Truck class="size-5" />
                    </div>
                    <div>
                      <span class="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15">
                        {v.plateNumber}
                      </span>
                      <p class="mt-1 font-mono text-[11px] font-semibold text-slate-400">
                        {v.vehicleCode} • {v.vehicleType} • {v.engineType === 'GASOLINE' ? 'Bensin' : 'Diesel'}
                      </p>
                      {#if v.brand || v.model}
                        <p class="text-[11px] font-medium text-slate-500 dark:text-slate-300">
                          {[v.brand, v.model].filter(Boolean).join(' ')}
                        </p>
                      {/if}
                    </div>
                  </div>

                  {#if v.activeTrip}
                    <span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                      On Trip
                    </span>
                  {:else}
                    <span
                      class="rounded-full px-2.5 py-0.5 text-xs font-bold
                        {v.isActive
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}"
                    >
                      {v.isActive ? 'Siap' : 'Nonaktif'}
                    </span>
                  {/if}
                </div>

                <!-- Chained State Metrics Grid -->
                <div class="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      KM Awal Berikutnya
                    </p>
                    <p class="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatNumber(v.currentKm)} km
                    </p>
                  </div>
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Sisa Stok BBM
                    </p>
                    <p class="mt-0.5 text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {formatNumber(v.currentFuelStock, 2)} L
                    </p>
                  </div>
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Harga Rata-rata
                    </p>
                    <p class="mt-0.5 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {formatRupiah(v.currentFuelAvgPrice)}/L
                    </p>
                  </div>
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Nilai BBM Tangki
                    </p>
                    <p class="mt-0.5 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {formatRupiah(v.fuelValueRp)}
                    </p>
                  </div>
                </div>

                <!-- GPS Telemetry Status -->
                <div class="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span class="inline-flex items-center gap-1.5">
                    <MapPin class="size-3.5 text-brand-500" />
                    {#if v.lastLat !== null && v.lastLng !== null}
                      <span class="font-mono text-[11px]">{v.lastLat.toFixed(5)}, {v.lastLng.toFixed(5)}</span>
                    {:else}
                      <span>Belum ada telemetri GPS</span>
                    {/if}
                  </span>
                  {#if v.lastSpeed !== null}
                    <span class="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                      <Navigation class="size-3" /> {formatNumber(v.lastSpeed, 1)} km/j
                    </span>
                  {/if}
                </div>
              </div>

              <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                <span class="inline-flex items-center gap-1.5 text-slate-400">
                  <Wrench class="size-3.5" /> {v.totalServices} riwayat service
                </span>
                {#if auth.can('master_vehicles', 'edit')}
                  <button
                    onclick={() => openEditVehicle(v)}
                    class="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
                  >
                    Kalibrasi / Edit →
                  </button>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      </div>
    </div>
  {/if}
</div>

<!-- ========================================================= -->
<!-- MODAL: TAMBAH / EDIT KENDARAAN (WIDESCREEN 6XL)           -->
<!-- ========================================================= -->
{#if vehicleModalOpen}
  {@const previewStyle = getVehicleStyle(formType)}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingVehicle) vehicleModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] lg:grid-cols-[320px_1fr] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Left Showcase Panel: Live 3D Vehicle Identity Card (Seragam dengan User & Driver) -->
      <div class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-7 text-white lg:flex">
        <div
          class="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:28px_28px]"
        ></div>
        <div class="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-brand-500/25 blur-3xl"></div>
        <div class="pointer-events-none absolute -right-16 -bottom-16 size-56 rounded-full bg-violet-500/20 blur-3xl"></div>

        <div class="relative">
          <span class="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-300">
            <Sparkles class="size-3 text-brand-400" />
            Live Preview Unit Armada
          </span>

          <!-- Floating 3D Glass Vehicle Card -->
          <div class="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md">
            <div class="flex items-center justify-between">
              <div
                class="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br {previewStyle.avatar} text-white shadow-[0_8px_20px_-4px_rgba(59,130,246,0.5),inset_0_1px_1px_rgba(255,255,255,0.4)] ring-1 ring-white/25 transition-all duration-300"
              >
                <Truck class="size-7" />
              </div>
              <span class="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-cyan-300">
                {formCode.trim().toUpperCase() || 'SJTV0000'}
              </span>
            </div>

            <!-- Simulated Indonesian License Plate -->
            <div class="mt-4 inline-block rounded-xl border-2 border-white/30 bg-slate-950 px-3.5 py-1.5 shadow-inner">
              <p class="font-mono text-base font-extrabold tracking-widest text-white">
                {formPlate.trim().toUpperCase() || 'DA 0000 XX'}
              </p>
            </div>

            <p class="mt-2.5 truncate text-xs font-semibold text-slate-300">
              {formType.trim().toUpperCase() || 'TRUCK SEDANG'}
            </p>
            {#if formBrand.trim() || formModel.trim()}
              <p class="mt-0.5 truncate text-xs font-medium text-white">
                {[formBrand.trim(), formModel.trim()].filter(Boolean).join(' ')}
              </p>
            {/if}
            <div class="mt-2 flex flex-wrap items-center gap-1.5">
              <span
                class="inline-flex items-center rounded-md px-2 py-0.5 text-[10.5px] font-semibold
                  {formEngineType === 'GASOLINE'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-300'}"
              >
                {formEngineType === 'GASOLINE' ? 'Mesin Bensin (Gasoline)' : 'Mesin Diesel (Solar)'}
              </span>
            </div>
            {#if formProductionDate || formAcquisitionDate}
              <div class="mt-2.5 space-y-1 text-[11px] text-slate-400">
                {#if formProductionDate}
                  <p>Produksi: <span class="font-medium text-slate-200">{formatDateShort(formProductionDate)}</span></p>
                {/if}
                {#if formAcquisitionDate}
                  <p>Perolehan: <span class="font-medium text-slate-200">{formatDateShort(formAcquisitionDate)}</span></p>
                {/if}
              </div>
            {/if}

            <div class="mt-4 space-y-2 border-t border-white/10 pt-3.5 text-xs">
              <div class="flex items-center justify-between">
                <span class="text-slate-400">Odometer Saat Ini</span>
                <span class="font-bold tabular-nums text-white">{formatNumber(Number(formKm) || 0)} km</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-slate-400">Stok BBM Tangki</span>
                <span class="font-bold tabular-nums text-amber-300">{formatNumber(Number(formFuelStock) || 0, 2)} L</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-slate-400">Nilai Saldo BBM</span>
                <span class="font-bold tabular-nums text-emerald-300">{formatRupiah(previewFuelValueRp)}</span>
              </div>
            </div>

            <div class="mt-3.5 flex items-center gap-2 border-t border-white/10 pt-3.5">
              <span
                class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold
                  {formIsActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700/60 text-slate-400'}"
              >
                <span class="size-1.5 rounded-full {formIsActive ? 'bg-emerald-400' : 'bg-slate-400'}"></span>
                {formIsActive ? 'Unit Aktif' : 'Unit Nonaktif'}
              </span>
            </div>
          </div>
        </div>

        <!-- Chained Formula Explanation Box -->
        <div class="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Rantai Odometer &amp; BBM
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-slate-300">
            KM dan sisa stok BBM pada master kendaraan ini otomatis menjadi saldo awal SPJ baru, lalu ter-update atomik saat settlement SPJ ditutup (<code>CLOSED</code>).
          </p>
        </div>
      </div>

      <!-- Right Main Form Panel -->
      <div class="flex max-h-[88vh] flex-col overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-8 dark:border-slate-800">
          <div>
            <h3 class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              {editingVehicleId === null ? 'Tambah Unit Kendaraan Baru' : 'Edit & Kalibrasi Kendaraan'}
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              Lengkapi identitas unit armada serta saldo awal odometer dan stok BBM tangki.
            </p>
          </div>
          <button
            type="button"
            onclick={() => (vehicleModalOpen = false)}
            class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Tutup"
          >
            <X class="size-5" />
          </button>
        </div>

        <!-- Form Body -->
        <form onsubmit={handleSaveVehicle} class="flex flex-1 flex-col overflow-y-auto" novalidate>
          <div class="space-y-5 px-7 py-6 sm:px-8">
            {#if formError}
              <div
                transition:fly={{ y: -6, duration: 150 }}
                class="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              >
                <TriangleAlert class="size-4 shrink-0" />
                <span>{formError}</span>
              </div>
            {/if}

            <!-- Row 1: Kode Kendaraan & Plat Nomor -->
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="v-code" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Kode Kendaraan
                </label>
                <div class="flex gap-2">
                  <div class="relative flex-1">
                    <Hash class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="v-code"
                      type="text"
                      bind:value={formCode}
                      placeholder="SJTV0004"
                      class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 font-mono text-sm uppercase text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                  {#if editingVehicleId === null}
                    <button
                      type="button"
                      disabled={generatingCode}
                      onclick={fetchAutoCode}
                      title="Generate kode urut otomatis"
                      class="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <WandSparkles class="size-3.5 text-brand-500" />
                      Auto
                    </button>
                  {/if}
                </div>
              </div>

              <div>
                <label for="v-plate" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Plat Nomor Polisi
                </label>
                <div class="relative">
                  <Truck class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="v-plate"
                    type="text"
                    bind:value={formPlate}
                    placeholder="Contoh: DA 8702 JE"
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 font-mono text-sm uppercase text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <!-- Row 2: Jenis Kendaraan (Quick Pills + Custom Input) -->
            <div>
              <label for="v-type" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                Jenis Kendaraan
              </label>
              <input
                id="v-type"
                type="text"
                bind:value={formType}
                placeholder="Contoh: PICK UP / TRUCK KECIL / TRUCK SEDANG / TRUCK BESAR"
                class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm uppercase text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
              />
              <div class="mt-2 flex flex-wrap gap-1.5">
                {#each PRESET_VEHICLE_TYPES as preset}
                  {@const activePreset = formType.trim().toUpperCase() === preset.value}
                  <button
                    type="button"
                    title={preset.hint}
                    onclick={() => (formType = preset.value)}
                    class="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition
                      {activePreset
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}"
                  >
                    {#if activePreset}<Check class="size-3" />{/if}
                    {preset.label}
                  </button>
                {/each}
              </div>
            </div>

            <!-- Row 2a: Waktu Produksi & Waktu Perolehan (Terintegrasi Predictive Maintenance AI) -->
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="v-prod-date" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Waktu Produksi Kendaraan
                </label>
                <div class="relative">
                  <Calendar class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="v-prod-date"
                    type="date"
                    bind:value={formProductionDate}
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
                <p class="mt-1 text-[11px] text-slate-400">
                  Acuan usia mekanis &amp; deteksi Euro 2/Euro 4 pada AI Predictive Maintenance
                </p>
              </div>

              <div>
                <label for="v-acq-date" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Waktu Perolehan (Kepemilikan)
                </label>
                <div class="relative">
                  <Calendar class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="v-acq-date"
                    type="date"
                    bind:value={formAcquisitionDate}
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
                <p class="mt-1 text-[11px] text-slate-400">
                  Tanggal pembelian / mulai kepemilikan unit di perusahaan
                </p>
              </div>
            </div>

            <!-- Row 2b: Merk, Tipe Kendaraan & Jenis Mesin -->
            <div class="grid gap-4 sm:grid-cols-3">
              <div>
                <label for="v-brand" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Merk Kendaraan
                </label>
                <input
                  id="v-brand"
                  type="text"
                  list="vehicle-brand-options"
                  bind:value={formBrand}
                  placeholder="Contoh: Mitsubishi / Daihatsu"
                  class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                />
                <datalist id="vehicle-brand-options">
                  {#each COMMON_BRANDS as b}
                    <option value={b}></option>
                  {/each}
                </datalist>
              </div>

              <div>
                <label for="v-model" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Tipe / Model Kendaraan
                </label>
                <input
                  id="v-model"
                  type="text"
                  bind:value={formModel}
                  placeholder="Contoh: Gran Max / Canter FE 74"
                  class="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                />
              </div>

              <div>
                <span class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Jenis Mesin
                </span>
                <div class="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/80">
                  <button
                    type="button"
                    onclick={() => (formEngineType = 'DIESEL')}
                    class="rounded-lg px-2.5 py-2 text-xs font-semibold transition
                      {formEngineType === 'DIESEL'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'}"
                  >
                    Diesel
                  </button>
                  <button
                    type="button"
                    onclick={() => (formEngineType = 'GASOLINE')}
                    class="rounded-lg px-2.5 py-2 text-xs font-semibold transition
                      {formEngineType === 'GASOLINE'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700'}"
                  >
                    Bensin
                  </button>
                </div>
                <p class="mt-1 text-[11px] text-slate-400">
                  Menentukan jadwal perawatan otomatis
                </p>
              </div>
            </div>

            <!-- Row 3: Chained State (Odometer, Stok BBM, Harga Rata-rata BBM) -->
            <div class="grid gap-4 sm:grid-cols-3">
              <div>
                <label for="v-km" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Odometer Saat Ini (KM)
                </label>
                <div class="relative">
                  <Gauge class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="v-km"
                    type="number"
                    min="0"
                    step="1"
                    bind:value={formKm}
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label for="v-fuel" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Stok BBM Tangki (Liter)
                </label>
                <div class="relative">
                  <Fuel class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="v-fuel"
                    type="number"
                    min="0"
                    step="0.5"
                    bind:value={formFuelStock}
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label for="v-price" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Harga Rata-rata (Rp/L)
                </label>
                <div class="relative">
                  <Wallet class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="v-price"
                    type="number"
                    min="0"
                    step="100"
                    bind:value={formFuelPrice}
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <!-- Row 4: Clean Neutral Status Switch -->
            <div class="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div>
                <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">Status Armada Aktif</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Nonaktifkan sementara jika armada sedang perbaikan besar / tidak beroperasi.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={formIsActive}
                aria-label="Status kendaraan aktif"
                onclick={() => (formIsActive = !formIsActive)}
                class="relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 {formIsActive ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-700'}"
              >
                <span
                  class="absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-xs transition-transform duration-200 {formIsActive ? 'translate-x-5' : ''}"
                ></span>
              </button>
            </div>
          </div>

          <!-- Pinned Clean Footer -->
          <div class="mt-auto flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-950/40">
            <button
              type="button"
              onclick={() => (vehicleModalOpen = false)}
              class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingVehicle}
              class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
            >
              {#if savingVehicle}
                <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
              {:else}
                <Save class="size-4" /> {editingVehicleId === null ? 'Simpan Kendaraan Baru' : 'Simpan Perubahan'}
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

<!-- ========================================================= -->
<!-- MODAL: KONFIRMASI HAPUS (CLEAN DIALOG 2XL)                -->
<!-- ========================================================= -->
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
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="p-7 sm:p-8">
        <div class="flex items-start gap-4">
          <div class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
            <Trash2 class="size-6" />
          </div>
          <div class="min-w-0 flex-1">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">
              {deleteConfirm.title}
            </h3>
            <p class="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              {deleteConfirm.subtitle}
            </p>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-950/40">
        <button
          type="button"
          disabled={deleting}
          onclick={() => (deleteConfirm = null)}
          class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={deleting}
          onclick={executeDelete}
          class="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-red-600/25 transition hover:bg-red-700 disabled:opacity-60"
        >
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
