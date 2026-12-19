<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import { auth } from '#lib/stores/auth.svelte';
  import BorderBeam from '#lib/components/ui/BorderBeam.svelte';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import FleetLiveMap, {
    type MapFleetItem,
    type RoutePoint
  } from '#lib/components/ui/FleetLiveMap.svelte';
  import {
    LayoutDashboard,
    Route,
    Fuel,
    Truck,
    ClipboardCheck,
    FileText,
    Calculator,
    RefreshCw,
    LoaderCircle,
    TriangleAlert,
    CheckCircle2,
    MapPin,
    Navigation,
    Gauge,
    Wallet,
    Radio,
    ExternalLink,
    X,
    Inbox,
    Clock,
    LocateFixed,
    Activity,
    ArrowUpRight,
    ShieldCheck
  } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

  type TabKey = 'command' | 'analytics';
  type FleetFilter = 'ALL' | 'ON_TRIP' | 'READY';
  type SseState = 'connecting' | 'live' | 'offline';
  type SpjStatus =
    | 'DRAFT'
    | 'ON_TRIP'
    | 'ARRIVED'
    | 'RETURNING_TO_HO'
    | 'RETURNED_TO_HO'
    | 'VERIFIED_ACCOUNTING'
    | 'CLOSED';

  const STATUS_META: Record<SpjStatus, { label: string; short: string; badge: string; bar: string }> = {
    DRAFT: {
      label: 'Draft Penerbitan',
      short: 'DRAFT',
      badge:
        'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
      bar: 'bg-slate-400'
    },
    ON_TRIP: {
      label: 'Menuju Tujuan',
      short: 'ON_TRIP',
      badge:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
      bar: 'bg-amber-500'
    },
    ARRIVED: {
      label: 'Tiba di Tujuan',
      short: 'ARRIVED',
      badge:
        'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
      bar: 'bg-sky-500'
    },
    RETURNING_TO_HO: {
      label: 'Kembali ke Head Office',
      short: 'BALIK_HO',
      badge:
        'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300',
      bar: 'bg-indigo-500'
    },
    RETURNED_TO_HO: {
      label: 'Tiba di Head Office',
      short: 'TIBA_HO',
      badge:
        'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300',
      bar: 'bg-teal-500'
    },
    VERIFIED_ACCOUNTING: {
      label: 'Verifikasi Accounting',
      short: 'VERIFIED',
      badge:
        'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300',
      bar: 'bg-violet-500'
    },
    CLOSED: {
      label: 'Selesai & Terkunci',
      short: 'CLOSED',
      badge:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
      bar: 'bg-emerald-500'
    }
  };

  interface FleetRow extends MapFleetItem {
    currentKm: number;
    currentFuelStock: number;
    currentFuelAvgPrice: number;
  }

  interface RecentSpjRow {
    id: number;
    spjNumber: number;
    spjCode: string;
    spjDate: string;
    customerName: string;
    destination: string;
    status: SpjStatus;
    kmDepart: number;
    kmArrival: number | null;
    actualDistanceKm: number;
    cashAdvanceRp: number;
    totalExpensesRp: number;
    balanceDifferenceRp: number;
    vehicle: { id: number; vehicleCode: string; plateNumber: string; vehicleType: string } | null;
    driverName: string;
    gpsPointsCount: number;
  }

  interface PendingSettlementRow {
    id: number;
    spjCode: string;
    customerName: string;
    destination: string;
    status: SpjStatus;
    arrivalDate: string | null;
    plateNumber: string;
    driverName: string;
    cashAdvanceRp: number;
    balanceDifferenceRp: number;
  }

  interface DashboardData {
    generatedAt: string;
    periodLabel: string;
    kpis: {
      activeTrips: number;
      monthlyFuelSpendRp: number;
      monthlyFuelLiters: number;
      monthlyFuelRefills: number;
      fleetReady: number;
      fleetTotal: number;
      fleetOnTrip: number;
      pendingSettlement: number;
      monthlyDistanceKm: number;
      avgKmPerLiter: number;
      monthlyCashAdvanceRp: number;
      monthlyExpensesRp: number;
      totalFuelTankLiters: number;
      totalFuelTankValueRp: number;
    };
    statusBreakdown: Record<SpjStatus, number>;
    fleetStatus: FleetRow[];
    recentSpj: RecentSpjRow[];
    pendingSettlements: PendingSettlementRow[];
  }

  // UI States
  let activeTab = $state<TabKey>('command');
  let fleetFilter = $state<FleetFilter>('ALL');
  let loading = $state(true);
  let error = $state('');
  let sseState = $state<SseState>('connecting');
  let lastSsePing = $state<string | null>(null);

  // Dashboard Data
  let data = $state<DashboardData | null>(null);
  let liveFleet = $state<FleetRow[]>([]);

  // Map & Route Playback States
  let mapComponent = $state<FleetLiveMap | null>(null);
  let selectedVehicleId = $state<number | null>(null);
  let routePoints = $state<RoutePoint[]>([]);
  let routeLabel = $state('');
  let loadingRoute = $state(false);

  // Toast
  let toast = $state<{ type: 'success' | 'error'; message: string } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  function showToast(message: string, type: 'success' | 'error' = 'success') {
    toast = { type, message };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast = null;
    }, 3400);
  }

  let eventSource: EventSource | null = null;

  const hour = new Date().getHours();
  const greeting =
    hour < 11
      ? 'Selamat pagi'
      : hour < 15
        ? 'Selamat siang'
        : hour < 19
          ? 'Selamat sore'
          : 'Selamat malam';

  const kpis = $derived(
    data?.kpis ?? {
      activeTrips: 0,
      monthlyFuelSpendRp: 0,
      monthlyFuelLiters: 0,
      monthlyFuelRefills: 0,
      fleetReady: 0,
      fleetTotal: 0,
      fleetOnTrip: 0,
      pendingSettlement: 0,
      monthlyDistanceKm: 0,
      avgKmPerLiter: 0,
      monthlyCashAdvanceRp: 0,
      monthlyExpensesRp: 0,
      totalFuelTankLiters: 0,
      totalFuelTankValueRp: 0
    }
  );

  const filteredFleet = $derived(
    liveFleet.filter((v) => {
      if (fleetFilter === 'ON_TRIP') return v.status === 'ON_TRIP';
      if (fleetFilter === 'READY') return v.status === 'READY';
      return true;
    })
  );

  const gpsActiveFleetCount = $derived(
    liveFleet.filter((v) => v.latitude !== null && v.longitude !== null).length
  );

  const totalSpjAllStatus = $derived.by(() => {
    if (!data) return 0;
    return Object.values(data.statusBreakdown).reduce((a, b) => a + b, 0);
  });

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

  function formatDateId(iso: string | null) {
    if (!iso) return '—';
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(d);
  }

  function formatTimeAgo(iso: string | null) {
    if (!iso) return 'Belum ada GPS';
    const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diffSec < 60) return 'Baru saja';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mnt lalu`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
    return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(
      new Date(iso)
    );
  }

  async function loadDashboard() {
    loading = true;
    error = '';
    try {
      const res = await fetch(`${API_BASE}/dashboard`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? `Gagal memuat dashboard (${res.status})`);
      }
      const payload: DashboardData = await res.json();
      data = payload;
      liveFleet = payload.fleetStatus;
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal terhubung ke server API.';
    } finally {
      loading = false;
    }
  }

  function connectSse() {
    if (!auth.token || typeof window === 'undefined') return;
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }

    sseState = 'connecting';
    const url = `${API_BASE}/tracking/stream?token=${encodeURIComponent(auth.token)}`;
    const es = new EventSource(url);
    eventSource = es;

    es.onopen = () => {
      sseState = 'live';
    };

    es.addEventListener('snapshot', (ev: MessageEvent) => {
      sseState = 'live';
      try {
        const parsed = JSON.parse(ev.data) as {
          timestamp: string;
          fleet: MapFleetItem[];
        };
        lastSsePing = parsed.timestamp;
        if (Array.isArray(parsed.fleet)) {
          const mapById = new Map(parsed.fleet.map((f) => [f.vehicleId, f]));
          if (liveFleet.length > 0) {
            liveFleet = liveFleet.map((existing) => {
              const incoming = mapById.get(existing.vehicleId);
              return incoming ? { ...existing, ...incoming } : existing;
            });
          } else {
            liveFleet = parsed.fleet.map((f) => ({
              ...f,
              currentKm: 0,
              currentFuelStock: 0,
              currentFuelAvgPrice: 0
            }));
          }
        }
      } catch {
        // ignore malformed chunk
      }
    });

    es.addEventListener('position_update', (ev: MessageEvent) => {
      sseState = 'live';
      try {
        const parsed = JSON.parse(ev.data) as {
          timestamp: string;
          vehicle: MapFleetItem;
        };
        lastSsePing = parsed.timestamp;
        const incoming = parsed.vehicle;
        const idx = liveFleet.findIndex((v) => v.vehicleId === incoming.vehicleId);
        if (idx >= 0) {
          liveFleet = liveFleet.map((v, i) => (i === idx ? { ...v, ...incoming } : v));
        } else {
          liveFleet = [
            ...liveFleet,
            { ...incoming, currentKm: 0, currentFuelStock: 0, currentFuelAvgPrice: 0 }
          ];
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('heartbeat', (ev: MessageEvent) => {
      sseState = 'live';
      try {
        const parsed = JSON.parse(ev.data) as { timestamp: string };
        lastSsePing = parsed.timestamp;
      } catch {
        // ignore
      }
    });

    es.onerror = () => {
      sseState = 'offline';
    };
  }

  function handleSelectVehicle(vehicleId: number) {
    selectedVehicleId = vehicleId;
    const item = liveFleet.find((v) => v.vehicleId === vehicleId);
    if (item && item.latitude !== null && item.longitude !== null) {
      mapComponent?.focusVehicle(vehicleId);
    } else if (item) {
      showToast(`${item.plateNumber} belum memiliki koordinat GPS terekam.`, 'error');
    }
  }

  async function loadSpjRoutePlayback(spjId: number, label: string) {
    loadingRoute = true;
    try {
      const res = await fetch(`${API_BASE}/tracking/spj/${spjId}/route`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (!res.ok) {
        throw new Error('Gagal memuat riwayat rute GPS SPJ.');
      }
      const payload: { points: RoutePoint[] } = await res.json();
      if (payload.points.length === 0) {
        showToast(`Belum ada titik GPS terekam untuk ${label}.`, 'error');
        return;
      }
      activeTab = 'command';
      routePoints = payload.points;
      routeLabel = label;
      showToast(`Menampilkan ${payload.points.length} titik rute GPS untuk ${label}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat rute GPS.', 'error');
    } finally {
      loadingRoute = false;
    }
  }

  function clearRoutePlayback() {
    routePoints = [];
    routeLabel = '';
    mapComponent?.focusSamarinda();
  }

  onMount(async () => {
    await loadDashboard();
    connectSse();
  });

  onDestroy(() => {
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
  });
</script>

<svelte:head><title>Dashboard Command Center — isystem trans</title></svelte:head>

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
      type="button"
      onclick={() => (toast = null)}
      class="ml-1 rounded-lg p-1 opacity-60 hover:opacity-100"
      aria-label="Tutup notifikasi"
    >
      <X class="size-3.5" />
    </button>
  </div>
{/if}

<div class="space-y-6">
  <!-- Modern Hero Header + Segmented Pill Tabs (Seragam dengan SPJ, Vehicles, Fuel & Settlements) -->
  <div
    class="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
  >
    <BorderBeam size={180} duration={9} />
    <!-- Ambient Decorative Mesh -->
    <div
      class="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/15"
    ></div>
    <div
      class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15"
    ></div>

    <div class="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
      <div class="flex items-start gap-4">
        <div
          class="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-violet-600 text-white shadow-[0_8px_20px_-4px_rgba(37,99,235,0.5),inset_0_1px_1px_rgba(255,255,255,0.4)]"
        >
          <LayoutDashboard class="size-6" />
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              {greeting}, {auth.user?.name?.split(' ')[0] ?? 'Admin'}
            </h2>
            {#if data?.periodLabel}
              <span
                class="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
              >
                {data.periodLabel}
              </span>
            {/if}
            <span
              class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold
                {sseState === 'live'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : sseState === 'connecting'
                    ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'}"
            >
              <span
                class="size-1.5 rounded-full
                  {sseState === 'live'
                    ? 'animate-pulse bg-emerald-500'
                    : sseState === 'connecting'
                      ? 'animate-pulse bg-amber-500'
                      : 'bg-slate-400'}"
              ></span>
              {sseState === 'live'
                ? 'Live GPS SSE Aktif'
                : sseState === 'connecting'
                  ? 'Menghubungkan SSE...'
                  : 'SSE Terputus'}
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Pusat kendali operasional armada, pelacakan GPS real-time, dan ringkasan settlement PT. Semesta Jaya Transport.
          </p>
        </div>
      </div>

      <!-- Primary Actions -->
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onclick={loadDashboard}
          disabled={loading}
          title="Muat ulang ringkasan dashboard"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>
      </div>
    </div>

    <!-- Segmented Tab Bar -->
    <div
      class="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800/80"
    >
      <div
        role="tablist"
        aria-label="Tab Dashboard Operasional"
        class="inline-flex max-w-full overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'command'}
          onclick={() => (activeTab = 'command')}
          class="flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'command'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Radio class="size-4" />
          <span>Command Center &amp; Peta Live</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'command'
                ? 'bg-amber-50 text-amber-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {kpis.activeTrips} ON_TRIP
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'analytics'}
          onclick={() => (activeTab = 'analytics')}
          class="flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'analytics'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Activity class="size-4" />
          <span>Analitik &amp; Antrean Settlement</span>
          {#if kpis.pendingSettlement > 0}
            <span
              class="rounded-full px-2 py-0.5 text-xs font-bold
                {activeTab === 'analytics'
                  ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white'
                  : 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300'}"
            >
              {kpis.pendingSettlement}
            </span>
          {/if}
        </button>
      </div>

      <p class="hidden text-xs text-slate-400 md:block">
        {#if activeTab === 'command'}
          Peta interaktif Leaflet terhubung SSE <code>/tracking/stream</code> • {gpsActiveFleetCount} armada memiliki posisi GPS.
        {:else}
          Pipeline status SPJ, efisiensi BBM bulanan, dan daftar tunggu verifikasi Form Dinas.
        {/if}
      </p>
    </div>
  </div>

  {#if error}
    <div
      class="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
    >
      <div class="flex items-center gap-2.5">
        <TriangleAlert class="size-4 shrink-0" />
        <span>{error}</span>
      </div>
      <button
        type="button"
        onclick={loadDashboard}
        class="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
      >
        Coba lagi
      </button>
    </div>
  {/if}

  <!-- 4 Animated Bento KPI Cards (PRD 2.2 & 2.3) -->
  <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
    <!-- Active Trips (BorderBeam highlight saat ada ON_TRIP) -->
    <div
      class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      {#if kpis.activeTrips > 0}
        <BorderBeam size={110} duration={5} />
      {/if}
      <div class="flex items-start justify-between">
        <div>
          <p class="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Trip Aktif
          </p>
          <p class="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            <NumberTicker value={kpis.activeTrips} suffix=" trip" />
          </p>
        </div>
        <div
          class="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-600/25"
        >
          <Route class="size-5" />
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-400">
        {kpis.fleetOnTrip} dari {kpis.fleetTotal} unit sedang <strong>ON_TRIP</strong>
      </p>
    </div>

    <!-- Monthly Fuel Spend -->
    <div
      class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-start justify-between">
        <div>
          <p class="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            BBM Bulan Ini
          </p>
          <p class="mt-2 text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
            <NumberTicker value={kpis.monthlyFuelSpendRp} prefix="Rp " />
          </p>
        </div>
        <div
          class="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/25"
        >
          <Fuel class="size-5" />
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-400">
        {formatNumber(kpis.monthlyFuelLiters, 1)} L • {kpis.monthlyFuelRefills} pengisian (HOME + GO)
      </p>
    </div>

    <!-- Fleet Ready -->
    <div
      class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-start justify-between">
        <div>
          <p class="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Armada Siap
          </p>
          <p class="mt-2 text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
            <NumberTicker value={kpis.fleetReady} suffix=" unit" />
          </p>
        </div>
        <div
          class="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25"
        >
          <Truck class="size-5" />
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-400">
        Saldo tangki: {formatNumber(kpis.totalFuelTankLiters, 1)} L ({formatRupiah(kpis.totalFuelTankValueRp)})
      </p>
    </div>

    <!-- Pending Settlement -->
    <div
      class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-start justify-between">
        <div>
          <p class="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Menunggu Settlement
          </p>
          <p class="mt-2 text-3xl font-bold tracking-tight text-violet-600 dark:text-violet-400">
            <NumberTicker value={kpis.pendingSettlement} suffix=" SPJ" />
          </p>
        </div>
        <div
          class="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-700 text-white shadow-lg shadow-violet-500/25"
        >
          <ClipboardCheck class="size-5" />
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-400">
        ARRIVED &amp; VERIFIED menunggu penutupan Form Dinas
      </p>
    </div>
  </div>

  <!-- ========================================== -->
  <!-- TAB 1: COMMAND CENTER & LIVE LEAFLET MAP   -->
  <!-- ========================================== -->
  {#if activeTab === 'command'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-6">
      <!-- Map + Live Fleet Sidebar -->
      <div class="grid gap-5 xl:grid-cols-3">
        <!-- Interactive Leaflet Fleet Map -->
        <div
          class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs xl:col-span-2 dark:border-slate-800 dark:bg-slate-900"
        >
          <div
            class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800"
          >
            <div>
              <div class="flex items-center gap-2">
                <h3 class="font-bold text-slate-900 dark:text-white">Peta Armada Live (Leaflet)</h3>
                {#if routePoints.length > 0}
                  <span
                    class="rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                  >
                    Playback: {routeLabel} ({routePoints.length} titik)
                  </span>
                {/if}
              </div>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Stream real-time <code>GET /api/v1/tracking/stream</code>
                {#if lastSsePing}
                  • Sinkron: {formatTimeAgo(lastSsePing)}
                {/if}
              </p>
            </div>

            <div class="flex items-center gap-2">
              {#if routePoints.length > 0}
                <button
                  type="button"
                  onclick={clearRoutePlayback}
                  class="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                >
                  <X class="size-3.5" /> Tutup Rute
                </button>
              {/if}
              <button
                type="button"
                onclick={() => mapComponent?.focusSamarinda()}
                class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <LocateFixed class="size-3.5 text-brand-500" /> Samarinda
              </button>
            </div>
          </div>

          <FleetLiveMap
            bind:this={mapComponent}
            fleet={liveFleet}
            {selectedVehicleId}
            {routePoints}
            {routeLabel}
            onSelectVehicle={(vid) => (selectedVehicleId = vid)}
          />
        </div>

        <!-- Status Armada Live Panel -->
        <div
          class="flex max-h-[505px] flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h3 class="font-bold text-slate-900 dark:text-white">Status Armada</h3>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Klik unit untuk fokus lokasi pada peta
                </p>
              </div>
              <a
                href="/master/vehicles"
                class="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
              >
                Master →
              </a>
            </div>

            <!-- Filter Pills -->
            <div class="mt-3 flex gap-1.5">
              {#each [
                { key: 'ALL', label: `Semua (${liveFleet.length})` },
                { key: 'ON_TRIP', label: `On Trip (${kpis.fleetOnTrip})` },
                { key: 'READY', label: `Siap (${kpis.fleetReady})` }
              ] as f (f.key)}
                <button
                  type="button"
                  onclick={() => (fleetFilter = f.key as FleetFilter)}
                  class="rounded-lg px-2.5 py-1 text-[11px] font-semibold transition
                    {fleetFilter === f.key
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'}"
                >
                  {f.label}
                </button>
              {/each}
            </div>
          </div>

          <div class="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {#if loading && liveFleet.length === 0}
              <div class="flex flex-col items-center justify-center py-16 text-slate-400">
                <LoaderCircle class="mb-2 size-6 animate-spin text-brand-500" />
                <span class="text-xs">Memuat armada...</span>
              </div>
            {:else if filteredFleet.length === 0}
              <div class="flex flex-col items-center justify-center py-16 text-center text-slate-400">
                <Truck class="mb-2 size-6 opacity-50" />
                <p class="text-xs font-medium">Tidak ada unit pada filter ini.</p>
              </div>
            {:else}
              {#each filteredFleet as v (v.vehicleId)}
                <div
                  class="relative p-4 transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40
                    {selectedVehicleId === v.vehicleId ? 'bg-brand-50/50 dark:bg-brand-500/10' : ''}"
                >
                  {#if v.status === 'ON_TRIP'}
                    <BorderBeam size={80} duration={7} />
                  {/if}
                  <div class="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onclick={() => handleSelectVehicle(v.vehicleId)}
                      class="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      <div
                        class="flex size-9 shrink-0 items-center justify-center rounded-xl
                          {v.status === 'ON_TRIP'
                            ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300'}"
                      >
                        <Truck class="size-4" />
                      </div>
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2">
                          <span
                            class="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15"
                          >
                            {v.plateNumber}
                          </span>
                          <span class="truncate text-[11px] text-slate-400">{v.vehicleType}</span>
                        </div>
                        {#if v.activeTrip}
                          <p class="mt-1 truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {v.activeTrip.spjCode} • {v.activeTrip.destination}
                          </p>
                          <p class="text-[11px] text-slate-500 dark:text-slate-400">
                            Driver: {v.activeTrip.driverName} • {formatNumber(v.speedKmh)} km/j
                          </p>
                        {:else}
                          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            ODO {formatNumber(v.currentKm)} km • BBM {formatNumber(v.currentFuelStock, 1)} L
                          </p>
                        {/if}
                        <p class="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
                          <Clock class="size-3" />
                          {formatTimeAgo(v.lastTrackedAt)}
                        </p>
                      </div>
                    </button>

                    <div class="flex shrink-0 flex-col items-end gap-1.5">
                      <span
                        class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold
                          {v.status === 'ON_TRIP'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'}"
                      >
                        <span
                          class="size-1.5 rounded-full {v.status === 'ON_TRIP' ? 'animate-pulse bg-amber-500' : 'bg-emerald-500'}"
                        ></span>
                        {v.status === 'ON_TRIP' ? 'On Trip' : 'Siap'}
                      </span>

                      {#if v.activeTrip}
                        <button
                          type="button"
                          disabled={loadingRoute}
                          onclick={() =>
                            loadSpjRoutePlayback(
                              v.activeTrip!.id,
                              `${v.activeTrip!.spjCode} (${v.plateNumber})`
                            )}
                          class="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                        >
                          <Navigation class="size-3" /> Rute
                        </button>
                      {/if}
                    </div>
                  </div>
                </div>
              {/each}
            {/if}
          </div>
        </div>
      </div>

      <!-- SPJ Terbaru (Lightweight Static Operational Table — PRD 2.2) -->
      <div
        class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800"
        >
          <div>
            <h3 class="font-bold text-slate-900 dark:text-white">SPJ Terbaru</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              8 Surat Perintah Jalan terakhir beserta status operasional dan realisasi biaya
            </p>
          </div>
          <a
            href="/spj"
            class="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            Kelola semua SPJ <ArrowUpRight class="size-4" />
          </a>
        </div>

        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          tabindex="0"
          role="region"
          aria-label="Tabel SPJ Terbaru"
          class="overflow-x-auto"
        >
          <table class="w-full text-left text-sm">
            <thead
              class="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400"
            >
              <tr>
                <th scope="col" class="px-5 py-3">No. SPJ</th>
                <th scope="col" class="px-4 py-3">Customer &amp; Tujuan</th>
                <th scope="col" class="px-4 py-3">Armada &amp; Driver</th>
                <th scope="col" class="px-4 py-3">Jarak</th>
                <th scope="col" class="px-4 py-3 text-right">Uang Muka / Biaya</th>
                <th scope="col" class="px-4 py-3">Status</th>
                <th scope="col" class="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading && !data}
                <tr>
                  <td colspan="7" class="px-4 py-12 text-center text-slate-400">
                    <LoaderCircle class="mx-auto mb-2 size-6 animate-spin text-brand-500" />
                    <span class="text-xs">Memuat SPJ terbaru...</span>
                  </td>
                </tr>
              {:else if !data || data.recentSpj.length === 0}
                <tr>
                  <td colspan="7" class="px-4 py-14 text-center">
                    <div
                      class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"
                    >
                      <Inbox class="size-6" />
                    </div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Belum ada SPJ diterbitkan
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      Terbitkan SPJ pertama untuk mulai memantau perjalanan armada.
                    </p>
                  </td>
                </tr>
              {:else}
                {#each data.recentSpj as s (s.id)}
                  {@const st = STATUS_META[s.status]}
                  <tr class="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <a
                        href="/spj?spjId={s.id}"
                        class="font-mono text-sm font-bold text-brand-600 hover:underline dark:text-brand-400"
                      >
                        {s.spjCode}
                      </a>
                      <p class="text-[11px] text-slate-400">{formatDateId(s.spjDate)}</p>
                    </td>
                    <td class="px-4 py-3.5">
                      <p class="max-w-[200px] truncate font-semibold text-slate-800 dark:text-slate-100">
                        {s.customerName}
                      </p>
                      <p class="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <MapPin class="size-3 shrink-0 text-rose-500" />
                        <span class="max-w-[180px] truncate">{s.destination}</span>
                      </p>
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      {#if s.vehicle}
                        <span
                          class="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white dark:bg-slate-950"
                        >
                          {s.vehicle.plateNumber}
                        </span>
                      {/if}
                      <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{s.driverName}</p>
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap text-xs tabular-nums">
                      {#if s.actualDistanceKm > 0}
                        <span class="font-semibold text-slate-800 dark:text-slate-100">
                          {formatNumber(s.actualDistanceKm)} km
                        </span>
                      {:else}
                        <span class="text-slate-400">ODO {formatNumber(s.kmDepart)}</span>
                      {/if}
                    </td>
                    <td class="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                      <p class="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {formatRupiah(s.cashAdvanceRp)}
                      </p>
                      <p class="text-[11px] text-slate-400">
                        Biaya: {formatRupiah(s.totalExpensesRp)}
                      </p>
                    </td>
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span
                        class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold {st.badge}"
                      >
                        {st.short}
                      </span>
                    </td>
                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5">
                        {#if s.gpsPointsCount > 0}
                          <button
                            type="button"
                            title="Tampilkan Rute GPS di Peta"
                            onclick={() =>
                              loadSpjRoutePlayback(
                                s.id,
                                `${s.spjCode} (${s.vehicle?.plateNumber ?? ''})`
                              )}
                            class="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                          >
                            <Navigation class="size-3" /> Rute
                          </button>
                        {/if}
                        <a
                          href="/spj?spjId={s.id}"
                          class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Detail
                        </a>
                        {#if s.status === 'ARRIVED' || s.status === 'VERIFIED_ACCOUNTING'}
                          <a
                            href="/settlements?spjId={s.id}"
                            class="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300"
                          >
                            Settlement
                          </a>
                        {/if}
                      </div>
                    </td>
                  </tr>
                {/each}
              {/if}
            </tbody>
          </table>
        </div>
      </div>
    </div>

  <!-- ========================================== -->
  <!-- TAB 2: ANALITIK & ANTREAN SETTLEMENT       -->
  <!-- ========================================== -->
  {:else}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-6">
      <!-- Monthly Operational & Financial Highlights -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Jarak Tempuh Bulan Ini</span>
            <Gauge class="size-4 text-brand-500" />
          </div>
          <p class="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            <NumberTicker value={kpis.monthlyDistanceKm} suffix=" km" />
          </p>
          <p class="mt-1 text-[11px] text-slate-400">Akumulasi jarak aktual SPJ bulan ini</p>
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Efisiensi BBM Rata-rata</span>
            <Fuel class="size-4 text-amber-500" />
          </div>
          <p class="mt-2 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            <NumberTicker value={kpis.avgKmPerLiter} decimals={2} suffix=" km/L" />
          </p>
          <p class="mt-1 text-[11px] text-slate-400">Rasio jarak aktual / konsumsi BBM</p>
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Uang Muka Bulan Ini</span>
            <Wallet class="size-4 text-sky-500" />
          </div>
          <p class="mt-2 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            <NumberTicker value={kpis.monthlyCashAdvanceRp} prefix="Rp " />
          </p>
          <p class="mt-1 text-[11px] text-slate-400">Total uang muka jalan dicairkan</p>
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-slate-500 dark:text-slate-400">Realisasi Biaya Bulan Ini</span>
            <Calculator class="size-4 text-violet-500" />
          </div>
          <p class="mt-2 text-2xl font-bold tabular-nums text-violet-600 dark:text-violet-400">
            <NumberTicker value={kpis.monthlyExpensesRp} prefix="Rp " />
          </p>
          <p class="mt-1 text-[11px] text-slate-400">BBM + Uang Dinas + Biaya Jalan + Service</p>
        </div>
      </div>

      <div class="grid gap-5 xl:grid-cols-2">
        <!-- Pipeline Status SPJ (5 Stages) -->
        <div
          class="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <h3 class="font-bold text-slate-900 dark:text-white">Distribusi Pipeline 7 Tahap SPJ</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                Total keseluruhan: {totalSpjAllStatus} SPJ tercatat
              </p>
            </div>
            <FileText class="size-5 text-brand-500" />
          </div>

          <div class="mt-5 space-y-4">
            {#each ['DRAFT', 'ON_TRIP', 'ARRIVED', 'RETURNING_TO_HO', 'RETURNED_TO_HO', 'VERIFIED_ACCOUNTING', 'CLOSED'] as stKey (stKey)}
              {@const st = stKey as SpjStatus}
              {@const count = data?.statusBreakdown?.[st] ?? 0}
              {@const pct = totalSpjAllStatus > 0 ? Math.round((count / totalSpjAllStatus) * 100) : 0}
              <div>
                <div class="flex items-center justify-between text-xs">
                  <span class="font-semibold text-slate-700 dark:text-slate-200">
                    {STATUS_META[st].label} ({STATUS_META[st].short})
                  </span>
                  <span class="font-bold tabular-nums text-slate-900 dark:text-white">
                    {count} SPJ <span class="font-normal text-slate-400">({pct}%)</span>
                  </span>
                </div>
                <div class="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    class="h-full rounded-full transition-all duration-500 {STATUS_META[st].bar}"
                    style="width: {pct}%"
                  ></div>
                </div>
              </div>
            {/each}
          </div>
        </div>

        <!-- Antrean Settlement Form Dinas -->
        <div
          class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div
            class="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800"
          >
            <div>
              <h3 class="font-bold text-slate-900 dark:text-white">Antrean Settlement Form Dinas</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                SPJ berstatus ARRIVED &amp; VERIFIED_ACCOUNTING siap ditindaklanjuti
              </p>
            </div>
            <a
              href="/settlements"
              class="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:underline dark:text-violet-400"
            >
              Semua <ExternalLink class="size-3.5" />
            </a>
          </div>

          <div class="divide-y divide-slate-100 dark:divide-slate-800">
            {#if !data || data.pendingSettlements.length === 0}
              <div class="flex flex-col items-center justify-center py-14 text-center">
                <div
                  class="mb-2.5 flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                >
                  <ShieldCheck class="size-5" />
                </div>
                <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Semua settlement selesai!
                </p>
                <p class="mt-1 text-xs text-slate-400">
                  Tidak ada SPJ yang menunggu verifikasi atau penutupan Form Dinas.
                </p>
              </div>
            {:else}
              {#each data.pendingSettlements as p (p.id)}
                <div class="flex items-center justify-between gap-3 px-6 py-3.5">
                  <div class="min-w-0">
                    <div class="flex items-center gap-2">
                      <span class="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {p.spjCode}
                      </span>
                      <span
                        class="rounded-full border px-2 py-0.5 text-[10px] font-semibold {STATUS_META[p.status].badge}"
                      >
                        {STATUS_META[p.status].short}
                      </span>
                    </div>
                    <p class="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                      {p.plateNumber} • {p.driverName} → {p.destination}
                    </p>
                    <p class="text-[11px] text-slate-400">
                      Tiba: {formatDateId(p.arrivalDate)} • Selisih:
                      <strong
                        class={p.balanceDifferenceRp >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'}
                      >
                        {formatRupiah(p.balanceDifferenceRp)}
                      </strong>
                    </p>
                  </div>
                  <a
                    href="/settlements?spjId={p.id}"
                    class="shrink-0 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
                  >
                    Proses
                  </a>
                </div>
              {/each}
            {/if}
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>
