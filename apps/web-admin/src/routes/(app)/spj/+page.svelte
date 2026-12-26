<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, fly, scale } from 'svelte/transition';
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { compressReceiptImage } from '#lib/utils/image-compression';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import ReceiptZoomModal from '#lib/components/ui/ReceiptZoomModal.svelte';
  import RupiahInput from '#lib/components/ui/RupiahInput.svelte';
  import TimePicker24 from '#lib/components/ui/TimePicker24.svelte';
  import SpjRoutePickerMap, {
    type RouteEstimateResult
  } from '#lib/components/ui/SpjRoutePickerMap.svelte';
  import SpjPointPickerMap from '#lib/components/ui/SpjPointPickerMap.svelte';
  import {
    FileText,
    Truck,
    Users,
    Fuel,
    Gauge,
    Wallet,
    Receipt,
    Wrench,
    MapPin,
    Navigation,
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
    Play,
    Flag,
    Printer,
    ZoomIn,
    UploadCloud,
    Calendar,
    Clock,
    Sparkles,
    Calculator,
    ExternalLink,
    Lock,
    Check,
    Route,
    Eye,
    Camera,
    ShieldCheck,
    ClipboardCheck,
    CornerDownLeft,
    Home
  } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
  const SERVER_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');

  type TabKey = 'list' | 'detail';
  type DetailSubTab = 'overview' | 'fuel' | 'allowance' | 'expenses' | 'gps' | 'print';
  type SpjStatus =
    | 'DRAFT'
    | 'ON_TRIP'
    | 'ARRIVED'
    | 'RETURNING_TO_HO'
    | 'RETURNED_TO_HO'
    | 'VERIFIED_ACCOUNTING'
    | 'CLOSED';

  const STATUS_ORDER: SpjStatus[] = [
    'DRAFT',
    'ON_TRIP',
    'ARRIVED',
    'RETURNING_TO_HO',
    'RETURNED_TO_HO',
    'VERIFIED_ACCOUNTING',
    'CLOSED'
  ];

  const STATUS_META: Record<
    SpjStatus,
    { label: string; short: string; badge: string; dot: string }
  > = {
    DRAFT: {
      label: 'Draft Penerbitan',
      short: 'DRAFT',
      badge:
        'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
      dot: 'bg-slate-400'
    },
    ON_TRIP: {
      label: 'Menuju Tujuan',
      short: 'ON_TRIP',
      badge:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
      dot: 'bg-amber-500 animate-pulse'
    },
    ARRIVED: {
      label: 'Tiba di Tujuan',
      short: 'ARRIVED',
      badge:
        'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300',
      dot: 'bg-sky-500'
    },
    RETURNING_TO_HO: {
      label: 'Kembali ke Head Office',
      short: 'BALIK_HO',
      badge:
        'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300',
      dot: 'bg-indigo-500 animate-pulse'
    },
    RETURNED_TO_HO: {
      label: 'Tiba di Head Office',
      short: 'TIBA_HO',
      badge:
        'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300',
      dot: 'bg-teal-500'
    },
    VERIFIED_ACCOUNTING: {
      label: 'Verifikasi Accounting',
      short: 'VERIFIED',
      badge:
        'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300',
      dot: 'bg-violet-500'
    },
    CLOSED: {
      label: 'Selesai & Terkunci',
      short: 'CLOSED',
      badge:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
      dot: 'bg-emerald-500'
    }
  };

  interface VehicleOption {
    id: number;
    vehicleCode: string;
    plateNumber: string;
    vehicleType: string;
    currentKm: number;
    currentFuelStock: number;
    currentFuelAvgPrice: number;
    activeTrip: { id: number; spjCode: string; destination: string } | null;
  }

  interface DriverOption {
    id: number;
    nik: string;
    name: string;
    position: 'DRIVER' | 'ASISTEN_DRIVER';
    phone: string | null;
    activeTrip: { id: number; spjCode: string } | null;
  }

  interface SpjSummary {
    id: number;
    spjNumber: number;
    spjCode: string;
    spjDate: string;
    customerName: string;
    destination: string;
    status: SpjStatus;
    kmInitial: number;
    kmDepart: number;
    departAiDetectedKm: number | null;
    departAiConfidence: number | null;
    departIsManualOverride: boolean;
    departOdometerPhotoUrl: string | null;
    fuelStockInitial: number;
    fuelPriceInitial: number;
    homeFuelLiters: number;
    goFuelLiters: number;
    fuelStockDepart: number;
    fuelAvgPrice: number;
    fuelTotalRpDepart: number;
    departDate: string;
    departTime: string | null;
    estDistanceKm: number;
    originLat?: number | null;
    originLng?: number | null;
    destLat?: number | null;
    destLng?: number | null;
    estDays: number;
    cashAdvanceRp: number;
    arrivalDate: string | null;
    arrivalTime: string | null;
    actualDays: number;
    kmArrival: number | null;
    outboundDistanceKm: number;
    arrivalAiDetectedKm: number | null;
    arrivalAiConfidence: number | null;
    arrivalIsManualOverride: boolean;
    arrivalOdometerPhotoUrl: string | null;
    returnDepartDate: string | null;
    returnDepartTime: string | null;
    kmReturnDepart: number | null;
    returnArrivalDate: string | null;
    returnArrivalTime: string | null;
    kmReturnArrival: number | null;
    returnDistanceKm: number;
    returnArrivalAiDetectedKm: number | null;
    returnArrivalAiConfidence: number | null;
    returnArrivalIsManualOverride: boolean;
    returnArrivalOdometerPhotoUrl: string | null;
    actualDistanceKm: number;
    fuelStockRemaining: number | null;
    fuelUsedLiter: number;
    kmPerLiter: number;
    totalFuelRp: number;
    totalAllowanceRp: number;
    totalOtherExpenseRp: number;
    totalServiceRp: number;
    totalExpensesRp: number;
    balanceDifferenceRp: number;
    settlementDate: string | null;
    notes: string | null;
    vehicle: {
      id: number;
      vehicleCode: string;
      plateNumber: string;
      vehicleType: string;
      currentKm: number;
      currentFuelStock: number;
      currentFuelAvgPrice: number;
    } | null;
    driver: {
      id: number;
      nik: string;
      name: string;
      position: string;
      phone: string | null;
      baseSalary?: number;
    };
    assistantDriver: {
      id: number;
      nik: string;
      name: string;
      position: string;
      phone: string | null;
      baseSalary?: number;
    } | null;
    creator: { id: number; name: string; username: string } | null;
    verifier: { id: number; name: string; username: string } | null;
    approver: { id: number; name: string; username: string } | null;
    counts: {
      fuelLogs: number;
      allowanceLogs: number;
      tripExpenses: number;
      vehicleServices: number;
      gpsTracks: number;
    };
  }

  interface SpjDetail extends SpjSummary {
    fuelLogs: Array<{
      id: number;
      refillDate: string;
      fuelType: string;
      liters: number;
      pricePerLiter: number;
      totalRp: number;
      category: 'HOME' | 'GO';
      receiptPhotoUrl: string | null;
      driver: { id: number; nik: string; name: string };
    }>;
    allowanceLogs: Array<{
      id: number;
      driverId: number;
      driverName: string;
      driverNik: string;
      roleType: 'DRIVER' | 'ASISTEN_DRIVER';
      daysData: number;
      daysActual: number;
      mealAllowancePerDay: number;
      totalMealRp: number;
      pocketMoneyPerDay: number;
      totalPocketMoneyRp: number;
      totalAllowanceRp: number;
    }>;
    tripExpenses: Array<{
      id: number;
      expenseDate: string;
      expenseGroup: string;
      description: string;
      receiptNumber: string | null;
      amountRp: number;
      receiptPhotoUrl: string | null;
    }>;
    vehicleServices: Array<{
      id: number;
      serviceDate: string;
      odometerKm: number | null;
      description: string;
      workshopName: string | null;
      invoiceNumber: string | null;
      amountRp: number;
      invoicePhotoUrl: string | null;
    }>;
    gpsTracks: Array<{
      id: string;
      latitude: number;
      longitude: number;
      speedKmh: number;
      accuracyMeters: number | null;
      eventType: string;
      recordedAt: string;
    }>;
  }

  // Active Tabs
  let activeTab = $state<TabKey>('list');
  let detailSubTab = $state<DetailSubTab>('overview');

  // Data States
  let spjList = $state<SpjSummary[]>([]);
  let activeDetail = $state<SpjDetail | null>(null);
  let vehicles = $state<VehicleOption[]>([]);
  let drivers = $state<DriverOption[]>([]);
  let fuelTypes = $state<string[]>(['DEXLITE', 'SOLAR', 'PERTAMINA DEX', 'PERTALITE', 'PERTAMAX']);
  let nextSpjCode = $state('SPJ/SJT - 1');
  let managerName = $state('');
  let loading = $state(true);
  let loadingDetail = $state(false);
  let loadingDetailId = $state<number | null>(null);
  let error = $state('');

  // Floating Toast
  let toast = $state<{ type: 'success' | 'error'; message: string } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function showToast(message: string, type: 'success' | 'error' = 'success') {
    toast = { type, message };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast = null;
    }, 3600);
  }

  // Filters & Search (Tab 1)
  let statusFilter = $state<'ALL' | SpjStatus>('ALL');
  let vehicleFilter = $state<string>('ALL');
  let query = $state('');

  // KPI Metrics (Svelte 5 $derived)
  const totalSpjCount = $derived(spjList.length);
  const onTripCount = $derived(
    spjList.filter((s) => s.status === 'ON_TRIP' || s.status === 'RETURNING_TO_HO').length
  );
  const pendingSettlementCount = $derived(
    spjList.filter(
      (s) =>
        s.status === 'RETURNED_TO_HO' ||
        s.status === 'ARRIVED' ||
        s.status === 'VERIFIED_ACCOUNTING'
    ).length
  );
  const totalCashAdvanceRp = $derived(
    spjList.reduce((sum, s) => sum + (Number(s.cashAdvanceRp) || 0), 0)
  );

  const filteredSpjList = $derived(
    spjList.filter((s) => {
      const matchStatus = statusFilter === 'ALL' || s.status === statusFilter;
      const matchVehicle =
        vehicleFilter === 'ALL' || String(s.vehicle?.id ?? '') === vehicleFilter;
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        s.spjCode.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.destination.toLowerCase().includes(q) ||
        (s.vehicle?.plateNumber.toLowerCase().includes(q) ?? false) ||
        s.driver.name.toLowerCase().includes(q) ||
        (s.assistantDriver?.name.toLowerCase().includes(q) ?? false);
      return matchStatus && matchVehicle && matchQuery;
    })
  );

  const primaryDrivers = $derived(drivers.filter((d) => d.position === 'DRIVER'));
  const assistantDrivers = $derived(drivers.filter((d) => d.position === 'ASISTEN_DRIVER'));

  // Receipt / Odometer Zoom Modal
  let zoomOpen = $state(false);
  let zoomUrl = $state('');
  let zoomTitle = $state('');
  let zoomSubtitle = $state('');

  function openPhotoZoom(url: string, title: string, subtitle = '') {
    zoomUrl = url;
    zoomTitle = title;
    zoomSubtitle = subtitle;
    zoomOpen = true;
  }

  function resolveMediaUrl(url: string | null) {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
      return url;
    }
    return `${SERVER_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  // ==========================================================
  // MODAL 1: TERBITKAN / EDIT SPJ (WITH LIVE WEIGHTED AVG FUEL)
  // ==========================================================
  let spjModalOpen = $state(false);
  let editingSpjId = $state<number | null>(null);
  let loadingDefaults = $state(false);
  let savingSpj = $state(false);
  let spjFormError = $state('');

  const todayIso = () => new Date().toISOString().slice(0, 10);
  const nowTimeIso = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };

  let formSpjDate = $state(todayIso());
  let formCustomerName = $state('');
  let formDestination = $state('');
  let formVehicleId = $state<number | ''>('');
  let formDriverId = $state<number | ''>('');
  let formAssistantDriverId = $state<number | ''>('');
  let formKmInitial = $state(0);
  let formKmDepart = $state(0);
  let formFuelStockInitial = $state(0);
  let formFuelPriceInitial = $state(0);
  let formDepartDate = $state(todayIso());
  let formDepartTime = $state(nowTimeIso());
  let formEstDistanceKm = $state(0);
  let formOriginLat = $state<number | null>(null);
  let formOriginLng = $state<number | null>(null);
  let formDestLat = $state<number | null>(null);
  let formDestLng = $state<number | null>(null);
  let formRouteOneWayKm = $state(0);
  let formEstDays = $state(1);
  let formCashAdvanceRp = $state(0);
  let formHomeFuelLiters = $state<number | ''>('');
  let formHomeFuelPrice = $state(0);
  let formHomeFuelType = $state('DEXLITE');
  let fuelPrices = $state<Record<string, number>>({});
  let loadingFuelPrices = $state(false);
  let formNotes = $state('');

  async function loadLatestFuelPrices(forceRefresh = false) {
    loadingFuelPrices = true;
    try {
      const res = await fetch(
        `${API_BASE}/fuel/prices${forceRefresh ? '?refresh=true' : ''}`,
        { headers: { Authorization: `Bearer ${auth.token}` } }
      );
      if (res.ok) {
        const data = (await res.json()) as { prices?: Record<string, number> };
        if (data?.prices) {
          fuelPrices = data.prices;
          if (spjModalOpen && editingSpjId === null && formHomeFuelPrice <= 0) {
            const latest = data.prices[formHomeFuelType];
            if (latest && latest > 0) formHomeFuelPrice = latest;
          }
        }
      }
    } catch {
      // Abaikan jika gagal mengambil harga BBM otomatis
    } finally {
      loadingFuelPrices = false;
    }
  }

  function applyHomeFuelPrice(type: string) {
    const latest = fuelPrices[type];
    formHomeFuelPrice = latest && latest > 0 ? latest : 0;
  }

  // PRD 2.3: Live Svelte 5 $derived preview for weighted average fuel cost
  const liveFuelPreview = $derived.by(() => {
    const initStock = Math.max(0, Number(formFuelStockInitial) || 0);
    const initPrice = Math.max(0, Number(formFuelPriceInitial) || 0);
    const homeLiters = editingSpjId === null ? Math.max(0, Number(formHomeFuelLiters) || 0) : 0;
    const homePrice = editingSpjId === null ? Math.max(0, Number(formHomeFuelPrice) || 0) : 0;

    const totalLiters = initStock + homeLiters;
    const totalValue = initStock * initPrice + homeLiters * homePrice;
    const avgPrice = totalLiters > 0 ? totalValue / totalLiters : 0;
    const homeRefillRp = homeLiters * homePrice;

    return {
      fuelStockDepart: totalLiters,
      fuelAvgPrice: Math.round(avgPrice),
      fuelTotalRpDepart: Math.round(totalLiters * avgPrice),
      homeRefillRp: Math.round(homeRefillRp)
    };
  });

  // ==========================================================
  // MODAL 2: BERANGKATKAN SPJ (DRAFT -> ON_TRIP)
  // ==========================================================
  let departModalSpj = $state<SpjSummary | null>(null);
  let departKm = $state(0);
  let departDate = $state(todayIso());
  let departTime = $state(nowTimeIso());
  let departNotes = $state('');
  let departLat = $state<number | null>(null);
  let departLng = $state<number | null>(null);
  let departAccuracy = $state<number | null>(null);
  let locatingDepart = $state(false);
  let departPhotoFile = $state<File | null>(null);
  let departPhotoPreview = $state('');
  let compressingDepart = $state(false);
  let submittingDepart = $state(false);
  let departError = $state('');

  // ==========================================================
  // MODAL 3: CATAT KEDATANGAN (ON_TRIP -> ARRIVED)
  // ==========================================================
  let arriveModalSpj = $state<SpjSummary | null>(null);
  let arriveDate = $state(todayIso());
  let arriveTime = $state(nowTimeIso());
  let arriveKm = $state(0);
  let arriveFuelRemaining = $state(0);
  let arriveActualDays = $state(1);
  let arriveAutoAllowances = $state(true);
  let arriveNotes = $state('');
  let arriveLat = $state<number | null>(null);
  let arriveLng = $state<number | null>(null);
  let arriveAccuracy = $state<number | null>(null);
  let locatingArrive = $state(false);
  let arrivePhotoFile = $state<File | null>(null);
  let arrivePhotoPreview = $state('');
  let compressingArrive = $state(false);
  let submittingArrive = $state(false);
  let arriveError = $state('');

  // Live Svelte 5 $derived Arrival Metrics Preview (PRD 01 Section 2.2)
  const liveArrivalPreview = $derived.by(() => {
    if (!arriveModalSpj) {
      return { actualDistanceKm: 0, goLiters: 0, fuelUsedLiter: 0, kmPerLiter: 0, isValidKm: true };
    }
    const kmDep = Number(arriveModalSpj.kmDepart) || 0;
    const kmArr = Number(arriveKm) || 0;
    const actualDistanceKm = Math.max(0, kmArr - kmDep);
    const fuelStart = Number(arriveModalSpj.fuelStockDepart) || 0;
    const goLiters = Number(arriveModalSpj.goFuelLiters) || 0;
    const fuelRem = Math.max(0, Number(arriveFuelRemaining) || 0);
    const fuelUsedLiter = Math.max(0, fuelStart + goLiters - fuelRem);
    const kmPerLiter = fuelUsedLiter > 0 ? actualDistanceKm / fuelUsedLiter : 0;
    return {
      actualDistanceKm,
      goLiters,
      fuelUsedLiter,
      kmPerLiter,
      isValidKm: kmArr >= kmDep
    };
  });

  // ==========================================================
  // MODAL 3B: MULAI KEMBALI KE HEAD OFFICE (ARRIVED -> RETURNING_TO_HO)
  // ==========================================================
  let returnDepartModalSpj = $state<SpjSummary | null>(null);
  let rdDate = $state(todayIso());
  let rdTime = $state(nowTimeIso());
  let rdKm = $state(0);
  let rdNotes = $state('');
  let rdLat = $state<number | null>(null);
  let rdLng = $state<number | null>(null);
  let rdAccuracy = $state<number | null>(null);
  let locatingRd = $state(false);
  let submittingRd = $state(false);
  let rdError = $state('');

  // ==========================================================
  // MODAL 3C: TIBA DI HEAD OFFICE (RETURNING_TO_HO -> RETURNED_TO_HO)
  // ==========================================================
  let returnArriveModalSpj = $state<SpjSummary | null>(null);
  let raDate = $state(todayIso());
  let raTime = $state(nowTimeIso());
  let raKm = $state(0);
  let raFuelRemaining = $state(0);
  let raActualDays = $state(1);
  let raAutoAllowances = $state(true);
  let raNotes = $state('');
  let raLat = $state<number | null>(null);
  let raLng = $state<number | null>(null);
  let raAccuracy = $state<number | null>(null);
  let locatingRa = $state(false);
  let raPhotoFile = $state<File | null>(null);
  let raPhotoPreview = $state('');
  let compressingRa = $state(false);
  let submittingRa = $state(false);
  let raError = $state('');

  // Live Svelte 5 $derived Round-Trip Preview (HO -> Tujuan -> HO)
  const liveReturnArrivalPreview = $derived.by(() => {
    if (!returnArriveModalSpj) {
      return {
        outboundKm: 0,
        returnKm: 0,
        totalRoundTripKm: 0,
        fuelUsedLiter: 0,
        kmPerLiter: 0,
        isValidKm: true
      };
    }
    const baseReturnKm =
      returnArriveModalSpj.kmReturnDepart ??
      returnArriveModalSpj.kmArrival ??
      returnArriveModalSpj.kmDepart;
    const kmBack = Number(raKm) || 0;
    const outboundKm =
      returnArriveModalSpj.kmArrival !== null
        ? Math.max(0, returnArriveModalSpj.kmArrival - returnArriveModalSpj.kmDepart)
        : Number(returnArriveModalSpj.outboundDistanceKm || 0);
    const returnKm = Math.max(0, kmBack - baseReturnKm);
    const totalRoundTripKm = Math.max(0, kmBack - returnArriveModalSpj.kmDepart);
    const fuelStart = Number(returnArriveModalSpj.fuelStockDepart) || 0;
    const goLiters = Number(returnArriveModalSpj.goFuelLiters) || 0;
    const fuelRem = Math.max(0, Number(raFuelRemaining) || 0);
    const fuelUsedLiter = Math.max(0, fuelStart + goLiters - fuelRem);
    const kmPerLiter = fuelUsedLiter > 0 ? totalRoundTripKm / fuelUsedLiter : 0;
    return {
      outboundKm,
      returnKm,
      totalRoundTripKm,
      fuelUsedLiter,
      kmPerLiter,
      isValidKm: kmBack >= baseReturnKm
    };
  });

  // ==========================================================
  // QUICK OPERATIONAL MODALS & STAGE 4/5 SETTLEMENT ACTIONS
  // ==========================================================
  // Quick Fuel Refill (HOME / GO)
  let quickFuelOpen = $state(false);
  let qfDate = $state(todayIso());
  let qfCategory = $state<'HOME' | 'GO'>('GO');
  let qfType = $state('DEXLITE');
  let qfLiters = $state(0);
  let qfPrice = $state(0);
  let qfPhotoFile = $state<File | null>(null);
  let qfPhotoPreview = $state('');
  let compressingQf = $state(false);
  let savingQf = $state(false);
  let qfError = $state('');
  const qfTotalRp = $derived(Math.round((Number(qfLiters) || 0) * (Number(qfPrice) || 0)));

  // Quick Road Expense (Form Dinas 5 buckets)
  type ExpenseGroup = 'TRANSPORTASI' | 'HOTEL' | 'MAKAN' | 'LAIN_LAIN' | 'UANG_SAKU';
  let quickExpOpen = $state(false);
  let qeDate = $state(todayIso());
  let qeGroup = $state<ExpenseGroup>('LAIN_LAIN');
  let qeDescription = $state('');
  let qeReceiptNumber = $state('');
  let qeAmount = $state(0);
  let savingQe = $state(false);
  let qeError = $state('');

  // Stage 4/5 Verification & Closing
  let generatingAllowances = $state(false);
  let verifyingSpj = $state(false);
  let approveModalSpj = $state<SpjDetail | null>(null);
  let approveNotes = $state('');
  let approvingSpj = $state(false);

  // ==========================================================
  // MODAL 4: KONFIRMASI HAPUS SPJ
  // ==========================================================
  let deleteConfirm = $state<SpjSummary | null>(null);
  let deleting = $state(false);

  // Formatters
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

  function handleCashAdvanceInput(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');
    const numeric = digits ? parseInt(digits, 10) : 0;
    formCashAdvanceRp = numeric;
    input.value = numeric > 0 ? new Intl.NumberFormat('id-ID').format(numeric) : '';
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

  function formatDateTimeId(iso: string | null) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (zoomOpen) return;
    if (approveModalSpj && !approvingSpj) approveModalSpj = null;
    else if (returnArriveModalSpj && !submittingRa) returnArriveModalSpj = null;
    else if (returnDepartModalSpj && !submittingRd) returnDepartModalSpj = null;
    else if (quickFuelOpen && !savingQf) quickFuelOpen = false;
    else if (quickExpOpen && !savingQe) quickExpOpen = false;
    else if (deleteConfirm && !deleting) deleteConfirm = null;
    else if (departModalSpj && !submittingDepart) departModalSpj = null;
    else if (arriveModalSpj && !submittingArrive) arriveModalSpj = null;
    else if (spjModalOpen && !savingSpj) spjModalOpen = false;
  }

  function captureBrowserGps(target: 'depart' | 'arrive' | 'returnDepart' | 'returnArrive') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('Browser tidak mendukung Geolocation.', 'error');
      return;
    }
    if (target === 'depart') locatingDepart = true;
    else if (target === 'arrive') locatingArrive = true;
    else if (target === 'returnDepart') locatingRd = true;
    else locatingRa = true;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(7));
        const lng = Number(pos.coords.longitude.toFixed(7));
        const acc = Math.round(pos.coords.accuracy);
        if (target === 'depart') {
          departLat = lat;
          departLng = lng;
          departAccuracy = acc;
          locatingDepart = false;
        } else if (target === 'arrive') {
          arriveLat = lat;
          arriveLng = lng;
          arriveAccuracy = acc;
          locatingArrive = false;
        } else if (target === 'returnDepart') {
          rdLat = lat;
          rdLng = lng;
          rdAccuracy = acc;
          locatingRd = false;
        } else {
          raLat = lat;
          raLng = lng;
          raAccuracy = acc;
          locatingRa = false;
        }
        showToast('Koordinat GPS berhasil diambil.');
      },
      () => {
        locatingDepart = false;
        locatingArrive = false;
        locatingRd = false;
        locatingRa = false;
        showToast('Gagal mengambil lokasi GPS. Pastikan izin lokasi diaktifkan.', 'error');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  // API Loaders
  async function loadAll(preserveSelection = true) {
    loading = true;
    error = '';
    try {
      const [listRes, optRes] = await Promise.all([
        fetch(`${API_BASE}/spj`, {
          headers: { Authorization: `Bearer ${auth.token}` }
        }),
        fetch(`${API_BASE}/spj/options`, {
          headers: { Authorization: `Bearer ${auth.token}` }
        })
      ]);

      if (!listRes.ok) {
        const body = await listRes.json().catch(() => ({}));
        throw new Error(body.message ?? `Gagal memuat daftar SPJ (${listRes.status})`);
      }

      spjList = await listRes.json();

      if (optRes.ok) {
        const opt = await optRes.json();
        nextSpjCode = opt.nextSpjCode ?? nextSpjCode;
        managerName = opt.managerName ?? '';
        vehicles = opt.vehicles ?? [];
        drivers = opt.drivers ?? [];
        if (Array.isArray(opt.fuelTypes) && opt.fuelTypes.length > 0) {
          fuelTypes = opt.fuelTypes;
        }
      }

      if (preserveSelection && activeDetail) {
        const stillExists = spjList.some((s) => s.id === activeDetail?.id);
        if (stillExists) {
          await loadDetail(activeDetail.id, false);
        } else {
          activeDetail = null;
        }
      }
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal terhubung ke server API.';
    } finally {
      loading = false;
    }
  }

  async function loadDetail(spjId: number, switchToDetailTab = true) {
    loadingDetail = true;
    loadingDetailId = spjId;
    try {
      const res = await fetch(`${API_BASE}/spj/${spjId}`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Gagal memuat detail SPJ.');
      }
      activeDetail = await res.json();
      if (switchToDetailTab) {
        activeTab = 'detail';
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat detail SPJ.', 'error');
    } finally {
      loadingDetail = false;
      loadingDetailId = null;
    }
  }

  // PRD 2.3: Fetch chained vehicle defaults from /api/v1/vehicles/:id/next-spj-defaults
  async function handleVehicleSelectChange(vehicleIdVal: number | '') {
    if (!vehicleIdVal) {
      formKmInitial = 0;
      formKmDepart = 0;
      formFuelStockInitial = 0;
      formFuelPriceInitial = 0;
      return;
    }
    loadingDefaults = true;
    try {
      const res = await fetch(`${API_BASE}/vehicles/${vehicleIdVal}/next-spj-defaults`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (res.ok) {
        const data = await res.json();
        formKmInitial = Number(data.kmInitial ?? 0);
        formKmDepart = Number(data.kmInitial ?? 0);
        formFuelStockInitial = Number(data.fuelStockInitial ?? 0);
        formFuelPriceInitial = Number(data.fuelPriceInitial ?? 0);
      } else {
        const local = vehicles.find((v) => v.id === Number(vehicleIdVal));
        if (local) {
          formKmInitial = local.currentKm;
          formKmDepart = local.currentKm;
          formFuelStockInitial = local.currentFuelStock;
          formFuelPriceInitial = local.currentFuelAvgPrice;
        }
      }
    } catch {
      const local = vehicles.find((v) => v.id === Number(vehicleIdVal));
      if (local) {
        formKmInitial = local.currentKm;
        formKmDepart = local.currentKm;
        formFuelStockInitial = local.currentFuelStock;
        formFuelPriceInitial = local.currentFuelAvgPrice;
      }
    } finally {
      loadingDefaults = false;
    }
  }

  function openCreateSpjModal() {
    editingSpjId = null;
    formSpjDate = todayIso();
    formCustomerName = '';
    formDestination = '';
    formVehicleId = '';
    formDriverId = '';
    formAssistantDriverId = '';
    formKmInitial = 0;
    formKmDepart = 0;
    formFuelStockInitial = 0;
    formFuelPriceInitial = 0;
    formDepartDate = todayIso();
    formDepartTime = nowTimeIso();
    formEstDistanceKm = 0;
    formRouteOneWayKm = 0;
    formEstDays = 1;
    formCashAdvanceRp = 0;
    formHomeFuelLiters = '';
    formHomeFuelType = fuelTypes[0] ?? 'DEXLITE';
    formHomeFuelPrice = fuelPrices[formHomeFuelType] && fuelPrices[formHomeFuelType] > 0 ? fuelPrices[formHomeFuelType] : 0;
    formNotes = '';
    spjFormError = '';
    spjModalOpen = true;
    void loadLatestFuelPrices(true);
  }

  function openEditSpjModal(spj: SpjSummary) {
    editingSpjId = spj.id;
    formSpjDate = spj.spjDate ?? todayIso();
    formCustomerName = spj.customerName;
    formDestination = spj.destination;
    formVehicleId = spj.vehicle?.id ?? '';
    formDriverId = spj.driver.id;
    formAssistantDriverId = spj.assistantDriver?.id ?? '';
    formKmInitial = spj.kmInitial;
    formKmDepart = spj.kmDepart;
    formFuelStockInitial = spj.fuelStockInitial;
    formFuelPriceInitial = spj.fuelPriceInitial;
    formDepartDate = spj.departDate ?? todayIso();
    formDepartTime = spj.departTime ?? nowTimeIso();
    formEstDistanceKm = spj.estDistanceKm;
    formRouteOneWayKm = 0;
    formEstDays = spj.estDays;
    formCashAdvanceRp = spj.cashAdvanceRp;
    formHomeFuelLiters = 0;
    formHomeFuelPrice = 0;
    formNotes = spj.notes ?? '';
    spjFormError = '';
    spjModalOpen = true;
  }

  async function handleSaveSpj(e: SubmitEvent) {
    e.preventDefault();
    spjFormError = '';

    if (!formCustomerName.trim() || !formDestination.trim()) {
      spjFormError = 'Nama customer dan tujuan pengiriman wajib diisi.';
      return;
    }
    if (!formVehicleId || !formDriverId) {
      spjFormError = 'Kendaraan dan Driver utama wajib dipilih.';
      return;
    }
    if (formAssistantDriverId && Number(formAssistantDriverId) === Number(formDriverId)) {
      spjFormError = 'Driver utama dan Asisten Driver tidak boleh orang yang sama.';
      return;
    }
    if (editingSpjId === null && Number(formHomeFuelLiters) > 0 && Number(formHomeFuelPrice) <= 0) {
      spjFormError = 'Masukkan harga per liter jika mengisi BBM awal (HOME).';
      return;
    }

    savingSpj = true;
    try {
      const isCreate = editingSpjId === null;
      const payload: Record<string, unknown> = {
        spjDate: formSpjDate,
        customerName: formCustomerName.trim(),
        destination: formDestination.trim(),
        driverId: Number(formDriverId),
        assistantDriverId: formAssistantDriverId ? Number(formAssistantDriverId) : null,
        kmDepart: Math.max(0, Math.round(Number(formKmDepart) || 0)),
        departDate: formDepartDate,
        departTime: formDepartTime || nowTimeIso(),
        estDistanceKm: Math.max(0, Math.round(Number(formEstDistanceKm) || 0)),
        originLat: formOriginLat,
        originLng: formOriginLng,
        destLat: formDestLat,
        destLng: formDestLng,
        estDays: Math.max(1, Math.round(Number(formEstDays) || 1)),
        cashAdvanceRp: Math.max(0, Number(formCashAdvanceRp) || 0),
        notes: formNotes.trim() || undefined
      };

      if (isCreate) {
        payload.vehicleId = Number(formVehicleId);
        if (Number(formHomeFuelLiters) > 0) {
          payload.homeFuelLiters = Number(formHomeFuelLiters);
          payload.homeFuelPricePerLiter = Number(formHomeFuelPrice);
          payload.homeFuelType = formHomeFuelType;
        }
      }

      const url = isCreate ? `${API_BASE}/spj` : `${API_BASE}/spj/${editingSpjId}`;
      const res = await fetch(url, {
        method: isCreate ? 'POST' : 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal menyimpan data SPJ.');
      }

      const saved: SpjDetail = await res.json();
      spjModalOpen = false;
      await loadAll(false);
      activeDetail = saved;
      showToast(
        isCreate
          ? `${saved.spjCode} berhasil diterbitkan.`
          : `${saved.spjCode} berhasil diperbarui.`
      );
    } catch (err) {
      spjFormError = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.';
    } finally {
      savingSpj = false;
    }
  }

  // Depart Modal Handlers
  function openDepartModal(spj: SpjSummary) {
    departModalSpj = spj;
    departKm = spj.kmDepart || spj.kmInitial;
    departDate = spj.departDate ?? todayIso();
    departTime = nowTimeIso();
    departNotes = spj.notes ?? '';
    departLat = spj.originLat ?? -0.471083;
    departLng = spj.originLng ?? 117.170424;
    departAccuracy = null;
    departPhotoFile = null;
    departPhotoPreview = '';
    departError = '';
  }

  async function handleDepartPhotoChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const raw = input.files?.[0];
    if (!raw) return;
    compressingDepart = true;
    departError = '';
    try {
      const compressed = await compressReceiptImage(raw);
      departPhotoFile = compressed.file;
      departPhotoPreview = compressed.previewUrl;
    } catch {
      departPhotoFile = raw;
      departPhotoPreview = URL.createObjectURL(raw);
    } finally {
      compressingDepart = false;
    }
  }

  async function handleSubmitDepart(e: SubmitEvent) {
    e.preventDefault();
    if (!departModalSpj) return;
    submittingDepart = true;
    departError = '';
    try {
      const fd = new FormData();
      fd.append('kmDepart', String(Math.max(0, Math.round(Number(departKm) || 0))));
      fd.append('departDate', departDate);
      fd.append('departTime', departTime || nowTimeIso());
      if (departLat !== null && departLng !== null) {
        fd.append('lat', String(departLat));
        fd.append('lng', String(departLng));
        if (departAccuracy !== null) fd.append('accuracyMeters', String(departAccuracy));
      }
      if (departNotes.trim()) fd.append('notes', departNotes.trim());
      if (departPhotoFile) fd.append('odometerPhoto', departPhotoFile);

      const res = await fetch(`${API_BASE}/spj/${departModalSpj.id}/depart`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth.token}` },
        body: fd
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal memberangkatkan SPJ.');
      }

      const updated: SpjDetail = await res.json();
      departModalSpj = null;
      await loadAll(false);
      if (activeDetail?.id === updated.id || activeTab === 'detail') {
        activeDetail = updated;
      }
      showToast(`${updated.spjCode} kini berstatus ON_TRIP.`);
    } catch (err) {
      departError = err instanceof Error ? err.message : 'Gagal memberangkatkan SPJ.';
    } finally {
      submittingDepart = false;
    }
  }

  // Arrive Modal Handlers
  function calcDaysBetween(startIso: string, endIso: string, fallback = 1) {
    const dep = new Date(`${startIso}T00:00:00`);
    const arr = new Date(`${endIso}T00:00:00`);
    const diff = Math.floor((arr.getTime() - dep.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(1, Number.isFinite(diff) ? diff : fallback);
  }

  function openArriveModal(spj: SpjSummary) {
    arriveModalSpj = spj;
    arriveDate = todayIso();
    arriveTime = nowTimeIso();
    arriveKm = spj.kmDepart;
    arriveFuelRemaining = Math.max(
      0,
      Number(spj.fuelStockDepart) + Number(spj.goFuelLiters || 0)
    );
    arriveActualDays = calcDaysBetween(spj.departDate, arriveDate, spj.estDays || 1);
    arriveAutoAllowances = false;
    arriveLat = spj.destLat ?? null;
    arriveLng = spj.destLng ?? null;
    arriveAccuracy = null;
    arriveNotes = spj.notes ?? '';
    arrivePhotoFile = null;
    arrivePhotoPreview = '';
    arriveError = '';
  }

  async function handleArrivePhotoChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const raw = input.files?.[0];
    if (!raw) return;
    compressingArrive = true;
    arriveError = '';
    try {
      const compressed = await compressReceiptImage(raw);
      arrivePhotoFile = compressed.file;
      arrivePhotoPreview = compressed.previewUrl;
    } catch {
      arrivePhotoFile = raw;
      arrivePhotoPreview = URL.createObjectURL(raw);
    } finally {
      compressingArrive = false;
    }
  }

  async function handleSubmitArrive(e: SubmitEvent) {
    e.preventDefault();
    if (!arriveModalSpj) return;
    if (!liveArrivalPreview.isValidKm) {
      arriveError = `KM Tiba (${arriveKm}) tidak boleh lebih kecil dari KM Berangkat (${arriveModalSpj.kmDepart}).`;
      return;
    }
    submittingArrive = true;
    arriveError = '';
    try {
      const fd = new FormData();
      fd.append('arrivalDate', arriveDate);
      fd.append('arrivalTime', arriveTime || nowTimeIso());
      fd.append('kmArrival', String(Math.max(0, Math.round(Number(arriveKm) || 0))));
      fd.append('fuelStockRemaining', String(Math.max(0, Number(arriveFuelRemaining) || 0)));
      fd.append('actualDays', String(Math.max(1, Math.round(Number(arriveActualDays) || 1))));
      fd.append('autoGenerateAllowances', String(arriveAutoAllowances));
      if (arriveLat !== null && arriveLng !== null) {
        fd.append('lat', String(arriveLat));
        fd.append('lng', String(arriveLng));
        if (arriveAccuracy !== null) fd.append('accuracyMeters', String(arriveAccuracy));
      }
      if (arriveNotes.trim()) fd.append('notes', arriveNotes.trim());
      if (arrivePhotoFile) fd.append('odometerPhoto', arrivePhotoFile);

      const res = await fetch(`${API_BASE}/spj/${arriveModalSpj.id}/arrive`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth.token}` },
        body: fd
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal mencatat kedatangan SPJ.');
      }

      const updated: SpjDetail = await res.json();
      arriveModalSpj = null;
      await loadAll(false);
      activeDetail = updated;
      showToast(`${updated.spjCode} tiba di tujuan (ARRIVED). Lanjutkan "Kembali ke HO" saat berangkat pulang.`);
    } catch (err) {
      arriveError = err instanceof Error ? err.message : 'Gagal mencatat kedatangan SPJ.';
    } finally {
      submittingArrive = false;
    }
  }

  // Return Depart (ARRIVED -> RETURNING_TO_HO) Handlers
  function openReturnDepartModal(spj: SpjSummary) {
    returnDepartModalSpj = spj;
    rdDate = todayIso();
    rdTime = nowTimeIso();
    rdKm = spj.kmArrival ?? spj.kmDepart;
    rdNotes = spj.notes ?? '';
    rdLat = spj.destLat ?? null;
    rdLng = spj.destLng ?? null;
    rdAccuracy = null;
    rdError = '';
  }

  async function handleSubmitReturnDepart(e: SubmitEvent) {
    e.preventDefault();
    if (!returnDepartModalSpj) return;
    submittingRd = true;
    rdError = '';
    try {
      const payload: Record<string, unknown> = {
        returnDepartDate: rdDate,
        returnDepartTime: rdTime || nowTimeIso(),
        kmReturnDepart: Math.max(0, Math.round(Number(rdKm) || 0)),
        notes: rdNotes.trim() || undefined
      };
      if (rdLat !== null && rdLng !== null) {
        payload.lat = rdLat;
        payload.lng = rdLng;
        if (rdAccuracy !== null) payload.accuracyMeters = rdAccuracy;
      }

      const res = await fetch(`${API_BASE}/spj/${returnDepartModalSpj.id}/return-depart`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal mencatat keberangkatan kembali ke Head Office.');
      }

      const updated: SpjDetail = await res.json();
      returnDepartModalSpj = null;
      await loadAll(false);
      activeDetail = updated;
      showToast(`${updated.spjCode} sedang dalam perjalanan kembali ke Head Office (RETURNING_TO_HO).`);
    } catch (err) {
      rdError = err instanceof Error ? err.message : 'Gagal memulai perjalanan kembali ke HO.';
    } finally {
      submittingRd = false;
    }
  }

  // Return Arrive (RETURNING_TO_HO -> RETURNED_TO_HO) Handlers
  function openReturnArriveModal(spj: SpjSummary) {
    returnArriveModalSpj = spj;
    raDate = todayIso();
    raTime = nowTimeIso();
    raKm = spj.kmReturnDepart ?? spj.kmArrival ?? spj.kmDepart;
    raFuelRemaining = Math.max(
      0,
      Number(spj.fuelStockRemaining ?? Number(spj.fuelStockDepart) + Number(spj.goFuelLiters || 0))
    );
    raActualDays = calcDaysBetween(spj.departDate, raDate, spj.estDays || 1);
    raAutoAllowances = true;
    raNotes = spj.notes ?? '';
    raLat = spj.originLat ?? -0.471083;
    raLng = spj.originLng ?? 117.170424;
    raAccuracy = null;
    raPhotoFile = null;
    raPhotoPreview = '';
    raError = '';
  }

  async function handleRaPhotoChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const raw = input.files?.[0];
    if (!raw) return;
    compressingRa = true;
    raError = '';
    try {
      const compressed = await compressReceiptImage(raw);
      raPhotoFile = compressed.file;
      raPhotoPreview = compressed.previewUrl;
    } catch {
      raPhotoFile = raw;
      raPhotoPreview = URL.createObjectURL(raw);
    } finally {
      compressingRa = false;
    }
  }

  async function handleSubmitReturnArrive(e: SubmitEvent) {
    e.preventDefault();
    if (!returnArriveModalSpj) return;
    if (!liveReturnArrivalPreview.isValidKm) {
      raError = 'KM Tiba Head Office tidak boleh lebih kecil dari KM Berangkat Kembali.';
      return;
    }
    submittingRa = true;
    raError = '';
    try {
      const fd = new FormData();
      fd.append('returnArrivalDate', raDate);
      fd.append('returnArrivalTime', raTime || nowTimeIso());
      fd.append('kmReturnArrival', String(Math.max(0, Math.round(Number(raKm) || 0))));
      fd.append('fuelStockRemaining', String(Math.max(0, Number(raFuelRemaining) || 0)));
      fd.append('actualDays', String(Math.max(1, Math.round(Number(raActualDays) || 1))));
      fd.append('autoGenerateAllowances', String(raAutoAllowances));
      if (raLat !== null && raLng !== null) {
        fd.append('lat', String(raLat));
        fd.append('lng', String(raLng));
        if (raAccuracy !== null) fd.append('accuracyMeters', String(raAccuracy));
      }
      if (raNotes.trim()) fd.append('notes', raNotes.trim());
      if (raPhotoFile) fd.append('odometerPhoto', raPhotoFile);

      const res = await fetch(`${API_BASE}/spj/${returnArriveModalSpj.id}/return-arrive`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth.token}` },
        body: fd
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal mencatat kedatangan di Head Office.');
      }

      const updated: SpjDetail = await res.json();
      returnArriveModalSpj = null;
      await loadAll(false);
      activeDetail = updated;
      showToast(`${updated.spjCode} telah tiba kembali di Head Office (RETURNED_TO_HO) & siap Form Dinas.`);
    } catch (err) {
      raError = err instanceof Error ? err.message : 'Gagal mencatat tiba di Head Office.';
    } finally {
      submittingRa = false;
    }
  }

  // Delete Draft SPJ
  async function executeDelete() {
    if (!deleteConfirm) return;
    deleting = true;
    try {
      const res = await fetch(`${API_BASE}/spj/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Gagal menghapus SPJ.');
      }
      const deletedCode = deleteConfirm.spjCode;
      if (activeDetail?.id === deleteConfirm.id) {
        activeDetail = null;
        activeTab = 'list';
      }
      deleteConfirm = null;
      await loadAll(false);
      showToast(`${deletedCode} berhasil dihapus.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus SPJ.', 'error');
      deleteConfirm = null;
    } finally {
      deleting = false;
    }
  }

  function handlePrintA4() {
    detailSubTab = 'print';
    setTimeout(() => {
      window.print();
    }, 120);
  }

  // ==========================================================
  // IN-PAGE PRD WORKFLOW HANDLERS (FUEL, ALLOWANCE, EXPENSE, VERIFY, CLOSE)
  // ==========================================================
  function openQuickFuelModal() {
    if (!activeDetail) return;
    qfDate = todayIso();
    qfCategory = activeDetail.status === 'DRAFT' ? 'HOME' : 'GO';
    qfType = fuelTypes[0] ?? 'DEXLITE';
    qfLiters = 0;
    qfPrice = activeDetail.fuelAvgPrice > 0 ? Math.round(activeDetail.fuelAvgPrice) : 14000;
    qfPhotoFile = null;
    qfPhotoPreview = '';
    qfError = '';
    quickFuelOpen = true;
  }

  async function handleQfPhotoChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const raw = input.files?.[0];
    if (!raw) return;
    compressingQf = true;
    try {
      const compressed = await compressReceiptImage(raw);
      qfPhotoFile = compressed.file;
      qfPhotoPreview = compressed.previewUrl;
    } catch {
      qfPhotoFile = raw;
      qfPhotoPreview = URL.createObjectURL(raw);
    } finally {
      compressingQf = false;
    }
  }

  async function handleSaveQuickFuel(e: SubmitEvent) {
    e.preventDefault();
    if (!activeDetail) return;
    if (Number(qfLiters) <= 0 || Number(qfPrice) <= 0) {
      qfError = 'Jumlah liter dan harga per liter harus lebih dari 0.';
      return;
    }
    savingQf = true;
    qfError = '';
    try {
      const fd = new FormData();
      fd.append('spjId', String(activeDetail.id));
      fd.append('refillDate', qfDate);
      fd.append('fuelType', qfType);
      fd.append('liters', String(Number(qfLiters)));
      fd.append('pricePerLiter', String(Number(qfPrice)));
      fd.append('category', qfCategory);
      if (qfPhotoFile) fd.append('receiptPhoto', qfPhotoFile);

      const res = await fetch(`${API_BASE}/fuel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth.token}` },
        body: fd
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal mencatat pengisian BBM.');
      }
      quickFuelOpen = false;
      await loadAll(true);
      showToast(`BBM ${qfCategory} (${qfLiters} L) berhasil dicatat & harga rata-rata disinkronkan.`);
    } catch (err) {
      qfError = err instanceof Error ? err.message : 'Gagal mencatat BBM.';
    } finally {
      savingQf = false;
    }
  }

  async function handleGenerateAllowances(spj: SpjDetail) {
    generatingAllowances = true;
    try {
      const days = spj.actualDays > 0 ? spj.actualDays : spj.estDays || 1;
      const res = await fetch(`${API_BASE}/settlements/${spj.id}/generate-allowances`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify({
          daysActual: days,
          mealAllowancePerDay: 75000,
          pocketMoneyPerDay: 50000
        })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal menghitung uang dinas crew.');
      }
      await loadAll(true);
      showToast(`Uang Dinas crew untuk ${days} hari berhasil disinkronkan.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghitung uang dinas.', 'error');
    } finally {
      generatingAllowances = false;
    }
  }

  function openQuickExpenseModal() {
    if (!activeDetail) return;
    qeDate = todayIso();
    qeGroup = 'LAIN_LAIN';
    qeDescription = '';
    qeReceiptNumber = '';
    qeAmount = 0;
    qeError = '';
    quickExpOpen = true;
  }

  async function handleSaveQuickExpense(e: SubmitEvent) {
    e.preventDefault();
    if (!activeDetail) return;
    if (!qeDescription.trim() || Number(qeAmount) <= 0) {
      qeError = 'Keterangan biaya dan nominal harus diisi.';
      return;
    }
    savingQe = true;
    qeError = '';
    try {
      const res = await fetch(`${API_BASE}/settlements/${activeDetail.id}/expenses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify({
          expenseDate: qeDate,
          expenseGroup: qeGroup,
          description: qeDescription.trim(),
          receiptNumber: qeReceiptNumber.trim() || undefined,
          amountRp: Math.round(Number(qeAmount))
        })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal mencatat biaya perjalanan.');
      }
      quickExpOpen = false;
      await loadAll(true);
      showToast('Biaya perjalanan berhasil dicatat ke Form Dinas SPJ.');
    } catch (err) {
      qeError = err instanceof Error ? err.message : 'Gagal mencatat biaya.';
    } finally {
      savingQe = false;
    }
  }

  async function handleVerifyAccounting(spj: SpjDetail) {
    verifyingSpj = true;
    try {
      const res = await fetch(`${API_BASE}/settlements/${spj.id}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify({})
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal memverifikasi SPJ.');
      }
      await loadAll(true);
      showToast(`${spj.spjCode} telah diverifikasi Accounting (VERIFIED_ACCOUNTING).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal verifikasi.', 'error');
    } finally {
      verifyingSpj = false;
    }
  }

  async function handleApproveAndCloseSpj(e: SubmitEvent) {
    e.preventDefault();
    if (!approveModalSpj) return;
    approvingSpj = true;
    try {
      const res = await fetch(`${API_BASE}/settlements/${approveModalSpj.id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify({
          notes: approveNotes.trim() || undefined
        })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal menutup SPJ.');
      }
      const code = approveModalSpj.spjCode;
      approveModalSpj = null;
      approveNotes = '';
      await loadAll(true);
      showToast(`${code} resmi CLOSED! Odometer & stok BBM kendaraan diperbarui otomatis.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menutup SPJ.', 'error');
    } finally {
      approvingSpj = false;
    }
  }

  onMount(async () => {
    await loadAll(false);
    const spjIdParam = page.url.searchParams.get('spjId');
    if (spjIdParam) {
      const parsed = Number(spjIdParam);
      if (Number.isInteger(parsed) && parsed > 0) {
        await loadDetail(parsed, true);
      }
    }
  });
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<svelte:head><title>Daftar &amp; Operasional SPJ — isystem trans</title></svelte:head>

<!-- Floating Toast Notification -->
{#if toast}
  <div
    transition:fly={{ y: -16, duration: 220 }}
    class="no-print fixed top-20 right-6 z-50 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-xl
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
  <!-- Modern Hero Header + Segmented Pill Tabs (Seragam dengan Master Kendaraan, Driver, BBM & Form Dinas) -->
  <div
    class="no-print relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
  >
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
          <FileText class="size-6" />
        </div>
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Daftar &amp; Operasional SPJ
            </h2>
            <span
              class="hidden rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 sm:inline-flex dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
            >
              Surat Perintah Jalan
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Penerbitan SPJ berantai, kalkulasi harga rata-rata BBM tertimbang, audit Odometer OCR, dan lembar cetak A4.
          </p>
        </div>
      </div>

      <!-- Primary Actions -->
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onclick={() => loadAll(true)}
          disabled={loading}
          title="Muat ulang daftar SPJ"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>

        {#if activeTab === 'detail' && activeDetail}
          <button
            type="button"
            onclick={handlePrintA4}
            class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Printer class="size-4 text-brand-600 dark:text-brand-400" />
            <span>Cetak A4</span>
          </button>
        {/if}

        {#if auth.can('spj_list', 'create')}
          <button
            type="button"
            onclick={openCreateSpjModal}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <Plus class="size-4" /> Terbitkan SPJ
          </button>
        {/if}
      </div>
    </div>

    <!-- Segmented Tab Bar -->
    <div
      class="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800/80"
    >
      <div
        role="tablist"
        aria-label="Tab Daftar dan Detail SPJ"
        class="inline-flex max-w-full overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'list'}
          onclick={() => (activeTab = 'list')}
          class="flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'list'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <FileText class="size-4" />
          <span>Daftar SPJ</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'list'
                ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {totalSpjCount}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'detail'}
          onclick={() => {
            activeTab = 'detail';
            if (!activeDetail && spjList.length > 0) {
              loadDetail(spjList[0].id, true);
            }
          }}
          class="flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'detail'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <ClipboardCheck class="size-4" />
          <span>Detail &amp; Lembar A4</span>
          {#if activeDetail}
            <span
              class="rounded-full px-2 py-0.5 font-mono text-xs font-bold
                {activeTab === 'detail'
                  ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white'
                  : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
            >
              {activeDetail.spjCode}
            </span>
          {/if}
        </button>
      </div>

    </div>
  </div>

  {#if error}
    <div
      class="no-print flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
    >
      <div class="flex items-center gap-2.5">
        <TriangleAlert class="size-4 shrink-0" />
        <span>{error}</span>
      </div>
      <button
        type="button"
        onclick={() => loadAll(true)}
        class="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
      >
        Coba lagi
      </button>
    </div>
  {/if}

  <!-- ========================================== -->
  <!-- TAB 1: DAFTAR SPJ (KPI + STATIC TABLE)     -->
  <!-- ========================================== -->
  {#if activeTab === 'list'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      <!-- 4 Bento KPI Cards (PRD: NumberTicker + BorderBeam pada ON_TRIP aktif) -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total SPJ Terbit</p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                <NumberTicker value={totalSpjCount} suffix=" SPJ" />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"
            >
              <FileText class="size-5" />
            </div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Nomor berikutnya: {nextSpjCode}</p>
        </div>

        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Sedang On Trip</p>
              <p class="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                <NumberTicker value={onTripCount} suffix=" armada" />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <Route class="size-5" />
            </div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Armada aktif dalam perjalanan</p>
        </div>

        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Menunggu Settlement
              </p>
              <p class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400">
                <NumberTicker value={pendingSettlementCount} suffix=" SPJ" />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"
            >
              <Calculator class="size-5" />
            </div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">ARRIVED &amp; VERIFIED belum CLOSED</p>
        </div>

        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Uang Muka Jalan
              </p>
              <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                <NumberTicker value={Math.round(totalCashAdvanceRp)} prefix="Rp " />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <Wallet class="size-5" />
            </div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Akumulasi uang muka seluruh SPJ</p>
        </div>
      </div>

      <!-- Lightweight Static Operational Table Card (PRD 2.2) -->
      <div
        class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <!-- Filter & Search Toolbar -->
        <div
          class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800"
        >
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onclick={() => (statusFilter = 'ALL')}
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                {statusFilter === 'ALL'
                  ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
            >
              Semua ({spjList.length})
            </button>
            {#each STATUS_ORDER as st (st)}
              {@const cnt = spjList.filter((s) => s.status === st).length}
              <button
                type="button"
                onclick={() => (statusFilter = st)}
                class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                  {statusFilter === st
                    ? 'bg-brand-600 text-white shadow-xs shadow-brand-600/30'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
              >
                {STATUS_META[st].short} ({cnt})
              </button>
            {/each}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select
              bind:value={vehicleFilter}
              aria-label="Filter kendaraan"
              class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
            >
              <option value="ALL">Semua Armada</option>
              {#each vehicles as v (v.id)}
                <option value={String(v.id)}>{v.plateNumber} — {v.vehicleType}</option>
              {/each}
            </select>

            <div class="relative flex-1 sm:flex-initial">
              <Search
                class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                bind:value={query}
                placeholder="Cari No. SPJ, customer, tujuan, driver..."
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none sm:w-64 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {#if query}
                <button
                  type="button"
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

        <!-- Static Dense Operational Table (Accessible region + sticky header) -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          tabindex="0"
          role="region"
          aria-label="Tabel Daftar Surat Perintah Jalan"
          class="max-h-[65vh] overflow-auto"
        >
          <table class="w-full border-separate border-spacing-0 text-left text-sm">
            <thead
              class="sticky top-0 z-10 border-b border-slate-100 bg-slate-50/95 text-[11px] font-semibold tracking-wider text-slate-500 uppercase backdrop-blur dark:border-slate-800 dark:bg-slate-800/95 dark:text-slate-400"
            >
              <tr>
                <th scope="col" class="border-b border-slate-100 px-5 py-3.5 whitespace-nowrap dark:border-slate-800">
                  No. SPJ &amp; Tanggal
                </th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800">
                  Customer &amp; Tujuan
                </th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800">
                  Armada &amp; Crew
                </th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800">
                  Odometer &amp; Jarak
                </th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800">
                  Rantai BBM
                </th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800">
                  Uang Muka
                </th>
                <th scope="col" class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800">
                  Status
                </th>
                <th
                  scope="col"
                  class="border-b border-slate-100 px-5 py-3.5 text-right whitespace-nowrap dark:border-slate-800"
                >
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr>
                  <td colspan="8" class="px-4 py-16 text-center text-slate-400">
                    <LoaderCircle class="mx-auto mb-2.5 size-7 animate-spin text-brand-500" />
                    <p class="text-sm font-medium">Memuat daftar SPJ...</p>
                  </td>
                </tr>
              {:else if filteredSpjList.length === 0}
                <tr>
                  <td colspan="8" class="px-4 py-16 text-center">
                    <div
                      class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"
                    >
                      <Inbox class="size-6" />
                    </div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {spjList.length === 0
                        ? 'Belum ada SPJ diterbitkan'
                        : 'Tidak ada SPJ yang cocok dengan filter'}
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      {spjList.length === 0
                        ? 'Klik tombol "Terbitkan SPJ" untuk membuat Surat Perintah Jalan baru.'
                        : 'Coba ubah filter status, armada, atau kata kunci pencarian.'}
                    </p>
                  </td>
                </tr>
              {:else}
                {#each filteredSpjList as s (s.id)}
                  {@const st = STATUS_META[s.status]}
                  <tr
                    class="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <!-- No. SPJ & Tanggal -->
                    <td class="border-b border-slate-100 px-5 py-3.5 whitespace-nowrap dark:border-slate-800/80">
                      <button
                        type="button"
                        onclick={() => loadDetail(s.id, true)}
                        class="text-left font-mono text-sm font-bold text-brand-600 hover:underline dark:text-brand-400"
                      >
                        {s.spjCode}
                      </button>
                      <div class="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                        <Calendar class="size-3.5" />
                        <span>{formatDateId(s.spjDate)}</span>
                        {#if s.departTime}
                          <span>• {s.departTime}</span>
                        {/if}
                      </div>
                    </td>

                    <!-- Customer & Tujuan -->
                    <td class="border-b border-slate-100 px-4 py-3.5 dark:border-slate-800/80">
                      <p class="max-w-[220px] truncate font-semibold text-slate-800 dark:text-slate-100" title={s.customerName}>
                        {s.customerName}
                      </p>
                      <div class="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <MapPin class="size-3.5 shrink-0 text-rose-500" />
                        <span class="max-w-[200px] truncate" title={s.destination}>{s.destination}</span>
                      </div>
                    </td>

                    <!-- Armada & Crew -->
                    <td class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800/80">
                      {#if s.vehicle}
                        <span
                          class="inline-flex rounded-lg border border-slate-300 bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-white dark:border-white/20 dark:bg-slate-950"
                        >
                          {s.vehicle.plateNumber}
                        </span>
                      {/if}
                      <p class="mt-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                        {s.driver.name}
                      </p>
                      {#if s.assistantDriver}
                        <p class="text-[11px] text-slate-400">
                          Asst: {s.assistantDriver.name}
                        </p>
                      {/if}
                    </td>

                    <!-- Odometer & Jarak -->
                    <td class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap tabular-nums dark:border-slate-800/80">
                      <div class="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                        <Gauge class="size-3.5 text-slate-400" />
                        <span>{formatNumber(s.kmDepart)}</span>
                        {#if s.kmArrival !== null}
                          <span class="text-slate-400">→</span>
                          <span>{formatNumber(s.kmArrival)} km</span>
                        {:else}
                          <span class="text-slate-400">km</span>
                        {/if}
                      </div>
                      <p class="mt-0.5 text-[11px] text-slate-400">
                        {#if s.actualDistanceKm > 0}
                          Aktual: <strong class="text-slate-600 dark:text-slate-300">{formatNumber(s.actualDistanceKm)} km</strong>
                        {:else}
                          Est: {formatNumber(s.estDistanceKm)} km • {s.estDays} hr
                        {/if}
                      </p>
                    </td>

                    <!-- Rantai BBM -->
                    <td class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap tabular-nums dark:border-slate-800/80">
                      <div class="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                        <Fuel class="size-3.5 text-amber-500" />
                        <span>{formatNumber(s.fuelStockDepart, 1)} L</span>
                      </div>
                      <p class="mt-0.5 text-[11px] text-slate-400">
                        Avg: {formatRupiah(s.fuelAvgPrice)}/L
                      </p>
                    </td>

                    <!-- Uang Muka -->
                    <td class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap tabular-nums dark:border-slate-800/80">
                      <p class="font-semibold text-slate-800 dark:text-slate-100">
                        {formatRupiah(s.cashAdvanceRp)}
                      </p>
                      {#if s.totalExpensesRp > 0}
                        <p class="text-[11px] text-slate-400">
                          Biaya: {formatRupiah(s.totalExpensesRp)}
                        </p>
                      {/if}
                    </td>

                    <!-- Status -->
                    <td class="border-b border-slate-100 px-4 py-3.5 whitespace-nowrap dark:border-slate-800/80">
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold {st.badge}"
                      >
                        <span class="size-1.5 rounded-full {st.dot}"></span>
                        {st.short}
                      </span>
                    </td>

                    <!-- Actions -->
                    <td class="border-b border-slate-100 px-5 py-3.5 text-right whitespace-nowrap dark:border-slate-800/80">
                      <div class="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={loadingDetailId === s.id}
                          title="Lihat Detail & Lembar A4 SPJ"
                          aria-label="Lihat Detail SPJ"
                          onclick={() => loadDetail(s.id, true)}
                          class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 disabled:cursor-wait disabled:opacity-80 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                        >
                          {#if loadingDetailId === s.id}
                            <LoaderCircle class="size-4 animate-spin text-brand-500" />
                          {:else}
                            <Eye class="size-4" />
                          {/if}
                        </button>

                        {#if s.status === 'DRAFT' && auth.can('spj_list', 'edit')}
                          <button
                            type="button"
                            title="Berangkatkan Armada (ON_TRIP)"
                            aria-label="Berangkatkan Armada"
                            onclick={() => openDepartModal(s)}
                            class="inline-flex items-center justify-center rounded-xl border border-amber-200 bg-amber-50 p-2 text-amber-700 transition hover:-translate-y-0.5 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                          >
                            <Play class="size-4" />
                          </button>
                        {/if}

                        {#if s.status === 'ON_TRIP' && auth.can('spj_list', 'edit')}
                          <button
                            type="button"
                            title="Catat Tiba di Tujuan (ARRIVED)"
                            aria-label="Catat Tiba di Tujuan"
                            onclick={() => openArriveModal(s)}
                            class="inline-flex items-center justify-center rounded-xl border border-sky-200 bg-sky-50 p-2 text-sky-700 transition hover:-translate-y-0.5 hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
                          >
                            <Flag class="size-4" />
                          </button>
                        {/if}

                        {#if s.status === 'ARRIVED' && auth.can('spj_list', 'edit')}
                          <button
                            type="button"
                            title="Mulai Kembali ke Head Office (RETURNING_TO_HO)"
                            aria-label="Mulai Kembali ke Head Office"
                            onclick={() => openReturnDepartModal(s)}
                            class="inline-flex items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 p-2 text-indigo-700 transition hover:-translate-y-0.5 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                          >
                            <CornerDownLeft class="size-4" />
                          </button>
                        {/if}

                        {#if s.status === 'RETURNING_TO_HO' && auth.can('spj_list', 'edit')}
                          <button
                            type="button"
                            title="Catat Tiba di Head Office (RETURNED_TO_HO)"
                            aria-label="Catat Tiba di Head Office"
                            onclick={() => openReturnArriveModal(s)}
                            class="inline-flex items-center justify-center rounded-xl border border-teal-200 bg-teal-50 p-2 text-teal-700 transition hover:-translate-y-0.5 hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300"
                          >
                            <Home class="size-4" />
                          </button>
                        {/if}

                        {#if s.status === 'RETURNED_TO_HO' || s.status === 'ARRIVED' || s.status === 'VERIFIED_ACCOUNTING' || s.status === 'CLOSED'}
                          <a
                            href="/settlements?spjId={s.id}"
                            title="Buka Form Dinas / Settlement"
                            aria-label="Buka Form Dinas"
                            class="inline-flex items-center justify-center rounded-xl border border-violet-200 bg-violet-50 p-2 text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300"
                          >
                            <Calculator class="size-4" />
                          </a>
                        {/if}

                        {#if s.status !== 'CLOSED' && auth.can('spj_list', 'edit')}
                          <button
                            type="button"
                            title="Edit SPJ"
                            aria-label="Edit SPJ"
                            onclick={() => openEditSpjModal(s)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                          >
                            <Pencil class="size-4" />
                          </button>
                        {/if}

                        {#if s.status === 'DRAFT' && auth.can('spj_list', 'delete')}
                          <button
                            type="button"
                            title="Hapus Draft SPJ"
                            aria-label="Hapus Draft SPJ"
                            onclick={() => (deleteConfirm = s)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-500 transition hover:-translate-y-0.5 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:border-red-500/40 dark:hover:bg-red-500/15 dark:hover:text-red-400"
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

        <!-- Table Footer -->
        <div
          class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400"
        >
          <span>Menampilkan {filteredSpjList.length} dari {spjList.length} SPJ</span>
          <span>Klik No. SPJ atau ikon mata untuk membuka Detail, OCR Audit &amp; Cetak A4</span>
        </div>
      </div>
    </div>

  <!-- ========================================== -->
  <!-- TAB 2: DETAIL SPJ, SUB-TABS & CETAK A4     -->
  <!-- ========================================== -->
  {:else}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      {#if loadingDetail}
        <div
          class="flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white py-20 text-slate-400 dark:border-slate-800 dark:bg-slate-900"
        >
          <LoaderCircle class="mb-3 size-8 animate-spin text-brand-500" />
          <p class="text-sm font-medium">Memuat detail SPJ...</p>
        </div>
      {:else if !activeDetail}
        <div
          class="flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white py-20 text-center dark:border-slate-800 dark:bg-slate-900"
        >
          <div
            class="mb-3 flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"
          >
            <FileText class="size-7" />
          </div>
          <p class="text-base font-semibold text-slate-700 dark:text-slate-200">
            Pilih SPJ untuk melihat detail
          </p>
          <p class="mt-1 max-w-sm text-xs text-slate-400">
            Klik salah satu baris pada tab Daftar SPJ untuk melihat rincian BBM, Uang Dinas, Biaya Jalan, Rute GPS, dan Cetak A4.
          </p>
          <button
            type="button"
            onclick={() => (activeTab = 'list')}
            class="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            Kembali ke Daftar SPJ
          </button>
        </div>
      {:else}
        {@const d = activeDetail}
        {@const stMeta = STATUS_META[d.status]}
        {@const currentStepIdx = STATUS_ORDER.indexOf(d.status)}

        <!-- SPJ Selector & Lifecycle Action Strip (no-print) -->
        <div
          class="no-print rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div class="flex flex-wrap items-center gap-3">
              <select
                value={String(d.id)}
                onchange={(e) => loadDetail(Number(e.currentTarget.value), true)}
                aria-label="Pilih SPJ aktif"
                class="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-sm font-bold text-slate-900 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {#each spjList as item (item.id)}
                  <option value={String(item.id)}>
                    {item.spjCode} — {item.vehicle?.plateNumber ?? ''} ({item.destination})
                  </option>
                {/each}
              </select>

              <span
                class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold {stMeta.badge}"
              >
                <span class="size-1.5 rounded-full {stMeta.dot}"></span>
                {stMeta.label}
              </span>

              {#if d.status === 'CLOSED'}
                <span
                  class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                >
                  <Lock class="size-3.5" /> Permanen
                </span>
              {/if}
            </div>

            <div class="flex flex-wrap items-center gap-2">
              {#if d.status === 'DRAFT' && auth.can('spj_list', 'edit')}
                <button
                  type="button"
                  onclick={() => openDepartModal(d)}
                  class="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-600"
                >
                  <Play class="size-3.5" /> Berangkatkan (ON_TRIP)
                </button>
              {/if}

              {#if d.status === 'ON_TRIP' && auth.can('spj_list', 'edit')}
                <button
                  type="button"
                  onclick={() => openArriveModal(d)}
                  class="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-sky-700"
                >
                  <Flag class="size-3.5" /> Tiba di Tujuan (ARRIVED)
                </button>
              {/if}

              {#if d.status === 'ARRIVED' && auth.can('spj_list', 'edit')}
                <button
                  type="button"
                  onclick={() => openReturnDepartModal(d)}
                  class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  <CornerDownLeft class="size-3.5" /> Kembali ke HO
                </button>
              {/if}

              {#if d.status === 'RETURNING_TO_HO' && auth.can('spj_list', 'edit')}
                <button
                  type="button"
                  onclick={() => openReturnArriveModal(d)}
                  class="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700"
                >
                  <Home class="size-3.5" /> Catat Tiba di HO
                </button>
              {/if}

              {#if (d.status === 'RETURNED_TO_HO' || d.status === 'ARRIVED') && auth.can('form_dinas', 'edit')}
                <button
                  type="button"
                  disabled={verifyingSpj}
                  onclick={() => handleVerifyAccounting(d)}
                  class="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-700 disabled:opacity-60"
                >
                  {#if verifyingSpj}
                    <LoaderCircle class="size-3.5 animate-spin" />
                  {:else}
                    <ShieldCheck class="size-3.5" />
                  {/if}
                  Verifikasi Accounting
                </button>
              {/if}

              {#if d.status === 'VERIFIED_ACCOUNTING' && auth.can('form_dinas', 'approve')}
                <button
                  type="button"
                  onclick={() => {
                    approveModalSpj = d;
                    approveNotes = d.notes ?? '';
                  }}
                  class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                >
                  <Lock class="size-3.5" /> Approve &amp; Tutup SPJ
                </button>
              {/if}

              <a
                href="/settlements?spjId={d.id}"
                class="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300"
              >
                <Calculator class="size-3.5" /> Form Dinas
                <ExternalLink class="size-3" />
              </a>

              {#if d.status !== 'CLOSED' && auth.can('spj_list', 'edit')}
                <button
                  type="button"
                  onclick={() => openEditSpjModal(d)}
                  class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Pencil class="size-3.5" /> Edit
                </button>
              {/if}
            </div>
          </div>

          <!-- 7-Step Round-Trip Lifecycle Stepper -->
          <div class="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-4 lg:grid-cols-7 dark:border-slate-800">
            {#each STATUS_ORDER as step, idx (step)}
              {@const done = idx < currentStepIdx}
              {@const current = idx === currentStepIdx}
              <div
                class="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition
                  {current
                    ? 'border-brand-300 bg-brand-50/80 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-300'
                    : done
                      ? 'border-emerald-200/80 bg-emerald-50/50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300'
                      : 'border-slate-100 bg-slate-50/60 text-slate-400 dark:border-slate-800 dark:bg-slate-800/40'}"
              >
                <span
                  class="flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold
                    {current
                      ? 'bg-brand-600 text-white'
                      : done
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'}"
                >
                  {#if done}
                    <Check class="size-3" />
                  {:else}
                    {idx + 1}
                  {/if}
                </span>
                <span class="truncate">{STATUS_META[step].short}</span>
              </div>
            {/each}
          </div>

          <!-- Sub-Tabs (Single-row scrollable per Modern Web Guidance) -->
          <div
            role="tablist"
            aria-label="Sub-tab Detail SPJ"
            class="mt-4 flex gap-1.5 overflow-x-auto border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            {#each [
              { key: 'overview', label: 'Ringkasan & OCR', icon: Gauge },
              { key: 'fuel', label: `BBM (${d.fuelLogs.length})`, icon: Fuel },
              { key: 'allowance', label: `Uang Dinas (${d.allowanceLogs.length})`, icon: Wallet },
              {
                key: 'expenses',
                label: `Biaya & Service (${d.tripExpenses.length + d.vehicleServices.length})`,
                icon: Receipt
              },
              { key: 'gps', label: `Rute GPS (${d.gpsTracks.length})`, icon: Navigation },
              { key: 'print', label: 'Pratinjau A4', icon: Printer }
            ] as sub (sub.key)}
              <button
                type="button"
                role="tab"
                aria-selected={detailSubTab === sub.key}
                onclick={() => (detailSubTab = sub.key as DetailSubTab)}
                class="relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition
                  {detailSubTab === sub.key
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
              >
                <sub.icon class="size-3.5" />
                <span>{sub.label}</span>
              </button>
            {/each}
          </div>
        </div>

        <!-- SUB-TAB: RINGKASAN & ODOMETER OCR -->
        {#if detailSubTab === 'overview'}
          <div class="grid gap-5 xl:grid-cols-3">
            <!-- Informasi Utama -->
            <div
              class="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs xl:col-span-2 dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">
                Informasi Operasional &amp; Crew
              </h3>
              <div class="mt-4 grid gap-4 sm:grid-cols-2">
                <div class="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
                  <p class="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Customer &amp; Tujuan
                  </p>
                  <p class="mt-1 font-semibold text-slate-900 dark:text-white">{d.customerName}</p>
                  <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{d.destination}</p>
                </div>

                <div class="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
                  <p class="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Armada &amp; Crew
                  </p>
                  <p class="mt-1 font-semibold text-slate-900 dark:text-white">
                    {d.vehicle?.plateNumber ?? '—'}
                    <span class="text-xs font-normal text-slate-400">
                      ({d.vehicle?.vehicleType ?? ''})
                    </span>
                  </p>
                  <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Driver: {d.driver.name}
                    {#if d.assistantDriver}
                      • Asst: {d.assistantDriver.name}
                    {/if}
                  </p>
                </div>

                <div class="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
                  <p class="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Jadwal Berangkat &amp; Tiba
                  </p>
                  <p class="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Berangkat: {formatDateId(d.departDate)} {d.departTime ?? ''}
                  </p>
                  <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Tiba: {d.arrivalDate ? `${formatDateId(d.arrivalDate)} ${d.arrivalTime ?? ''}` : 'Belum tiba'}
                    • {d.actualDays > 0 ? `${d.actualDays} hari aktual` : `Est. ${d.estDays} hari`}
                  </p>
                </div>

                <div class="rounded-2xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
                  <p class="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    Ringkasan Keuangan
                  </p>
                  <p class="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Uang Muka: {formatRupiah(d.cashAdvanceRp)}
                  </p>
                  <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Total Biaya: {formatRupiah(d.totalExpensesRp)} • Selisih:
                    <strong
                      class={d.balanceDifferenceRp >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'}
                    >
                      {formatRupiah(d.balanceDifferenceRp)}
                    </strong>
                  </p>
                </div>
              </div>

              <!-- Odometer & Gemini Vision OCR Audit Badges -->
              <h4 class="mt-6 text-sm font-bold text-slate-900 dark:text-white">
                Odometer &amp; Audit Gemini Vision OCR
              </h4>
              <div class="mt-3 grid gap-4 sm:grid-cols-2">
                <!-- Departure Odometer Card -->
                <div class="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Odometer Berangkat
                    </span>
                    {#if d.departAiDetectedKm !== null}
                      <span
                        class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold
                          {d.departIsManualOverride
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'}"
                      >
                        <Sparkles class="size-3" />
                        AI: {formatNumber(d.departAiDetectedKm)} km
                        {#if d.departAiConfidence !== null}
                          ({Math.round(d.departAiConfidence * 100)}%)
                        {/if}
                      </span>
                    {/if}
                  </div>
                  <p class="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatNumber(d.kmDepart)} <span class="text-xs font-normal text-slate-400">km</span>
                  </p>
                  <p class="text-[11px] text-slate-400">
                    KM Awal Master: {formatNumber(d.kmInitial)} km
                    {#if d.departIsManualOverride}
                      • <span class="font-semibold text-amber-600">Manual Override</span>
                    {/if}
                  </p>
                  {#if d.departOdometerPhotoUrl}
                    <button
                      type="button"
                      onclick={() =>
                        openPhotoZoom(
                          d.departOdometerPhotoUrl!,
                          `Odometer Berangkat — ${d.spjCode}`,
                          `${formatNumber(d.kmDepart)} km`
                        )}
                      class="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ZoomIn class="size-3.5 text-brand-500" /> Lihat Foto Odometer
                    </button>
                  {/if}
                </div>

                <!-- Arrival at Destination Odometer Card -->
                <div class="rounded-2xl border border-slate-200/80 p-4 dark:border-slate-800">
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Odometer Tiba Tujuan
                    </span>
                    {#if d.arrivalAiDetectedKm !== null}
                      <span
                        class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold
                          {d.arrivalIsManualOverride
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'}"
                      >
                        <Sparkles class="size-3" />
                        AI: {formatNumber(d.arrivalAiDetectedKm)} km
                        {#if d.arrivalAiConfidence !== null}
                          ({Math.round(d.arrivalAiConfidence * 100)}%)
                        {/if}
                      </span>
                    {/if}
                  </div>
                  <p class="mt-1.5 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {d.kmArrival !== null ? formatNumber(d.kmArrival) : '—'}
                    {#if d.kmArrival !== null}
                      <span class="text-xs font-normal text-slate-400">km</span>
                    {/if}
                  </p>
                  <p class="text-[11px] text-slate-400">
                    Jarak Pergi: {formatNumber(d.outboundDistanceKm || (d.kmArrival !== null ? Math.max(0, d.kmArrival - d.kmDepart) : 0))} km
                    {#if d.arrivalIsManualOverride}
                      • <span class="font-semibold text-amber-600">Manual Override</span>
                    {/if}
                  </p>
                  {#if d.arrivalOdometerPhotoUrl}
                    <button
                      type="button"
                      onclick={() =>
                        openPhotoZoom(
                          d.arrivalOdometerPhotoUrl!,
                          `Odometer Tiba Tujuan — ${d.spjCode}`,
                          `${formatNumber(d.kmArrival ?? 0)} km`
                        )}
                      class="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ZoomIn class="size-3.5 text-brand-500" /> Lihat Foto Odometer
                    </button>
                  {/if}
                </div>

                <!-- Return to Head Office Odometer Card -->
                <div class="rounded-2xl border border-teal-200/80 bg-teal-50/20 p-4 sm:col-span-2 dark:border-teal-500/20 dark:bg-teal-500/5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
                      <Home class="size-3.5" /> Perjalanan Pulang &amp; Tiba di Head Office (PP)
                    </span>
                    <span class="text-[11px] text-slate-500 dark:text-slate-400">
                      Mulai Pulang: {d.returnDepartDate ? `${formatDateId(d.returnDepartDate)} ${d.returnDepartTime ?? ''}` : '—'}
                      • Tiba HO: {d.returnArrivalDate ? `${formatDateId(d.returnArrivalDate)} ${d.returnArrivalTime ?? ''}` : '—'}
                    </span>
                  </div>
                  <div class="mt-2.5 grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <p class="text-[11px] text-slate-400">KM Berangkat Pulang</p>
                      <p class="font-bold tabular-nums text-slate-900 dark:text-white">
                        {d.kmReturnDepart !== null ? `${formatNumber(d.kmReturnDepart)} km` : '—'}
                      </p>
                    </div>
                    <div>
                      <p class="text-[11px] text-slate-400">KM Tiba Head Office</p>
                      <p class="font-bold tabular-nums text-teal-700 dark:text-teal-300">
                        {d.kmReturnArrival !== null ? `${formatNumber(d.kmReturnArrival)} km` : '—'}
                      </p>
                    </div>
                    <div>
                      <p class="text-[11px] text-slate-400">Jarak Pulang / Total PP</p>
                      <p class="font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatNumber(d.returnDistanceKm)} km / <span class="text-brand-600 dark:text-brand-400">{formatNumber(d.actualDistanceKm)} km</span>
                      </p>
                    </div>
                  </div>
                  {#if d.returnArrivalOdometerPhotoUrl}
                    <button
                      type="button"
                      onclick={() =>
                        openPhotoZoom(
                          d.returnArrivalOdometerPhotoUrl!,
                          `Odometer Tiba Head Office — ${d.spjCode}`,
                          `${formatNumber(d.kmReturnArrival ?? 0)} km`
                        )}
                      class="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:border-teal-500/30 dark:bg-slate-800 dark:text-teal-300"
                    >
                      <ZoomIn class="size-3.5" /> Lihat Foto Odometer Tiba HO
                    </button>
                  {/if}
                </div>
              </div>
            </div>

            <!-- Rantai BBM & Efisiensi Card -->
            <div
              class="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div class="flex items-center gap-2.5">
                <div
                  class="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300"
                >
                  <Fuel class="size-4" />
                </div>
                <div>
                  <h3 class="text-sm font-bold text-slate-900 dark:text-white">
                    Rantai BBM &amp; Efisiensi
                  </h3>
                  <p class="text-[11px] text-slate-400">Weighted Average Fuel Cost</p>
                </div>
              </div>

              <dl class="mt-4 space-y-3 text-xs">
                <div class="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt class="text-slate-500 dark:text-slate-400">Stok Awal Tangki</dt>
                  <dd class="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {formatNumber(d.fuelStockInitial, 2)} L @ {formatRupiah(d.fuelPriceInitial)}
                  </dd>
                </div>
                <div class="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt class="text-slate-500 dark:text-slate-400">Stok Saat Berangkat</dt>
                  <dd class="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {formatNumber(d.fuelStockDepart, 2)} L
                  </dd>
                </div>
                <div class="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt class="text-slate-500 dark:text-slate-400">Harga Rata-rata BBM</dt>
                  <dd class="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                    {formatRupiah(d.fuelAvgPrice)} / L
                  </dd>
                </div>
                <div class="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt class="text-slate-500 dark:text-slate-400">Sisa Sounding Tiba</dt>
                  <dd class="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {d.fuelStockRemaining !== null ? `${formatNumber(d.fuelStockRemaining, 2)} L` : '—'}
                  </dd>
                </div>
                <div class="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                  <dt class="text-slate-500 dark:text-slate-400">BBM Terpakai</dt>
                  <dd class="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {formatNumber(d.fuelUsedLiter, 2)} L
                  </dd>
                </div>
                <div class="flex items-center justify-between pt-1">
                  <dt class="font-semibold text-slate-700 dark:text-slate-200">Rasio Efisiensi</dt>
                  <dd class="rounded-lg bg-emerald-50 px-2.5 py-1 text-sm font-bold tabular-nums text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {formatNumber(d.kmPerLiter, 2)} km/L
                  </dd>
                </div>
              </dl>

              {#if d.notes}
                <div class="mt-4 rounded-2xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                  <p class="font-semibold text-slate-700 dark:text-slate-200">Catatan SPJ:</p>
                  <p class="mt-1">{d.notes}</p>
                </div>
              {/if}
            </div>
          </div>

        <!-- SUB-TAB: BBM (HOME / GO) -->
        {:else if detailSubTab === 'fuel'}
          <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white">Riwayat Pengisian BBM (HOME / GO)</h3>
                <p class="text-xs text-slate-400">Total biaya BBM: {formatRupiah(d.totalFuelRp)}</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                {#if d.status !== 'CLOSED' && auth.can('fuel_logs', 'create')}
                  <button
                    type="button"
                    onclick={openQuickFuelModal}
                    class="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                  >
                    <Plus class="size-3.5" /> Catat BBM
                  </button>
                {/if}
                <a
                  href="/fuel"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300"
                >
                  Kelola di Log BBM <ExternalLink class="size-3.5" />
                </a>
              </div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm">
                <thead class="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th class="px-5 py-3">Tanggal</th>
                    <th class="px-4 py-3">Kategori</th>
                    <th class="px-4 py-3">Jenis BBM</th>
                    <th class="px-4 py-3 text-right">Liter</th>
                    <th class="px-4 py-3 text-right">Harga/L</th>
                    <th class="px-4 py-3 text-right">Total</th>
                    <th class="px-5 py-3 text-right">Struk</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  {#if d.fuelLogs.length === 0}
                    <tr>
                      <td colspan="7" class="px-4 py-12 text-center text-xs text-slate-400">
                        Belum ada log pengisian BBM pada SPJ ini.
                      </td>
                    </tr>
                  {:else}
                    {#each d.fuelLogs as f (f.id)}
                      <tr>
                        <td class="px-5 py-3 text-xs">{formatDateId(f.refillDate)}</td>
                        <td class="px-4 py-3">
                          <span
                            class="rounded-full px-2.5 py-0.5 text-[11px] font-bold
                              {f.category === 'HOME'
                                ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'}"
                          >
                            {f.category}
                          </span>
                        </td>
                        <td class="px-4 py-3 text-xs font-semibold">{f.fuelType}</td>
                        <td class="px-4 py-3 text-right text-xs tabular-nums">{formatNumber(f.liters, 2)} L</td>
                        <td class="px-4 py-3 text-right text-xs tabular-nums">{formatRupiah(f.pricePerLiter)}</td>
                        <td class="px-4 py-3 text-right text-xs font-semibold tabular-nums">{formatRupiah(f.totalRp)}</td>
                        <td class="px-5 py-3 text-right">
                          {#if f.receiptPhotoUrl}
                            <button
                              type="button"
                              onclick={() => openPhotoZoom(f.receiptPhotoUrl!, `Struk BBM ${f.category}`, `${f.fuelType} • ${formatNumber(f.liters, 2)} L`)}
                              class="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50 dark:border-slate-700 dark:text-brand-300"
                            >
                              <ZoomIn class="size-3.5" /> Lihat
                            </button>
                          {:else}
                            <span class="text-xs text-slate-400">—</span>
                          {/if}
                        </td>
                      </tr>
                    {/each}
                  {/if}
                </tbody>
              </table>
            </div>
          </div>

        <!-- SUB-TAB: UANG DINAS CREW -->
        {:else if detailSubTab === 'allowance'}
          <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <div>
                <h3 class="text-sm font-bold text-slate-900 dark:text-white">Uang Makan &amp; Uang Saku Crew</h3>
                <p class="text-xs text-slate-400">Total uang dinas: {formatRupiah(d.totalAllowanceRp)}</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                {#if d.status !== 'CLOSED' && auth.can('form_dinas', 'edit')}
                  <button
                    type="button"
                    disabled={generatingAllowances}
                    onclick={() => handleGenerateAllowances(d)}
                    class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {#if generatingAllowances}
                      <LoaderCircle class="size-3.5 animate-spin" />
                    {:else}
                      <Calculator class="size-3.5" />
                    {/if}
                    Hitung Uang Dinas ({d.actualDays > 0 ? d.actualDays : d.estDays} hr)
                  </button>
                {/if}
                <a
                  href="/allowances"
                  class="inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300"
                >
                  Kelola di Uang Dinas <ExternalLink class="size-3.5" />
                </a>
              </div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-sm">
                <thead class="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th class="px-5 py-3">Crew</th>
                    <th class="px-4 py-3">Posisi</th>
                    <th class="px-4 py-3 text-right">Hari Aktual</th>
                    <th class="px-4 py-3 text-right">Uang Makan</th>
                    <th class="px-4 py-3 text-right">Uang Saku</th>
                    <th class="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  {#if d.allowanceLogs.length === 0}
                    <tr>
                      <td colspan="6" class="px-4 py-12 text-center text-xs text-slate-400">
                        Belum ada perhitungan uang dinas untuk SPJ ini.
                      </td>
                    </tr>
                  {:else}
                    {#each d.allowanceLogs as a (a.id)}
                      <tr>
                        <td class="px-5 py-3 text-xs font-semibold">{a.driverName} <span class="font-mono text-slate-400">({a.driverNik})</span></td>
                        <td class="px-4 py-3 text-xs">{a.roleType}</td>
                        <td class="px-4 py-3 text-right text-xs tabular-nums">{a.daysActual} hr</td>
                        <td class="px-4 py-3 text-right text-xs tabular-nums">{formatRupiah(a.totalMealRp)}</td>
                        <td class="px-4 py-3 text-right text-xs tabular-nums">{formatRupiah(a.totalPocketMoneyRp)}</td>
                        <td class="px-5 py-3 text-right text-xs font-bold tabular-nums">{formatRupiah(a.totalAllowanceRp)}</td>
                      </tr>
                    {/each}
                  {/if}
                </tbody>
              </table>
            </div>
          </div>

        <!-- SUB-TAB: BIAYA JALAN & SERVICE -->
        {:else if detailSubTab === 'expenses'}
          <div class="grid gap-5 lg:grid-cols-2">
            <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <div>
                  <h3 class="text-sm font-bold text-slate-900 dark:text-white">Biaya Perjalanan</h3>
                  <p class="text-xs text-slate-400">Total: {formatRupiah(d.totalOtherExpenseRp)}</p>
                </div>
                <div class="flex items-center gap-2">
                  {#if d.status !== 'CLOSED' && auth.can('form_dinas', 'create')}
                    <button
                      type="button"
                      onclick={openQuickExpenseModal}
                      class="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      <Plus class="size-3.5" /> Catat Biaya
                    </button>
                  {/if}
                  <a href="/expenses" class="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
                    Kelola →
                  </a>
                </div>
              </div>
              <div class="divide-y divide-slate-100 dark:divide-slate-800">
                {#if d.tripExpenses.length === 0}
                  <p class="px-5 py-10 text-center text-xs text-slate-400">Belum ada biaya perjalanan.</p>
                {:else}
                  {#each d.tripExpenses as ex (ex.id)}
                    <div class="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                      <div class="min-w-0">
                        <p class="font-semibold text-slate-800 dark:text-slate-100">{ex.description}</p>
                        <p class="text-slate-400">{formatDateId(ex.expenseDate)} • {ex.expenseGroup}</p>
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="font-bold tabular-nums">{formatRupiah(ex.amountRp)}</span>
                        {#if ex.receiptPhotoUrl}
                          <button
                            type="button"
                            onclick={() => openPhotoZoom(ex.receiptPhotoUrl!, ex.description, formatRupiah(ex.amountRp))}
                            class="rounded-lg border border-slate-200 p-1.5 text-brand-600 hover:bg-brand-50 dark:border-slate-700"
                            aria-label="Lihat bukti"
                          >
                            <ZoomIn class="size-3.5" />
                          </button>
                        {/if}
                      </div>
                    </div>
                  {/each}
                {/if}
              </div>
            </div>

            <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <div>
                  <h3 class="text-sm font-bold text-slate-900 dark:text-white">Service di Perjalanan</h3>
                  <p class="text-xs text-slate-400">Total: {formatRupiah(d.totalServiceRp)}</p>
                </div>
                <a href="/services" class="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400">
                  Kelola →
                </a>
              </div>
              <div class="divide-y divide-slate-100 dark:divide-slate-800">
                {#if d.vehicleServices.length === 0}
                  <p class="px-5 py-10 text-center text-xs text-slate-400">Tidak ada service kendaraan pada SPJ ini.</p>
                {:else}
                  {#each d.vehicleServices as sv (sv.id)}
                    <div class="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                      <div class="min-w-0">
                        <p class="font-semibold text-slate-800 dark:text-slate-100">{sv.description}</p>
                        <p class="text-slate-400">
                          {formatDateId(sv.serviceDate)} {sv.workshopName ? `• ${sv.workshopName}` : ''}
                        </p>
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="font-bold tabular-nums">{formatRupiah(sv.amountRp)}</span>
                        {#if sv.invoicePhotoUrl}
                          <button
                            type="button"
                            onclick={() => openPhotoZoom(sv.invoicePhotoUrl!, sv.description, formatRupiah(sv.amountRp))}
                            class="rounded-lg border border-slate-200 p-1.5 text-brand-600 hover:bg-brand-50 dark:border-slate-700"
                            aria-label="Lihat nota service"
                          >
                            <ZoomIn class="size-3.5" />
                          </button>
                        {/if}
                      </div>
                    </div>
                  {/each}
                {/if}
              </div>
            </div>
          </div>

        <!-- SUB-TAB: RUTE GPS -->
        {:else if detailSubTab === 'gps'}
          <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div class="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Log Telemetri &amp; Playback GPS</h3>
              <p class="text-xs text-slate-400">
                Koordinat yang dikirim otomatis oleh aplikasi mobile driver selama perjalanan.
              </p>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th class="px-5 py-3">Waktu</th>
                    <th class="px-4 py-3">Event</th>
                    <th class="px-4 py-3">Koordinat (Lat, Lng)</th>
                    <th class="px-4 py-3 text-right">Kecepatan</th>
                    <th class="px-5 py-3 text-right">Akurasi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  {#if d.gpsTracks.length === 0}
                    <tr>
                      <td colspan="5" class="px-4 py-12 text-center text-slate-400">
                        Belum ada titik GPS terekam untuk SPJ ini.
                      </td>
                    </tr>
                  {:else}
                    {#each d.gpsTracks as g (g.id)}
                      <tr>
                        <td class="px-5 py-2.5 tabular-nums">{formatDateTimeId(g.recordedAt)}</td>
                        <td class="px-4 py-2.5 font-semibold">{g.eventType}</td>
                        <td class="px-4 py-2.5 font-mono">{g.latitude.toFixed(6)}, {g.longitude.toFixed(6)}</td>
                        <td class="px-4 py-2.5 text-right tabular-nums">{formatNumber(g.speedKmh, 1)} km/j</td>
                        <td class="px-5 py-2.5 text-right tabular-nums">{g.accuracyMeters !== null ? `±${formatNumber(g.accuracyMeters)} m` : '—'}</td>
                      </tr>
                    {/each}
                  {/if}
                </tbody>
              </table>
            </div>
          </div>

        <!-- SUB-TAB: CETAK A4 SPJ (@media print) -->
        {:else if detailSubTab === 'print'}
          <div class="rounded-3xl border border-slate-200 bg-white p-8 text-slate-900 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
            <div class="flex items-start justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <p class="text-xs font-bold tracking-widest text-slate-500 uppercase">
                  PT. SEMESTA JAYA TRANSPORT (SJT)
                </p>
                <h1 class="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                  SURAT PERINTAH JALAN (SPJ)
                </h1>
                <p class="text-xs text-slate-500">Samarinda, Kalimantan Timur</p>
              </div>
              <div class="text-right">
                <p class="font-mono text-lg font-bold text-slate-900">{d.spjCode}</p>
                <p class="text-xs text-slate-600">Tanggal: {formatDateId(d.spjDate)}</p>
                <p class="mt-1 inline-block rounded border border-slate-400 px-2 py-0.5 text-[11px] font-bold">
                  {d.status}
                </p>
              </div>
            </div>

            <div class="mt-5 grid grid-cols-2 gap-4 text-xs">
              <div class="space-y-1.5">
                <p><span class="font-semibold">Customer:</span> {d.customerName}</p>
                <p><span class="font-semibold">Tujuan:</span> {d.destination}</p>
                <p><span class="font-semibold">Berangkat:</span> {formatDateId(d.departDate)} {d.departTime ?? ''}</p>
                <p><span class="font-semibold">Tiba:</span> {d.arrivalDate ? `${formatDateId(d.arrivalDate)} ${d.arrivalTime ?? ''}` : '—'}</p>
              </div>
              <div class="space-y-1.5">
                <p><span class="font-semibold">No. Polisi:</span> {d.vehicle?.plateNumber ?? '—'} ({d.vehicle?.vehicleType ?? ''})</p>
                <p><span class="font-semibold">Driver Utama:</span> {d.driver.name} ({d.driver.nik})</p>
                <p><span class="font-semibold">Asisten Driver:</span> {d.assistantDriver ? `${d.assistantDriver.name} (${d.assistantDriver.nik})` : '—'}</p>
                <p><span class="font-semibold">Uang Muka Jalan:</span> {formatRupiah(d.cashAdvanceRp)}</p>
              </div>
            </div>

            <table class="mt-6 w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr class="bg-slate-100">
                  <th class="border border-slate-300 px-3 py-2 text-left">KM Awal</th>
                  <th class="border border-slate-300 px-3 py-2 text-left">KM Berangkat</th>
                  <th class="border border-slate-300 px-3 py-2 text-left">KM Tiba Tujuan</th>
                  <th class="border border-slate-300 px-3 py-2 text-left">KM Ke Head Office</th>
                  <th class="border border-slate-300 px-3 py-2 text-left">Jarak Aktual PP</th>
                  <th class="border border-slate-300 px-3 py-2 text-left">BBM Berangkat</th>
                  <th class="border border-slate-300 px-3 py-2 text-left">Sisa BBM</th>
                  <th class="border border-slate-300 px-3 py-2 text-left">Rasio</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="border border-slate-300 px-3 py-2 tabular-nums">{formatNumber(d.kmInitial)} km</td>
                  <td class="border border-slate-300 px-3 py-2 tabular-nums">{formatNumber(d.kmDepart)} km</td>
                  <td class="border border-slate-300 px-3 py-2 tabular-nums">{d.kmArrival !== null ? `${formatNumber(d.kmArrival)} km` : '—'}</td>
                  <td class="border border-slate-300 px-3 py-2 tabular-nums">{d.kmReturnArrival !== null ? `${formatNumber(d.kmReturnArrival)} km` : '—'}</td>
                  <td class="border border-slate-300 px-3 py-2 tabular-nums">{formatNumber(d.actualDistanceKm)} km</td>
                  <td class="border border-slate-300 px-3 py-2 tabular-nums">{formatNumber(d.fuelStockDepart, 2)} L</td>
                  <td class="border border-slate-300 px-3 py-2 tabular-nums">{d.fuelStockRemaining !== null ? `${formatNumber(d.fuelStockRemaining, 2)} L` : '—'}</td>
                  <td class="border border-slate-300 px-3 py-2 tabular-nums">{formatNumber(d.kmPerLiter, 2)} km/L</td>
                </tr>
              </tbody>
            </table>

            {#if d.status === 'RETURNED_TO_HO' || d.status === 'VERIFIED_ACCOUNTING' || d.status === 'CLOSED'}
              {@const goFuelTotalRp = (d.fuelLogs ?? [])
                .filter((f) => f.category === 'GO')
                .reduce((sum, f) => sum + (Number(f.totalRp) || 0), 0)}
              {@const sisaUangMukaRp =
                (Number(d.cashAdvanceRp) || 0) -
                (Number(d.totalAllowanceRp) || 0) -
                goFuelTotalRp -
                (Number(d.totalOtherExpenseRp) || 0)}
              {@const driverDailySalary = Math.round((Number(d.driver.baseSalary) || 0) / 26)}
              {@const driverTotalSalary = Math.round(((Number(d.driver.baseSalary) || 0) / 26) * (Number(d.actualDays) || 0))}
              {@const assistantDailySalary = d.assistantDriver ? Math.round((Number(d.assistantDriver.baseSalary) || 0) / 26) : 0}
              {@const assistantTotalSalary = d.assistantDriver ? Math.round(((Number(d.assistantDriver.baseSalary) || 0) / 26) * (Number(d.actualDays) || 0)) : 0}
              {@const bbmTotalRp = Math.round((Number(d.fuelAvgPrice) || 0) * (Number(d.fuelUsedLiter) || 0))}
              {@const otherExpenseRp = Number(d.totalOtherExpenseRp) || 0}
              {@const totalAnalisaBiayaRp =
                driverTotalSalary + assistantTotalSalary + (Number(d.totalAllowanceRp) || 0) + bbmTotalRp + otherExpenseRp}

              <div class="mt-6 grid grid-cols-2 gap-4 text-xs">
                <table class="w-full self-start border-collapse border border-slate-300">
                  <thead>
                    <tr class="bg-slate-100">
                      <th class="border border-slate-300 px-3 py-2 text-left" colspan="2">RINGKASAN UANG MUKA</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td class="border border-slate-300 px-3 py-1.5 font-medium">Uang Dinas</td>
                      <td class="border border-slate-300 px-3 py-1.5 text-right tabular-nums">{formatRupiah(d.totalAllowanceRp)}</td>
                    </tr>
                    <tr>
                      <td class="border border-slate-300 px-3 py-1.5 font-medium">Isi BBM Diperjalanan</td>
                      <td class="border border-slate-300 px-3 py-1.5 text-right tabular-nums">{formatRupiah(goFuelTotalRp)}</td>
                    </tr>
                    {#if otherExpenseRp > 0}
                      <tr>
                        <td class="border border-slate-300 px-3 py-1.5 font-medium">Pengeluaran Lainnya</td>
                        <td class="border border-slate-300 px-3 py-1.5 text-right tabular-nums">{formatRupiah(otherExpenseRp)}</td>
                      </tr>
                    {/if}
                  </tbody>
                  <tfoot>
                    <tr class="bg-slate-100 font-bold">
                      <td class="border border-slate-300 px-3 py-2">Sisa Kurang/Lebih</td>
                      <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">{formatRupiah(sisaUangMukaRp)}</td>
                    </tr>
                  </tfoot>
                </table>

                <table class="w-full self-start border-collapse border border-slate-300">
                  <thead>
                    <tr class="bg-slate-100">
                      <th class="border border-slate-300 px-3 py-2 text-left">ANALISA BIAYA</th>
                      <th class="border border-slate-300 px-3 py-2 text-right">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td class="border border-slate-300 px-3 py-1.5">
                        <span class="font-medium">Gaji Driver</span>
                        <span class="block text-[10px] text-slate-500">{formatNumber(d.actualDays)} hari × {formatRupiah(driverDailySalary)}</span>
                      </td>
                      <td class="border border-slate-300 px-3 py-1.5 text-right tabular-nums">{formatRupiah(driverTotalSalary)}</td>
                    </tr>
                    {#if d.assistantDriver}
                      <tr>
                        <td class="border border-slate-300 px-3 py-1.5">
                          <span class="font-medium">Gaji Asisten Driver</span>
                          <span class="block text-[10px] text-slate-500">{formatNumber(d.actualDays)} hari × {formatRupiah(assistantDailySalary)}</span>
                        </td>
                        <td class="border border-slate-300 px-3 py-1.5 text-right tabular-nums">{formatRupiah(assistantTotalSalary)}</td>
                      </tr>
                    {/if}
                    <tr>
                      <td class="border border-slate-300 px-3 py-1.5 font-medium">Uang Dinas</td>
                      <td class="border border-slate-300 px-3 py-1.5 text-right tabular-nums">{formatRupiah(d.totalAllowanceRp)}</td>
                    </tr>
                    <tr>
                      <td class="border border-slate-300 px-3 py-1.5">
                        <span class="font-medium">BBM</span>
                        <span class="block text-[10px] text-slate-500">{formatNumber(d.fuelUsedLiter, 2)} L × {formatRupiah(d.fuelAvgPrice)}</span>
                      </td>
                      <td class="border border-slate-300 px-3 py-1.5 text-right tabular-nums">{formatRupiah(bbmTotalRp)}</td>
                    </tr>
                    {#if otherExpenseRp > 0}
                      <tr>
                        <td class="border border-slate-300 px-3 py-1.5 font-medium">Lainnya</td>
                        <td class="border border-slate-300 px-3 py-1.5 text-right tabular-nums">{formatRupiah(otherExpenseRp)}</td>
                      </tr>
                    {/if}
                  </tbody>
                  <tfoot>
                    <tr class="bg-slate-100 font-bold">
                      <td class="border border-slate-300 px-3 py-2">TOTAL BIAYA</td>
                      <td class="border border-slate-300 px-3 py-2 text-right tabular-nums">{formatRupiah(totalAnalisaBiayaRp)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            {/if}

            <div class="mt-10 grid grid-cols-3 gap-6 text-center text-xs">
              <div>
                <p class="font-semibold">Admin Operasional</p>
                <div class="mt-14 border-t border-slate-400 pt-1">{d.creator?.name ?? '....................'}</div>
              </div>
              <div>
                <p class="font-semibold">Driver / Pelaksana</p>
                <div class="mt-14 border-t border-slate-400 pt-1">{d.driver.name}</div>
              </div>
              <div>
                <p class="font-semibold">Manager</p>
                <div class="mt-14 border-t border-slate-400 pt-1">{managerName || '....................'}</div>
              </div>
            </div>
          </div>
        {/if}
      {/if}
    </div>
  {/if}
</div>

<!-- ========================================================== -->
<!-- MODAL 1: TERBITKAN / EDIT SPJ (WITH LIVE WEIGHTED AVG BBM) -->
<!-- ========================================================== -->
{#if spjModalOpen}
  <div
    transition:fade={{ duration: 160 }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    role="dialog"
    aria-modal="true"
    aria-label={editingSpjId === null ? 'Terbitkan SPJ Baru' : 'Edit SPJ'}
  >
    <div
      transition:scale={{ start: 0.96, duration: 180 }}
      class="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <!-- Modal Header -->
      <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div class="flex items-center gap-3">
          <div class="flex size-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <FileText class="size-5" />
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white">
              {editingSpjId === null ? `Terbitkan SPJ Baru (${nextSpjCode})` : 'Edit Surat Perintah Jalan'}
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Odometer awal dan stok BBM otomatis ditarik dari data terakhir kendaraan.
            </p>
          </div>
        </div>
        <button
          type="button"
          onclick={() => !savingSpj && (spjModalOpen = false)}
          class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          aria-label="Tutup modal"
        >
          <X class="size-5" />
        </button>
      </div>

      <form onsubmit={handleSaveSpj} class="flex-1 space-y-5 overflow-y-auto p-6">
        {#if spjFormError}
          <div class="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            <TriangleAlert class="size-4 shrink-0" />
            <span>{spjFormError}</span>
          </div>
        {/if}

        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="spj-date" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tanggal SPJ *
            </label>
            <input
              id="spj-date"
              type="date"
              required
              bind:value={formSpjDate}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-brand-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label for="spj-vehicle" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Kendaraan / Armada *
            </label>
            <select
              id="spj-vehicle"
              required
              disabled={editingSpjId !== null}
              bind:value={formVehicleId}
              onchange={() => handleVehicleSelectChange(formVehicleId)}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-brand-400 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">-- Pilih Armada --</option>
              {#each vehicles as v (v.id)}
                <option value={v.id}>
                  {v.plateNumber} ({v.vehicleType}) {v.activeTrip ? `[ON_TRIP: ${v.activeTrip.spjCode}]` : ''}
                </option>
              {/each}
            </select>
          </div>

          <div>
            <label for="spj-customer" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Customer / Klien *
            </label>
            <input
              id="spj-customer"
              type="text"
              required
              bind:value={formCustomerName}
              placeholder="Contoh: PT. Kaltim Prima Coal"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-brand-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label for="spj-dest" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tujuan Pengiriman *
            </label>
            <input
              id="spj-dest"
              type="text"
              required
              bind:value={formDestination}
              placeholder="Contoh: Samarinda → Sangatta"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-brand-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label for="spj-driver" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Driver Utama *
            </label>
            <select
              id="spj-driver"
              required
              bind:value={formDriverId}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-brand-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">-- Pilih Driver --</option>
              {#each primaryDrivers as dr (dr.id)}
                <option value={dr.id}>{dr.name} ({dr.nik})</option>
              {/each}
            </select>
          </div>

          <div>
            <label for="spj-assistant" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Asisten Driver (Opsional)
            </label>
            <select
              id="spj-assistant"
              bind:value={formAssistantDriverId}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-brand-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="">-- Tanpa Asisten --</option>
              {#each assistantDrivers as asst (asst.id)}
                <option value={asst.id}>{asst.name} ({asst.nik})</option>
              {/each}
            </select>
          </div>
        </div>

        <!-- Chained Defaults Strip -->
        {#if formVehicleId}
          <div class="rounded-2xl border border-brand-200/70 bg-brand-50/50 p-4 dark:border-brand-500/20 dark:bg-brand-500/10">
            <div class="flex items-center justify-between">
              <span class="flex items-center gap-1.5 text-xs font-bold text-brand-700 dark:text-brand-300">
                <Sparkles class="size-3.5" /> Data Berantai dari Master Kendaraan
              </span>
              {#if loadingDefaults}
                <LoaderCircle class="size-4 animate-spin text-brand-500" />
              {/if}
            </div>
            <div class="mt-2.5 grid grid-cols-3 gap-3 text-xs">
              <div>
                <p class="text-slate-500 dark:text-slate-400">KM Awal</p>
                <p class="font-bold tabular-nums text-slate-900 dark:text-white">{formatNumber(formKmInitial)} km</p>
              </div>
              <div>
                <p class="text-slate-500 dark:text-slate-400">Stok BBM Awal</p>
                <p class="font-bold tabular-nums text-slate-900 dark:text-white">{formatNumber(formFuelStockInitial, 2)} L</p>
              </div>
              <div>
                <p class="text-slate-500 dark:text-slate-400">Harga Awal/L</p>
                <p class="font-bold tabular-nums text-slate-900 dark:text-white">{formatRupiah(formFuelPriceInitial)}</p>
              </div>
            </div>
          </div>
        {/if}

        <!-- Peta Interaktif 2 Titik (A -> B & B -> A = x2) -->
        <SpjRoutePickerMap
          onEstimateChange={(res: RouteEstimateResult) => {
            formRouteOneWayKm = res.oneWayKm;
            if (res.roundTripKm > 0) {
              formEstDistanceKm = res.roundTripKm;
            }
            if (res.pointA) {
              formOriginLat = Number(res.pointA.lat.toFixed(7));
              formOriginLng = Number(res.pointA.lng.toFixed(7));
            }
            if (res.pointB) {
              formDestLat = Number(res.pointB.lat.toFixed(7));
              formDestLng = Number(res.pointB.lng.toFixed(7));
            }
          }}
        />

        <!-- Schedule, Odometer, Advance -->
        <div class="grid gap-4 sm:grid-cols-3">
          <div>
            <label for="spj-dep-date" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tgl Berangkat *
            </label>
            <input
              id="spj-dep-date"
              type="date"
              required
              bind:value={formDepartDate}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label for="spj-dep-time" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Jam Berangkat
            </label>
            <TimePicker24 id="spj-dep-time" bind:value={formDepartTime} />
          </div>
          <div>
            <label for="spj-km-dep" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              KM Berangkat *
            </label>
            <input
              id="spj-km-dep"
              type="number"
              min="0"
              required
              placeholder="0"
              bind:value={formKmDepart}
              onfocus={(e) => {
                if (!Number(formKmDepart)) e.currentTarget.value = '';
              }}
              onblur={(e) => {
                if (e.currentTarget.value === '') formKmDepart = 0;
              }}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label for="spj-est-dist" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Estimasi Jarak PP (km)
            </label>
            <input
              id="spj-est-dist"
              type="number"
              min="0"
              placeholder="0"
              bind:value={formEstDistanceKm}
              onfocus={(e) => {
                if (!Number(formEstDistanceKm)) e.currentTarget.value = '';
              }}
              onblur={(e) => {
                if (e.currentTarget.value === '') formEstDistanceKm = 0;
              }}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {#if formRouteOneWayKm > 0}
              <p class="mt-1 text-[10px] text-brand-600 dark:text-brand-400">
                A → B ({formatNumber(formRouteOneWayKm)} km) + B → A ({formatNumber(formRouteOneWayKm)} km)
              </p>
            {/if}
          </div>
          <div>
            <label for="spj-est-days" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Estimasi Hari
            </label>
            <input
              id="spj-est-days"
              type="number"
              min="1"
              placeholder="1"
              bind:value={formEstDays}
              onfocus={(e) => {
                if (!Number(formEstDays)) e.currentTarget.value = '';
              }}
              onblur={(e) => {
                if (e.currentTarget.value === '') formEstDays = 1;
              }}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label for="spj-cash" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Uang Muka Jalan (Rp)
            </label>
            <div class="relative">
              <span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Rp
              </span>
              <input
                id="spj-cash"
                type="text"
                inputmode="numeric"
                placeholder="0"
                value={formCashAdvanceRp > 0 ? formatNumber(formCashAdvanceRp) : ''}
                oninput={handleCashAdvanceInput}
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
        </div>

        <!-- Optional HOME Fuel Refill + Live Weighted Average Preview (Create Mode) -->
        {#if editingSpjId === null}
          <div class="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
            <div class="flex items-center justify-between">
              <p class="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                <Fuel class="size-4" /> Pengisian BBM Awal di Pool — HOME (Opsional)
              </p>
              <span class="text-[11px] text-amber-700/80 dark:text-amber-300/70">
                Kalkulasi Weighted Average Real-Time
              </span>
            </div>

            <div class="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <label for="home-fuel-type" class="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Jenis BBM
                </label>
                <select
                  id="home-fuel-type"
                  bind:value={formHomeFuelType}
                  onchange={() => applyHomeFuelPrice(formHomeFuelType)}
                  class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {#each fuelTypes as ft (ft)}
                    <option value={ft}>{ft}</option>
                  {/each}
                </select>
              </div>
              <div>
                <label for="home-fuel-liters" class="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Isi BBM HOME (Liter)
                </label>
                <input
                  id="home-fuel-liters"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  bind:value={formHomeFuelLiters}
                  class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label for="home-fuel-price" class="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <span>Harga / Liter (Rp)</span>
                  {#if loadingFuelPrices}
                    <LoaderCircle class="size-3 animate-spin text-amber-500" />
                  {/if}
                </label>
                <RupiahInput
                  id="home-fuel-price"
                  ariaLabel="Harga per liter (Rp)"
                  bind:value={formHomeFuelPrice}
                  compact
                />
              </div>
            </div>

            <!-- Live Svelte 5 $derived Output -->
            <div class="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-white/90 p-3 text-xs shadow-2xs dark:bg-slate-900/80">
              <div>
                <p class="text-[11px] text-slate-400">Stok Berangkat</p>
                <p class="font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatNumber(liveFuelPreview.fuelStockDepart, 2)} L
                </p>
              </div>
              <div>
                <p class="text-[11px] text-slate-400">Harga Rata-rata BBM</p>
                <p class="font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {formatRupiah(liveFuelPreview.fuelAvgPrice)} / L
                </p>
              </div>
              <div>
                <p class="text-[11px] text-slate-400">Nilai BBM Tangki</p>
                <p class="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatRupiah(liveFuelPreview.fuelTotalRpDepart)}
                </p>
              </div>
            </div>
          </div>
        {/if}

        <div>
          <label for="spj-notes" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Catatan Operasional (Opsional)
          </label>
          <textarea
            id="spj-notes"
            rows="2"
            bind:value={formNotes}
            placeholder="Instruksi muatan, kontak penerima, atau catatan khusus..."
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-brand-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          ></textarea>
        </div>

        <div class="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={savingSpj}
            onclick={() => (spjModalOpen = false)}
            class="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={savingSpj}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 hover:brightness-110 disabled:opacity-60"
          >
            {#if savingSpj}
              <LoaderCircle class="size-4 animate-spin" />
            {:else}
              <Save class="size-4" />
            {/if}
            {editingSpjId === null ? 'Terbitkan SPJ' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- ========================================================== -->
<!-- MODAL 2: BERANGKATKAN ARMADA (DRAFT -> ON_TRIP)            -->
<!-- ========================================================== -->
{#if departModalSpj}
  <div
    transition:fade={{ duration: 160 }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    role="dialog"
    aria-modal="true"
    aria-label="Berangkatkan SPJ"
  >
    <div
      transition:scale={{ start: 0.96, duration: 180 }}
      class="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Berangkatkan {departModalSpj.spjCode}
          </h3>
          <p class="text-xs text-slate-500">
            Status akan berubah dari DRAFT menjadi ON_TRIP.
          </p>
        </div>
        <button
          type="button"
          onclick={() => !submittingDepart && (departModalSpj = null)}
          class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X class="size-5" />
        </button>
      </div>

      <form onsubmit={handleSubmitDepart} class="space-y-4 p-6">
        {#if departError}
          <div class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {departError}
          </div>
        {/if}

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="dep-date" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tanggal Berangkat
            </label>
            <input
              id="dep-date"
              type="date"
              required
              bind:value={departDate}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label for="dep-time" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Jam Berangkat
            </label>
            <TimePicker24 id="dep-time" bind:value={departTime} />
          </div>
        </div>

        <div>
          <label for="dep-km" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Odometer Berangkat (KM) *
          </label>
          <input
            id="dep-km"
            type="number"
            min="0"
            required
            bind:value={departKm}
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
          <div class="flex items-center justify-between gap-2">
            <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Navigation class="size-3.5 text-brand-500" /> Titik GPS Keberangkatan (Event DEPART)
            </span>
            <button
              type="button"
              disabled={locatingDepart}
              onclick={() => captureBrowserGps('depart')}
              class="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300"
            >
              {#if locatingDepart}
                <LoaderCircle class="size-3 animate-spin" />
              {:else}
                <MapPin class="size-3" />
              {/if}
              Ambil Koordinat
            </button>
          </div>
          {#if departLat !== null && departLng !== null}
            <p class="mt-1.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              {departLat.toFixed(6)}, {departLng.toFixed(6)} {departAccuracy ? `(±${departAccuracy} m)` : ''}
            </p>
          {:else}
            <p class="mt-1 text-[11px] text-slate-400">Opsional — klik Ambil Koordinat untuk mencatat titik GPS DEPART.</p>
          {/if}
          <div class="mt-2">
            <SpjPointPickerMap
              lat={departLat}
              lng={departLng}
              label="Titik Berangkat (Point A)"
              onPick={(coords) => {
                departLat = coords.lat;
                departLng = coords.lng;
                departAccuracy = null;
              }}
            />
          </div>
        </div>

        <div>
          <label for="dep-photo" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Foto Odometer Berangkat (Opsional — Kompresi WebP 1600px)
          </label>
          <input
            id="dep-photo"
            type="file"
            accept="image/*"
            onchange={handleDepartPhotoChange}
            class="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          {#if compressingDepart}
            <p class="mt-1 text-xs text-brand-500">Mengompresi gambar ke WebP...</p>
          {:else if departPhotoPreview}
            <img src={departPhotoPreview} alt="Pratinjau Odometer" class="mt-2 h-28 rounded-xl object-cover" />
          {/if}
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={submittingDepart}
            onclick={() => (departModalSpj = null)}
            class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submittingDepart || compressingDepart}
            class="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60"
          >
            {#if submittingDepart}
              <LoaderCircle class="size-4 animate-spin" />
            {:else}
              <Play class="size-4" />
            {/if}
            Mulai Perjalanan
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- ========================================================== -->
<!-- MODAL 3: CATAT KEDATANGAN (ON_TRIP -> ARRIVED)             -->
<!-- ========================================================== -->
{#if arriveModalSpj}
  <div
    transition:fade={{ duration: 160 }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    role="dialog"
    aria-modal="true"
    aria-label="Catat Kedatangan SPJ"
  >
    <div
      transition:scale={{ start: 0.96, duration: 180 }}
      class="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Catat Kedatangan {arriveModalSpj.spjCode}
          </h3>
          <p class="text-xs text-slate-500">
            KM Berangkat: {formatNumber(arriveModalSpj.kmDepart)} km • Stok Berangkat: {formatNumber(arriveModalSpj.fuelStockDepart, 2)} L
            {#if arriveModalSpj.goFuelLiters > 0}
              + GO: {formatNumber(arriveModalSpj.goFuelLiters, 2)} L
            {/if}
          </p>
        </div>
        <button
          type="button"
          onclick={() => !submittingArrive && (arriveModalSpj = null)}
          class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X class="size-5" />
        </button>
      </div>

      <form onsubmit={handleSubmitArrive} class="space-y-4 p-6">
        {#if arriveError}
          <div class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {arriveError}
          </div>
        {/if}

        <div class="grid gap-3 sm:grid-cols-3">
          <div>
            <label for="arr-date" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tanggal Tiba *
            </label>
            <input
              id="arr-date"
              type="date"
              required
              bind:value={arriveDate}
              onchange={() => {
                if (arriveModalSpj) {
                  arriveActualDays = calcDaysBetween(
                    arriveModalSpj.departDate,
                    arriveDate,
                    arriveModalSpj.estDays || 1
                  );
                }
              }}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label for="arr-time" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Jam Tiba
            </label>
            <TimePicker24 id="arr-time" bind:value={arriveTime} />
          </div>
          <div>
            <label for="arr-days" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Hari Aktual
            </label>
            <input
              id="arr-days"
              type="number"
              min="1"
              required
              bind:value={arriveActualDays}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="arr-km" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Odometer Tiba (KM) *
            </label>
            <input
              id="arr-km"
              type="number"
              min={arriveModalSpj.kmDepart}
              required
              bind:value={arriveKm}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label for="arr-fuel" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Sisa Sounding BBM (Liter) *
            </label>
            <input
              id="arr-fuel"
              type="number"
              min="0"
              step="0.01"
              required
              bind:value={arriveFuelRemaining}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <!-- Live Arrival Metrics Preview -->
        <div class="grid grid-cols-3 gap-2 rounded-2xl border border-sky-200/80 bg-sky-50/50 p-3.5 text-xs dark:border-sky-500/20 dark:bg-sky-500/10">
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Jarak Aktual</p>
            <p class="font-bold tabular-nums text-slate-900 dark:text-white">
              {formatNumber(liveArrivalPreview.actualDistanceKm)} km
            </p>
          </div>
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Est. BBM Terpakai</p>
            <p class="font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {formatNumber(liveArrivalPreview.fuelUsedLiter, 2)} L
            </p>
          </div>
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Rasio Efisiensi</p>
            <p class="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatNumber(liveArrivalPreview.kmPerLiter, 2)} km/L
            </p>
          </div>
        </div>

        <!-- Auto-Generate Uang Dinas & GPS ARRIVE -->
        <div class="space-y-3">
          <label class="flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3 text-xs dark:border-emerald-500/20 dark:bg-emerald-500/10">
            <input
              type="checkbox"
              bind:checked={arriveAutoAllowances}
              class="mt-0.5 size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>
              <strong class="text-slate-800 dark:text-slate-100">Hitung otomatis Uang Dinas Crew</strong>
              <span class="block text-[11px] text-slate-500 dark:text-slate-400">
                Uang Makan Rp 75.000/hr + Uang Saku Rp 50.000/hr × {arriveActualDays} hari aktual untuk Driver{arriveModalSpj.assistantDriver ? ' & Asisten' : ''}.
              </span>
            </span>
          </label>

          <div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <div class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Navigation class="size-3.5 text-sky-500" /> Titik GPS Kedatangan (Event ARRIVE)
              </span>
              <button
                type="button"
                disabled={locatingArrive}
                onclick={() => captureBrowserGps('arrive')}
                class="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100 dark:bg-sky-500/15 dark:text-sky-300"
              >
                {#if locatingArrive}
                  <LoaderCircle class="size-3 animate-spin" />
                {:else}
                  <MapPin class="size-3" />
                {/if}
                Ambil Koordinat
              </button>
            </div>
            {#if arriveLat !== null && arriveLng !== null}
              <p class="mt-1.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                {arriveLat.toFixed(6)}, {arriveLng.toFixed(6)} {arriveAccuracy ? `(±${arriveAccuracy} m)` : ''}
              </p>
            {/if}
            <div class="mt-2">
              <SpjPointPickerMap
                lat={arriveLat}
                lng={arriveLng}
                label="Titik Kedatangan"
                onPick={(coords) => {
                  arriveLat = coords.lat;
                  arriveLng = coords.lng;
                  arriveAccuracy = null;
                }}
              />
            </div>
          </div>
        </div>

        <div>
          <label for="arr-photo" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Foto Odometer Tiba (Opsional — Kompresi WebP 1600px)
          </label>
          <input
            id="arr-photo"
            type="file"
            accept="image/*"
            onchange={handleArrivePhotoChange}
            class="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          {#if compressingArrive}
            <p class="mt-1 text-xs text-brand-500">Mengompresi gambar ke WebP...</p>
          {:else if arrivePhotoPreview}
            <img src={arrivePhotoPreview} alt="Pratinjau Odometer Tiba" class="mt-2 h-28 rounded-xl object-cover" />
          {/if}
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={submittingArrive}
            onclick={() => (arriveModalSpj = null)}
            class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submittingArrive || compressingArrive}
            class="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
          >
            {#if submittingArrive}
              <LoaderCircle class="size-4 animate-spin" />
            {:else}
              <Flag class="size-4" />
            {/if}
            Simpan Kedatangan
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- ========================================================== -->
<!-- MODAL 3B: MULAI KEMBALI KE HEAD OFFICE (ARRIVED -> RETURNING_TO_HO) -->
<!-- ========================================================== -->
{#if returnDepartModalSpj}
  <div
    transition:fade={{ duration: 160 }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    role="dialog"
    aria-modal="true"
    aria-label="Mulai Kembali ke Head Office"
  >
    <div
      transition:scale={{ start: 0.96, duration: 180 }}
      class="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Kembali ke Head Office — {returnDepartModalSpj.spjCode}
          </h3>
          <p class="text-xs text-slate-500">
            Status berubah dari ARRIVED menjadi RETURNING_TO_HO (Perjalanan Pulang ke Kantor).
          </p>
        </div>
        <button
          type="button"
          onclick={() => !submittingRd && (returnDepartModalSpj = null)}
          class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X class="size-5" />
        </button>
      </div>

      <form onsubmit={handleSubmitReturnDepart} class="space-y-4 p-6">
        {#if rdError}
          <div class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {rdError}
          </div>
        {/if}

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="rd-date" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Tanggal Berangkat Pulang *</label>
            <input id="rd-date" type="date" required bind:value={rdDate} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
          <div>
            <label for="rd-time" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Jam Berangkat Pulang</label>
            <TimePicker24 id="rd-time" bind:value={rdTime} />
          </div>
        </div>

        <div>
          <label for="rd-km" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Odometer Saat Mulai Pulang (KM) *</label>
          <input id="rd-km" type="number" min={returnDepartModalSpj.kmArrival ?? returnDepartModalSpj.kmDepart} required bind:value={rdKm} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
        </div>

        <div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
          <div class="flex items-center justify-between gap-2">
            <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Navigation class="size-3.5 text-indigo-500" /> Titik GPS Keberangkatan Pulang (RETURN_DEPART)
            </span>
            <button
              type="button"
              disabled={locatingRd}
              onclick={() => captureBrowserGps('returnDepart')}
              class="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300"
            >
              {#if locatingRd}<LoaderCircle class="size-3 animate-spin" />{:else}<MapPin class="size-3" />{/if}
              Ambil Koordinat
            </button>
          </div>
          {#if rdLat !== null && rdLng !== null}
            <p class="mt-1.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              {rdLat.toFixed(6)}, {rdLng.toFixed(6)} {rdAccuracy ? `(±${rdAccuracy} m)` : ''}
            </p>
          {/if}
          <div class="mt-2">
            <SpjPointPickerMap
              lat={rdLat}
              lng={rdLng}
              label="Titik Berangkat Pulang (Point B)"
              onPick={(coords) => {
                rdLat = coords.lat;
                rdLng = coords.lng;
                rdAccuracy = null;
              }}
            />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" disabled={submittingRd} onclick={() => (returnDepartModalSpj = null)} class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">Batal</button>
          <button type="submit" disabled={submittingRd} class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {#if submittingRd}<LoaderCircle class="size-4 animate-spin" />{:else}<CornerDownLeft class="size-4" />{/if}
            Mulai Kembali ke HO
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- ========================================================== -->
<!-- MODAL 3C: CATAT TIBA DI HEAD OFFICE (RETURNING_TO_HO -> RETURNED_TO_HO) -->
<!-- ========================================================== -->
{#if returnArriveModalSpj}
  <div
    transition:fade={{ duration: 160 }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    role="dialog"
    aria-modal="true"
    aria-label="Catat Tiba di Head Office"
  >
    <div
      transition:scale={{ start: 0.96, duration: 180 }}
      class="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Catat Tiba di Head Office — {returnArriveModalSpj.spjCode}
          </h3>
          <p class="text-xs text-slate-500">
            KM Berangkat Awal: {formatNumber(returnArriveModalSpj.kmDepart)} km • KM Pulang: {formatNumber(returnArriveModalSpj.kmReturnDepart ?? returnArriveModalSpj.kmArrival ?? returnArriveModalSpj.kmDepart)} km
          </p>
        </div>
        <button
          type="button"
          onclick={() => !submittingRa && (returnArriveModalSpj = null)}
          class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X class="size-5" />
        </button>
      </div>

      <form onsubmit={handleSubmitReturnArrive} class="flex-1 space-y-4 overflow-y-auto p-6">
        {#if raError}
          <div class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {raError}
          </div>
        {/if}

        <div class="grid gap-3 sm:grid-cols-3">
          <div>
            <label for="ra-date" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Tgl Tiba HO *</label>
            <input
              id="ra-date"
              type="date"
              required
              bind:value={raDate}
              onchange={() => {
                if (returnArriveModalSpj) {
                  raActualDays = calcDaysBetween(
                    returnArriveModalSpj.departDate,
                    raDate,
                    returnArriveModalSpj.estDays || 1
                  );
                }
              }}
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label for="ra-time" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Jam Tiba HO</label>
            <TimePicker24 id="ra-time" bind:value={raTime} />
          </div>
          <div>
            <label for="ra-days" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Total Hari PP</label>
            <input id="ra-days" type="number" min="1" required bind:value={raActualDays} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="ra-km" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Odometer Tiba HO (KM) *</label>
            <input id="ra-km" type="number" min={returnArriveModalSpj.kmReturnDepart ?? returnArriveModalSpj.kmArrival ?? returnArriveModalSpj.kmDepart} required bind:value={raKm} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
          <div>
            <label for="ra-fuel" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Sisa Sounding BBM Akhir (L) *</label>
            <input id="ra-fuel" type="number" min="0" step="0.01" required bind:value={raFuelRemaining} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
        </div>

        <!-- Live Round-Trip Metrics Preview -->
        <div class="grid grid-cols-2 gap-2 rounded-2xl border border-teal-200/80 bg-teal-50/50 p-3.5 text-xs sm:grid-cols-4 dark:border-teal-500/20 dark:bg-teal-500/10">
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Pergi / Pulang</p>
            <p class="font-bold tabular-nums text-slate-900 dark:text-white">
              {formatNumber(liveReturnArrivalPreview.outboundKm)} / {formatNumber(liveReturnArrivalPreview.returnKm)} km
            </p>
          </div>
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Total Jarak PP</p>
            <p class="font-bold tabular-nums text-brand-600 dark:text-brand-400">
              {formatNumber(liveReturnArrivalPreview.totalRoundTripKm)} km
            </p>
          </div>
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">BBM Terpakai</p>
            <p class="font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {formatNumber(liveReturnArrivalPreview.fuelUsedLiter, 2)} L
            </p>
          </div>
          <div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Efisiensi PP</p>
            <p class="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatNumber(liveReturnArrivalPreview.kmPerLiter, 2)} km/L
            </p>
          </div>
        </div>

        <label class="flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3 text-xs dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <input type="checkbox" bind:checked={raAutoAllowances} class="mt-0.5 size-4 rounded border-slate-300 text-emerald-600" />
          <span>
            <strong class="text-slate-800 dark:text-slate-100">Sinkronkan Uang Dinas Crew (PP {raActualDays} hari)</strong>
            <span class="block text-[11px] text-slate-500 dark:text-slate-400">
              Uang Makan Rp 75.000/hr + Uang Saku Rp 50.000/hr untuk Driver{returnArriveModalSpj.assistantDriver ? ' & Asisten' : ''}.
            </span>
          </span>
        </label>

        <div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
          <div class="flex items-center justify-between gap-2">
            <span class="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Navigation class="size-3.5 text-teal-500" /> Titik GPS Tiba HO (RETURN_ARRIVE)
            </span>
            <button
              type="button"
              disabled={locatingRa}
              onclick={() => captureBrowserGps('returnArrive')}
              class="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300"
            >
              {#if locatingRa}<LoaderCircle class="size-3 animate-spin" />{:else}<MapPin class="size-3" />{/if}
              Ambil Koordinat
            </button>
          </div>
          {#if raLat !== null && raLng !== null}
            <p class="mt-1.5 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
              {raLat.toFixed(6)}, {raLng.toFixed(6)} {raAccuracy ? `(±${raAccuracy} m)` : ''}
            </p>
          {/if}
          <div class="mt-2">
            <SpjPointPickerMap
              lat={raLat}
              lng={raLng}
              label="Titik Head Office"
              onPick={(coords) => {
                raLat = coords.lat;
                raLng = coords.lng;
                raAccuracy = null;
              }}
            />
          </div>
        </div>

        <div>
          <label for="ra-photo" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Foto Odometer Tiba HO (Opsional — WebP 1600px)</label>
          <input id="ra-photo" type="file" accept="image/*" onchange={handleRaPhotoChange} class="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          {#if compressingRa}
            <p class="mt-1 text-xs text-brand-500">Mengompresi gambar ke WebP...</p>
          {:else if raPhotoPreview}
            <img src={raPhotoPreview} alt="Pratinjau Odometer Tiba HO" class="mt-2 h-28 rounded-xl object-cover" />
          {/if}
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" disabled={submittingRa} onclick={() => (returnArriveModalSpj = null)} class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">Batal</button>
          <button type="submit" disabled={submittingRa || compressingRa} class="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60">
            {#if submittingRa}<LoaderCircle class="size-4 animate-spin" />{:else}<Home class="size-4" />{/if}
            Simpan Tiba di HO
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- ========================================================== -->
<!-- MODAL 4: KONFIRMASI HAPUS DRAFT SPJ                        -->
<!-- ========================================================== -->
{#if deleteConfirm}
  <div
    transition:fade={{ duration: 150 }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    role="dialog"
    aria-modal="true"
    aria-label="Konfirmasi Hapus SPJ"
  >
    <div
      transition:scale={{ start: 0.96, duration: 160 }}
      class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-start gap-3">
        <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
          <Trash2 class="size-5" />
        </div>
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Hapus {deleteConfirm.spjCode}?
          </h3>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Draft SPJ untuk <strong>{deleteConfirm.customerName}</strong> ({deleteConfirm.destination}) akan dihapus secara permanen.
          </p>
        </div>
      </div>

      <div class="mt-6 flex justify-end gap-2">
        <button
          type="button"
          disabled={deleting}
          onclick={() => (deleteConfirm = null)}
          class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={deleting}
          onclick={executeDelete}
          class="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
        >
          {#if deleting}
            <LoaderCircle class="size-4 animate-spin" />
          {/if}
          Hapus SPJ
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- ========================================================== -->
<!-- MODAL 5: CATAT PENGISIAN BBM (HOME / GO)                   -->
<!-- ========================================================== -->
{#if quickFuelOpen && activeDetail}
  <div
    transition:fade={{ duration: 150 }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    role="dialog"
    aria-modal="true"
    aria-label="Catat Pengisian BBM"
  >
    <div
      transition:scale={{ start: 0.96, duration: 160 }}
      class="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Catat Pengisian BBM — {activeDetail.spjCode}
          </h3>
          <p class="text-xs text-slate-500">Harga rata-rata BBM &amp; biaya SPJ akan disinkronkan otomatis.</p>
        </div>
        <button
          type="button"
          onclick={() => !savingQf && (quickFuelOpen = false)}
          class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Tutup modal BBM"
        >
          <X class="size-5" />
        </button>
      </div>

      <form onsubmit={handleSaveQuickFuel} class="space-y-4 p-6">
        {#if qfError}
          <div class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {qfError}
          </div>
        {/if}

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="qf-date" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Tanggal Isi</label>
            <input id="qf-date" type="date" required bind:value={qfDate} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
          <div>
            <label for="qf-cat" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Kategori</label>
            <select id="qf-cat" bind:value={qfCategory} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <option value="HOME">HOME (Sebelum Berangkat)</option>
              <option value="GO">GO (Di Perjalanan)</option>
            </select>
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-3">
          <div>
            <label for="qf-type" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Jenis BBM</label>
            <select id="qf-type" bind:value={qfType} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              {#each fuelTypes as ft (ft)}
                <option value={ft}>{ft}</option>
              {/each}
            </select>
          </div>
          <div>
            <label for="qf-liters" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Liter *</label>
            <input id="qf-liters" type="number" min="0.01" step="0.01" required bind:value={qfLiters} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
          <div>
            <label for="qf-price" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Harga/L (Rp) *</label>
            <input id="qf-price" type="number" min="100" step="50" required bind:value={qfPrice} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
        </div>

        <div class="flex items-center justify-between rounded-2xl bg-amber-50/70 px-4 py-3 text-xs dark:bg-amber-500/10">
          <span class="font-medium text-amber-800 dark:text-amber-300">Total Biaya Pengisian</span>
          <span class="text-base font-bold tabular-nums text-amber-700 dark:text-amber-300">{formatRupiah(qfTotalRp)}</span>
        </div>

        <div>
          <label for="qf-photo" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Foto Struk SPBU (Opsional — WebP 1600px)</label>
          <input id="qf-photo" type="file" accept="image/*" onchange={handleQfPhotoChange} class="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
          {#if qfPhotoPreview}
            <img src={qfPhotoPreview} alt="Pratinjau Struk BBM" class="mt-2 h-24 rounded-xl object-cover" />
          {/if}
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" disabled={savingQf} onclick={() => (quickFuelOpen = false)} class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">Batal</button>
          <button type="submit" disabled={savingQf || compressingQf} class="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-60">
            {#if savingQf}<LoaderCircle class="size-4 animate-spin" />{:else}<Fuel class="size-4" />{/if}
            Simpan BBM
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- ========================================================== -->
<!-- MODAL 6: CATAT BIAYA PERJALANAN (5 KOLOM FORM DINAS)       -->
<!-- ========================================================== -->
{#if quickExpOpen && activeDetail}
  <div
    transition:fade={{ duration: 150 }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    role="dialog"
    aria-modal="true"
    aria-label="Catat Biaya Perjalanan"
  >
    <div
      transition:scale={{ start: 0.96, duration: 160 }}
      class="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Catat Biaya Jalan — {activeDetail.spjCode}
          </h3>
          <p class="text-xs text-slate-500">Masuk ke 5 kolom akuntansi Form Dinas (Transportasi, Hotel, Makan, Lain-lain, Uang Saku).</p>
        </div>
        <button type="button" onclick={() => !savingQe && (quickExpOpen = false)} class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Tutup modal biaya">
          <X class="size-5" />
        </button>
      </div>

      <form onsubmit={handleSaveQuickExpense} class="space-y-4 p-6">
        {#if qeError}
          <div class="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
            {qeError}
          </div>
        {/if}

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="qe-date" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Tanggal Biaya</label>
            <input id="qe-date" type="date" required bind:value={qeDate} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
          <div>
            <label for="qe-group" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Kolom Form Dinas</label>
            <select id="qe-group" bind:value={qeGroup} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <option value="LAIN_LAIN">LAIN-LAIN (Tol, Ferry, Parkir, Tambal Ban, Bongkar)</option>
              <option value="TRANSPORTASI">TRANSPORTASI</option>
              <option value="HOTEL">HOTEL / PENGINAPAN</option>
              <option value="MAKAN">MAKAN</option>
              <option value="UANG_SAKU">UANG SAKU</option>
            </select>
          </div>
        </div>

        <div>
          <label for="qe-desc" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Keterangan Biaya *</label>
          <input id="qe-desc" type="text" required bind:value={qeDescription} placeholder="Contoh: Tiket penyeberangan ferry / e-Toll / cuci truk" class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="qe-receipt" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">No. Struk / Nota (Opsional)</label>
            <input id="qe-receipt" type="text" bind:value={qeReceiptNumber} placeholder="INV-001" class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
          <div>
            <label for="qe-amount" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Nominal (Rp) *</label>
            <input id="qe-amount" type="number" min="1" step="500" required bind:value={qeAmount} class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" disabled={savingQe} onclick={() => (quickExpOpen = false)} class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">Batal</button>
          <button type="submit" disabled={savingQe} class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
            {#if savingQe}<LoaderCircle class="size-4 animate-spin" />{:else}<Save class="size-4" />{/if}
            Simpan Biaya
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- ========================================================== -->
<!-- MODAL 7: APPROVE & TUTUP SPJ (VERIFIED -> CLOSED ATOMIK)   -->
<!-- ========================================================== -->
{#if approveModalSpj}
  <div
    transition:fade={{ duration: 150 }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    role="dialog"
    aria-modal="true"
    aria-label="Approve dan Tutup SPJ"
  >
    <div
      transition:scale={{ start: 0.96, duration: 160 }}
      class="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="flex items-start gap-3">
        <div class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
          <Lock class="size-5" />
        </div>
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Approve &amp; Tutup {approveModalSpj.spjCode}?
          </h3>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Menutup SPJ bersifat <strong>permanen (CLOSED)</strong> dan secara atomik memperbarui Master Kendaraan ({approveModalSpj.vehicle?.plateNumber}):
          </p>
        </div>
      </div>

      <div class="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3 text-xs dark:border-emerald-500/20 dark:bg-emerald-500/10">
        <div>
          <p class="text-[11px] text-slate-500">Odometer Baru</p>
          <p class="font-bold tabular-nums text-slate-900 dark:text-white">{formatNumber(approveModalSpj.kmArrival ?? approveModalSpj.kmDepart)} km</p>
        </div>
        <div>
          <p class="text-[11px] text-slate-500">Stok BBM Baru</p>
          <p class="font-bold tabular-nums text-slate-900 dark:text-white">{formatNumber(approveModalSpj.fuelStockRemaining ?? 0, 2)} L</p>
        </div>
        <div>
          <p class="text-[11px] text-slate-500">Harga Avg BBM</p>
          <p class="font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{formatRupiah(approveModalSpj.fuelAvgPrice)}/L</p>
        </div>
      </div>

      <form onsubmit={handleApproveAndCloseSpj} class="mt-4 space-y-4">
        <div>
          <label for="app-notes" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">Catatan Penutupan (Opsional)</label>
          <textarea id="app-notes" rows="2" bind:value={approveNotes} placeholder="Catatan persetujuan settlement..." class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"></textarea>
        </div>
        <div class="flex justify-end gap-2">
          <button type="button" disabled={approvingSpj} onclick={() => (approveModalSpj = null)} class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">Batal</button>
          <button type="submit" disabled={approvingSpj} class="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
            {#if approvingSpj}<LoaderCircle class="size-4 animate-spin" />{:else}<Lock class="size-4" />{/if}
            Approve &amp; Kunci SPJ
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- Zoomable Receipt & Odometer Lightbox (PRD 2.3) -->
<ReceiptZoomModal
  bind:open={zoomOpen}
  imageUrl={resolveMediaUrl(zoomUrl)}
  title={zoomTitle}
  subtitle={zoomSubtitle}
/>
