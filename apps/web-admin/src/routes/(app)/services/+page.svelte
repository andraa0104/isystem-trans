<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, fly, scale } from 'svelte/transition';
  import { auth } from '#lib/stores/auth.svelte';
  import { compressReceiptImage } from '#lib/utils/image-compression';
  import type { EngineType } from '#lib/utils/maintenance-rules';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import ReceiptZoomModal from '#lib/components/ui/ReceiptZoomModal.svelte';
  import {
    Wrench,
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
    Gauge,
    Wallet,
    Building2,
    Hash,
    User,
    Lock,
    Sparkles,
    Check,
    ArrowUpRight,
    Image as ImageIcon,
    ShieldAlert,
    Clock,
    ClipboardCheck,
    Cpu,
    Activity,
    TrendingUp
  } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
  const SERVER_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');

  const QUICK_SERVICE_TAGS = [
    'Ganti Oli Mesin & Filter',
    'Filter Solar / Udara',
    'Kampas Rem & Tromol',
    'Servis Ban / Spooring',
    'Kopling & Transmisi',
    'Aki & Kelistrikan'
  ];

  const COMMON_PARTS = [
    'Oli Mesin',
    'Filter Oli',
    'Filter Solar',
    'Filter Bensin',
    'Water Separator',
    'Filter Udara',
    'Busi & Pengapian',
    'Throttle Body / Tune-Up',
    'Kampas Rem Depan',
    'Kampas Rem Belakang',
    'Tromol Rem',
    'Air Dryer / Rem Angin',
    'Ban',
    'Spooring & Balancing',
    'Greasing Chassis & Bearing',
    'Kampas Kopling',
    'Oli Transmisi',
    'Oli Gardan',
    'Aki / Baterai',
    'Alternator / Dinamo',
    'Air Radiator / Coolant',
    'Van Belt / Fan Belt',
    'Shockbreaker',
    'Bearing Roda',
    'Injector / Nozzle',
    'Hidrolik Wingbox',
    'Lampu & Kelistrikan'
  ];

  type TabKey = 'logs' | 'fleet' | 'recommendations';
  type PartAction = 'GANTI' | 'PERBAIKI';
  type RecPriority = 'URGENT' | 'SOON' | 'OK';

  interface ServicePartItem {
    name: string;
    action: PartAction;
  }

  interface VehicleOption {
    id: number;
    vehicleCode: string;
    plateNumber: string;
    vehicleType: string;
    brand: string | null;
    model: string | null;
    engineType: EngineType;
    currentKm: number;
    isActive: boolean;
  }

  interface DriverOption {
    id: number;
    nik: string;
    name: string;
    position: string;
  }

  interface SpjOption {
    id: number;
    spjCode: string;
    destination: string;
    status: string;
    vehicleId: number;
    driverId: number;
  }

  interface ServiceRow {
    id: number;
    spjId: number | null;
    vehicleId: number;
    driverId: number | null;
    serviceDate: string;
    odometerKm: number | null;
    description: string;
    replacedParts?: ServicePartItem[];
    workshopName: string | null;
    invoiceNumber: string | null;
    amountRp: number;
    invoicePhotoUrl: string | null;
    createdAt: string;
    vehicle: {
      id: number;
      vehicleCode: string;
      plateNumber: string;
      vehicleType: string;
      brand: string | null;
      model: string | null;
      engineType: EngineType;
      currentKm: number;
    };
    driver: { id: number; nik: string; name: string; position: string } | null;
    spj: { id: number; spjCode: string; destination: string; status: string } | null;
    creator: { id: number; name: string; username: string };
    isInTrip: boolean;
    isLockedByClosedSpj: boolean;
  }

  // Active Tab
  let activeTab = $state<TabKey>('logs');

  // Data States
  let services = $state<ServiceRow[]>([]);
  let vehicles = $state<VehicleOption[]>([]);
  let drivers = $state<DriverOption[]>([]);
  let openSpjs = $state<SpjOption[]>([]);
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
    }, 3600);
  }

  // Filter & Search States (Tab 1)
  let query = $state('');
  let contextFilter = $state<'ALL' | 'ROUTINE' | 'IN_TRIP'>('ALL');
  let vehicleFilter = $state<string>('ALL');

  // KPI Metrics (Svelte 5 $derived)
  const totalServiceRecords = $derived(services.length);
  const totalServiceSpendRp = $derived(
    services.reduce((sum, s) => sum + (Number(s.amountRp) || 0), 0)
  );
  const currentMonthSpendRp = $derived.by(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return services
      .filter((s) => s.serviceDate.startsWith(ym))
      .reduce((sum, s) => sum + (Number(s.amountRp) || 0), 0);
  });
  const inTripServicesCount = $derived(services.filter((s) => s.isInTrip).length);

  const filteredServices = $derived(
    services.filter((s) => {
      const matchCtx =
        contextFilter === 'ALL' ||
        (contextFilter === 'IN_TRIP' ? s.isInTrip : !s.isInTrip);
      const matchVeh = vehicleFilter === 'ALL' || String(s.vehicleId) === vehicleFilter;
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        s.vehicle.plateNumber.toLowerCase().includes(q) ||
        s.vehicle.vehicleCode.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (s.replacedParts?.some((p) => p.name.toLowerCase().includes(q)) ?? false) ||
        (s.workshopName?.toLowerCase().includes(q) ?? false) ||
        (s.invoiceNumber?.toLowerCase().includes(q) ?? false) ||
        (s.spj?.spjCode.toLowerCase().includes(q) ?? false);
      return matchCtx && matchVeh && matchQuery;
    })
  );

  // Per-Vehicle Maintenance Summary (Tab 2)
  const fleetMaintenanceSummary = $derived(
    vehicles.map((v) => {
      const unitLogs = services.filter((s) => s.vehicleId === v.id);
      const totalSpend = unitLogs.reduce((sum, s) => sum + s.amountRp, 0);
      const latest = unitLogs[0] ?? null;
      const lastServiceKm = latest?.odometerKm ?? null;
      const kmSinceLastService =
        lastServiceKm !== null ? Math.max(0, v.currentKm - lastServiceKm) : null;

      return {
        vehicle: v,
        serviceCount: unitLogs.length,
        totalSpend,
        latest,
        lastServiceKm,
        kmSinceLastService
      };
    })
  );

  // Tab 3: Rekomendasi Perawatan AI (Python Hybrid Predictive Maintenance Engine)
  interface AiRuleInfo {
    id: string;
    label: string;
    partSuggestion: string;
    category: string;
    intervalKm: number;
    oemBaseKm: number;
    intervalDays: number;
    impactNote: string;
    oemSpecNote: string;
  }

  interface AiComponentItem {
    rule: AiRuleInfo;
    priority: RecPriority;
    reason: string;
    bayesianNote: string | null;
    lastDate: string | null;
    lastKm: number | null;
    lastAction: 'GANTI' | 'PERBAIKI' | 'NONE';
    matchConfidence: number;
    kmSince: number | null;
    daysSince: number | null;
    remainingKm: number;
    predictedDaysLeft: number;
    predictedServiceDate: string;
    failureRiskPercent: number;
    progressPercent: number;
    estimatedCostRp: number | null;
    historyCount: number;
  }

  interface AiVehicleRecommendation {
    vehicle: {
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
      isActive: boolean;
    };
    profile: {
      vehicleClass: string;
      vehicleClassLabel: string;
      engineType: EngineType;
      engineLabel: string;
      isEuro4CommonRail: boolean;
      matchedOemId: string | null;
      matchedOemName: string;
      oemMatchConfidence: number;
      oemSummaryNote: string;
      profileSummary: string;
      mechanicalAgeYears: number | null;
      ownershipYears: number | null;
      ageDegradationFactor: number;
      avgKmPerDay: number;
      velocitySource: string;
    };
    healthScore: number;
    overallStatus: RecPriority;
    urgentCount: number;
    soonCount: number;
    totalServiceCount: number;
    aiSummary: string;
    anomalies: string[];
    items: AiComponentItem[];
  }

  interface AiRecommendationsPayload {
    engine: {
      name: string;
      language: string;
      version: string;
      methods: string[];
      generatedAt: string;
    };
    summary: {
      totalActiveUnits: number;
      urgentUnits: number;
      soonUnits: number;
      okUnits: number;
      averageHealthScore: number;
      totalAnomalies: number;
    };
    recommendations: AiVehicleRecommendation[];
  }

  let recPriorityFilter = $state<'ALL' | RecPriority>('ALL');
  let recVehicleFilter = $state<string>('ALL');
  let aiPayload = $state<AiRecommendationsPayload | null>(null);
  let aiLoading = $state(false);
  let aiError = $state('');
  let selectedRecParts = $state<Record<number, string[]>>({});

  function toggleRecPart(vehicleId: number, partSuggestion: string) {
    const current = selectedRecParts[vehicleId] ?? [];
    const exists = current.includes(partSuggestion);
    const next = exists
      ? current.filter((p) => p !== partSuggestion)
      : [...current, partSuggestion];
    selectedRecParts = { ...selectedRecParts, [vehicleId]: next };
  }

  function clearRecParts(vehicleId: number) {
    if (!selectedRecParts[vehicleId]?.length) return;
    selectedRecParts = { ...selectedRecParts, [vehicleId]: [] };
  }

  const maintenanceRecommendations = $derived(aiPayload?.recommendations ?? []);

  const recUrgentUnitsCount = $derived(
    aiPayload?.summary.urgentUnits ??
      maintenanceRecommendations.filter((r) => r.overallStatus === 'URGENT').length
  );
  const recSoonUnitsCount = $derived(
    aiPayload?.summary.soonUnits ??
      maintenanceRecommendations.filter((r) => r.overallStatus === 'SOON').length
  );
  const recOkUnitsCount = $derived(
    aiPayload?.summary.okUnits ??
      maintenanceRecommendations.filter((r) => r.overallStatus === 'OK').length
  );
  const recAvgHealthScore = $derived(aiPayload?.summary.averageHealthScore ?? 100);
  const recTotalAnomalies = $derived(aiPayload?.summary.totalAnomalies ?? 0);

  const filteredRecommendations = $derived(
    maintenanceRecommendations.filter((r) => {
      const matchPriority = recPriorityFilter === 'ALL' || r.overallStatus === recPriorityFilter;
      const matchVeh = recVehicleFilter === 'ALL' || String(r.vehicle.id) === recVehicleFilter;
      return matchPriority && matchVeh;
    })
  );

  // Modal Tambah / Edit Service
  let serviceModalOpen = $state(false);
  let editingServiceId = $state<number | null>(null);
  let formMode = $state<'ROUTINE' | 'IN_TRIP'>('ROUTINE');
  let formSpjId = $state<string>('');
  let formVehicleId = $state<number>(0);
  let formDriverId = $state<string>('');
  let formDate = $state(new Date().toISOString().slice(0, 10));
  let formOdometerKm = $state<string>('');
  let formWorkshop = $state('');
  let formInvoiceNo = $state('');
  let formAmountRp = $state<number>(0);
  let formDescription = $state('');
  let formParts = $state<ServicePartItem[]>([]);
  let partDraftName = $state('');
  let partDraftAction = $state<PartAction>('GANTI');

  // Dual-Layer Image Compression State
  let existingPhotoUrl = $state<string | null>(null);
  let removeExistingPhoto = $state(false);
  let compressedFile = $state<File | null>(null);
  let localPreviewUrl = $state<string | null>(null);
  let compressionInfo = $state<{
    originalKB: number;
    compressedKB: number;
    savings: number;
  } | null>(null);
  let compressingPhoto = $state(false);

  let formError = $state('');
  let savingService = $state(false);

  // Delete Confirmation Modal
  let deleteConfirm = $state<{
    id: number;
    title: string;
    subtitle: string;
  } | null>(null);
  let deleting = $state(false);

  // Zoomable Lightbox (ReceiptZoomModal.svelte)
  let lightboxOpen = $state(false);
  let lightboxUrl = $state('');
  let lightboxTitle = $state('');
  let lightboxSubtitle = $state('');

  const selectedModalVehicle = $derived(
    vehicles.find((v) => v.id === Number(formVehicleId)) ?? null
  );
  const selectedModalSpj = $derived(
    openSpjs.find((s) => String(s.id) === formSpjId) ?? null
  );

  function resolvePhotoUrl(url: string | null) {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
      return url;
    }
    return `${SERVER_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  function openLightbox(url: string | null, title: string, subtitle = '') {
    if (!url) return;
    lightboxUrl = url;
    lightboxTitle = title;
    lightboxSubtitle = subtitle;
    lightboxOpen = true;
  }

  function formatRupiah(amount: number) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(Number.isFinite(amount) ? amount : 0);
  }

  function formatNumber(val: number) {
    return new Intl.NumberFormat('id-ID').format(Number.isFinite(val) ? val : 0);
  }

  function formatDate(d: string | null | undefined) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function cleanupPreviewBlob() {
    if (localPreviewUrl && localPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    localPreviewUrl = null;
    compressedFile = null;
    compressionInfo = null;
  }

  async function loadAiRecommendations() {
    aiLoading = true;
    aiError = '';
    try {
      const res = await fetch(`${API_BASE}/services/recommendations`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? `Engine Python AI gagal merespons (${res.status})`);
      }
      aiPayload = await res.json();
    } catch (err) {
      aiError =
        err instanceof Error
          ? err.message
          : 'Gagal menjalankan analisis AI Python rekomendasi perawatan.';
    } finally {
      aiLoading = false;
    }
  }

  async function loadAll() {
    loading = true;
    error = '';
    try {
      const headers = { Authorization: `Bearer ${auth.token}` };
      const [sRes, oRes, aiRes] = await Promise.all([
        fetch(`${API_BASE}/services`, { headers }),
        fetch(`${API_BASE}/services/options`, { headers }),
        fetch(`${API_BASE}/services/recommendations`, { headers }).catch(() => null)
      ]);

      if (!sRes.ok) {
        const body = await sRes.json().catch(() => ({}));
        throw new Error(body.message ?? `Gagal memuat riwayat service (${sRes.status})`);
      }

      services = await sRes.json();
      if (oRes.ok) {
        const opts = await oRes.json();
        vehicles = opts.vehicles ?? [];
        drivers = opts.drivers ?? [];
        openSpjs = opts.openSpjs ?? [];
      }
      if (aiRes && aiRes.ok) {
        aiPayload = await aiRes.json();
        aiError = '';
      } else if (aiRes) {
        const body = await aiRes.json().catch(() => ({}));
        aiError = body.message ?? `Gagal memuat analisis Python AI (${aiRes.status})`;
      }
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal terhubung ke server API.';
    } finally {
      loading = false;
    }
  }

  function addPartItem() {
    const clean = partDraftName.trim();
    if (!clean) return;
    const exists = formParts.some(
      (p) => p.name.toLowerCase() === clean.toLowerCase() && p.action === partDraftAction
    );
    if (!exists) {
      formParts = [...formParts, { name: clean, action: partDraftAction }];
    }
    partDraftName = '';
  }

  function removePartItem(idx: number) {
    formParts = formParts.filter((_, i) => i !== idx);
  }

  function openCreateService(
    preselectedVehicleId?: number,
    prefillParts?: string | string[]
  ) {
    cleanupPreviewBlob();
    editingServiceId = null;
    formMode = 'ROUTINE';
    formSpjId = '';
    const defaultVeh =
      vehicles.find((v) => v.id === preselectedVehicleId) ??
      vehicles.find((v) => v.isActive) ??
      vehicles[0];
    formVehicleId = defaultVeh?.id ?? 0;
    formOdometerKm = defaultVeh ? String(defaultVeh.currentKm) : '';
    formDriverId = '';
    formDate = new Date().toISOString().slice(0, 10);
    formWorkshop = '';
    formInvoiceNo = '';
    formAmountRp = 0;

    const partsList = Array.isArray(prefillParts)
      ? Array.from(new Set(prefillParts.map((p) => p.trim()).filter(Boolean)))
      : prefillParts?.trim()
        ? [prefillParts.trim()]
        : [];

    formDescription =
      partsList.length > 1
        ? `Perawatan rutin (${partsList.length} item dlm 1 nota): ${partsList.join(', ')}`
        : partsList.length === 1
          ? `Perawatan rutin: ${partsList[0]}`
          : '';
    formParts = partsList.map((name) => ({ name, action: 'GANTI' }));
    partDraftName = '';
    partDraftAction = 'GANTI';
    existingPhotoUrl = null;
    removeExistingPhoto = false;
    formError = '';
    serviceModalOpen = true;
  }

  function openEditService(s: ServiceRow) {
    cleanupPreviewBlob();
    editingServiceId = s.id;
    formMode = s.spjId ? 'IN_TRIP' : 'ROUTINE';
    formSpjId = s.spjId ? String(s.spjId) : '';
    formVehicleId = s.vehicleId;
    formDriverId = s.driverId ? String(s.driverId) : '';
    formDate = new Date(s.serviceDate).toISOString().slice(0, 10);
    formOdometerKm = s.odometerKm !== null ? String(s.odometerKm) : '';
    formWorkshop = s.workshopName ?? '';
    formInvoiceNo = s.invoiceNumber ?? '';
    formAmountRp = s.amountRp;
    formDescription = s.description;
    formParts = Array.isArray(s.replacedParts)
      ? s.replacedParts.map((p) => ({ name: p.name, action: p.action }))
      : [];
    partDraftName = '';
    partDraftAction = 'GANTI';
    existingPhotoUrl = s.invoicePhotoUrl;
    removeExistingPhoto = false;
    formError = '';
    serviceModalOpen = true;
  }

  function onVehicleSelectChange(newVehicleId: number) {
    formVehicleId = newVehicleId;
    if (editingServiceId === null) {
      const veh = vehicles.find((v) => v.id === newVehicleId);
      if (veh) formOdometerKm = String(veh.currentKm);
    }
  }

  function onSpjSelectChange(spjIdStr: string) {
    formSpjId = spjIdStr;
    const spj = openSpjs.find((s) => String(s.id) === spjIdStr);
    if (spj) {
      formVehicleId = spj.vehicleId;
      formDriverId = String(spj.driverId);
      const veh = vehicles.find((v) => v.id === spj.vehicleId);
      if (veh && !formOdometerKm) {
        formOdometerKm = String(veh.currentKm);
      }
    }
  }

  function appendQuickTag(tag: string) {
    if (!formDescription.trim()) {
      formDescription = tag;
    } else if (!formDescription.toLowerCase().includes(tag.toLowerCase())) {
      formDescription = `${formDescription.trim()}, ${tag}`;
    }
  }

  async function handleFileChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const raw = input.files?.[0];
    if (!raw) return;

    formError = '';
    compressingPhoto = true;
    try {
      cleanupPreviewBlob();
      const result = await compressReceiptImage(raw);
      compressedFile = result.file;
      localPreviewUrl = result.previewUrl;
      compressionInfo = {
        originalKB: result.originalSizeKB,
        compressedKB: result.compressedSizeKB,
        savings: result.savingsPercent
      };
      removeExistingPhoto = false;
    } catch {
      formError = 'Gagal memproses gambar invoice. Pastikan format file adalah JPG/PNG/WebP.';
    } finally {
      compressingPhoto = false;
      input.value = '';
    }
  }

  async function handleSaveService(e: SubmitEvent) {
    e.preventDefault();
    formError = '';

    if (!formVehicleId) {
      formError = 'Unit kendaraan wajib dipilih.';
      return;
    }
    if (formMode === 'IN_TRIP' && !formSpjId) {
      formError = 'Pilih dokumen SPJ aktif untuk service dalam perjalanan.';
      return;
    }
    if (partDraftName.trim()) {
      addPartItem();
    }
    const autoDesc =
      formDescription.trim() ||
      formParts
        .map((p) => `${p.action === 'GANTI' ? 'Ganti' : 'Perbaiki'} ${p.name}`)
        .join(', ');
    if (!autoDesc) {
      formError = 'Isi minimal satu part yang diganti/diperbaiki atau deskripsi pekerjaan.';
      return;
    }
    if (Number(formAmountRp) < 0) {
      formError = 'Biaya service tidak boleh negatif.';
      return;
    }

    savingService = true;
    try {
      const fd = new FormData();
      fd.append('vehicleId', String(formVehicleId));
      fd.append('spjId', formMode === 'IN_TRIP' && formSpjId ? formSpjId : '');
      fd.append('driverId', formDriverId || '');
      fd.append('serviceDate', formDate);
      fd.append('odometerKm', String(formOdometerKm).trim() ? String(Math.round(Number(formOdometerKm))) : '');
      fd.append('description', autoDesc);
      fd.append('replacedParts', JSON.stringify(formParts));
      fd.append('workshopName', formWorkshop.trim());
      fd.append('invoiceNumber', formInvoiceNo.trim());
      fd.append('amountRp', String(Number(formAmountRp) || 0));

      if (editingServiceId !== null && removeExistingPhoto && !compressedFile) {
        fd.append('removePhoto', 'true');
      }
      if (compressedFile) {
        fd.append('invoicePhoto', compressedFile);
      }

      const url =
        editingServiceId === null
          ? `${API_BASE}/services`
          : `${API_BASE}/services/${editingServiceId}`;
      const method = editingServiceId === null ? 'POST' : 'PATCH';

      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${auth.token}`
        },
        body: fd
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal menyimpan riwayat service.');
      }

      const isCreate = editingServiceId === null;
      serviceModalOpen = false;
      cleanupPreviewBlob();
      await loadAll();
      showToast(
        isCreate
          ? 'Catatan service kendaraan berhasil disimpan.'
          : 'Data riwayat service berhasil diperbarui.'
      );
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.';
    } finally {
      savingService = false;
    }
  }

  async function executeDelete() {
    if (!deleteConfirm) return;
    deleting = true;
    try {
      const res = await fetch(`${API_BASE}/services/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${auth.token}` }
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Gagal menghapus riwayat service.');
      }

      deleteConfirm = null;
      await loadAll();
      showToast('Riwayat service kendaraan berhasil dihapus.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus riwayat service.', 'error');
      deleteConfirm = null;
    } finally {
      deleting = false;
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (lightboxOpen) return;
    if (deleteConfirm && !deleting) deleteConfirm = null;
    else if (serviceModalOpen && !savingService) serviceModalOpen = false;
  }

  onMount(loadAll);
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<svelte:head><title>Riwayat Service — isystem trans</title></svelte:head>

<!-- PRD Zoomable Receipt Lightbox (1x / 2x / 3x Zoom & Pan) -->
<ReceiptZoomModal
  bind:open={lightboxOpen}
  imageUrl={lightboxUrl}
  title={lightboxTitle}
  subtitle={lightboxSubtitle}
/>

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
  <!-- Modern Hero Header + Segmented Pill Tabs (Seragam dengan Halaman Lain) -->
  <div class="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <!-- Ambient Decorative Mesh (Cyan-Sky Operasional Accent) -->
    <div class="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-cyan-500/10 blur-3xl dark:bg-cyan-500/15"></div>
    <div class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/15"></div>

    <div class="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
      <div class="flex items-start gap-4">
        <div
          class="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-600 text-white shadow-[0_8px_20px_-4px_rgba(14,165,233,0.55),inset_0_1px_1px_rgba(255,255,255,0.45)]"
        >
          <Wrench class="size-6" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Riwayat Service Kendaraan
            </h2>
            <span class="hidden rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 sm:inline-flex dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
              WebP Invoice &amp; Integrasi SPJ
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Pencatatan perawatan rutin bengkel maupun perbaikan darurat selama perjalanan SPJ (terintegrasi otomatis ke Form Dinas).
          </p>
        </div>
      </div>

      <!-- Primary Actions -->
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          onclick={loadAll}
          disabled={loading}
          title="Muat ulang riwayat service"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>

        {#if auth.can('service_history', 'create')}
          <button
            onclick={() => openCreateService()}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <Plus class="size-4" /> Catat Service
          </button>
        {/if}
      </div>
    </div>

    <!-- Segmented Tab Bar -->
    <div class="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800/80">
      <div
        role="tablist"
        aria-label="Tab Log Riwayat Service dan Rekap Armada"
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
          <Wrench class="size-4" />
          <span>Log Riwayat Service</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'logs'
                ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {totalServiceRecords}
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'fleet'}
          onclick={() => (activeTab = 'fleet')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'fleet'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Truck class="size-4" />
          <span>Rekap Perawatan per Armada</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'fleet'
                ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {vehicles.length} unit
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'recommendations'}
          onclick={() => (activeTab = 'recommendations')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'recommendations'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <ClipboardCheck class="size-4" />
          <span>Rekomendasi Perawatan</span>
          {#if recUrgentUnitsCount > 0}
            <span
              class="rounded-full px-2 py-0.5 text-xs font-bold
                {activeTab === 'recommendations'
                  ? 'bg-rose-100 text-rose-700 dark:bg-white/20 dark:text-white'
                  : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'}"
            >
              {recUrgentUnitsCount} segera
            </span>
          {/if}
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

  <!-- ========================================================= -->
  <!-- TAB 1: LOG RIWAYAT SERVICE KENDARAAN                      -->
  <!-- ========================================================= -->
  {#if activeTab === 'logs'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      <!-- 4 KPI Bento Cards (PRD NumberTicker) -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Catatan Service</p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                <NumberTicker value={totalServiceRecords} suffix=" kali" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <Wrench class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Biaya Service Bulan Ini</p>
              <p class="mt-1 text-2xl font-bold text-brand-600 dark:text-brand-400">
                <NumberTicker value={Math.round(currentMonthSpendRp)} prefix="Rp " />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <Calendar class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Akumulasi Biaya</p>
              <p class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400">
                <NumberTicker value={Math.round(totalServiceSpendRp)} prefix="Rp " />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
              <Wallet class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Service Dalam Trip SPJ</p>
              <p class="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                <NumberTicker value={inTripServicesCount} suffix=" catatan" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <FileText class="size-5" />
            </div>
          </div>
        </div>
      </div>

      <!-- Static Dense Operational Table Card (PRD 2.2) -->
      <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <!-- Filter & Search Toolbar -->
        <div class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div class="flex flex-wrap items-center gap-1.5">
            {#each [
              { key: 'ALL', label: 'Semua Service' },
              { key: 'ROUTINE', label: 'Rutin / Bengkel' },
              { key: 'IN_TRIP', label: 'Dalam Trip SPJ' }
            ] as const as f (f.key)}
              <button
                onclick={() => (contextFilter = f.key)}
                class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                  {contextFilter === f.key
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
              >
                {f.label}
              </button>
            {/each}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select
              bind:value={vehicleFilter}
              aria-label="Filter kendaraan"
              class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
            >
              <option value="ALL">Semua Armada ({vehicles.length})</option>
              {#each vehicles as v (v.id)}
                <option value={String(v.id)}>{v.plateNumber} — {v.vehicleCode}</option>
              {/each}
            </select>

            <div class="relative flex-1 sm:flex-initial">
              <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                bind:value={query}
                placeholder="Cari plat, deskripsi, bengkel, invoice..."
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

        <!-- Static Dense Table -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th class="px-5 py-3.5">Tanggal &amp; Armada</th>
                <th class="px-4 py-3.5">Odometer</th>
                <th class="px-4 py-3.5">Deskripsi Pekerjaan</th>
                <th class="px-4 py-3.5">Bengkel &amp; Invoice</th>
                <th class="px-4 py-3.5">Konteks / SPJ</th>
                <th class="px-4 py-3.5 text-right">Biaya Service</th>
                <th class="px-4 py-3.5 text-center">Nota</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr>
                  <td colspan="8" class="px-4 py-16 text-center text-slate-400">
                    <LoaderCircle class="mx-auto mb-2.5 size-7 animate-spin text-sky-500" />
                    <p class="text-sm font-medium">Memuat riwayat service kendaraan...</p>
                  </td>
                </tr>
              {:else if filteredServices.length === 0}
                <tr>
                  <td colspan="8" class="px-4 py-16 text-center">
                    <div class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <Inbox class="size-6" />
                    </div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Belum ada riwayat service tercatat
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      Klik tombol "+ Catat Service" untuk mendokumentasikan perawatan atau perbaikan armada.
                    </p>
                  </td>
                </tr>
              {:else}
                {#each filteredServices as s (s.id)}
                  <tr class="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <!-- Date + Vehicle Plate -->
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <p class="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {formatDate(s.serviceDate)}
                      </p>
                      <div class="mt-1 flex items-center gap-1.5">
                        <span class="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15">
                          {s.vehicle.plateNumber}
                        </span>
                        <span class="font-mono text-[11px] text-slate-400">{s.vehicle.vehicleCode}</span>
                      </div>
                    </td>

                    <!-- Odometer -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      {#if s.odometerKm !== null}
                        <span class="inline-flex items-center gap-1.5 font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                          <Gauge class="size-3.5 text-slate-400" />
                          {formatNumber(s.odometerKm)} km
                        </span>
                      {:else}
                        <span class="text-xs text-slate-400">—</span>
                      {/if}
                    </td>

                    <!-- Description + Parts + Driver -->
                    <td class="px-4 py-3.5">
                      <p class="max-w-xs font-medium text-slate-900 dark:text-slate-100">
                        {s.description}
                      </p>
                      {#if s.replacedParts && s.replacedParts.length > 0}
                        <div class="mt-1.5 flex max-w-xs flex-wrap gap-1">
                          {#each s.replacedParts as part, idx (`${part.name}-${idx}`)}
                            <span
                              class="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold
                                {part.action === 'GANTI'
                                  ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
                                  : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'}"
                            >
                              <span class="opacity-70">{part.action === 'GANTI' ? 'Ganti' : 'Perbaiki'}:</span>
                              {part.name}
                            </span>
                          {/each}
                        </div>
                      {/if}
                      {#if s.driver}
                        <p class="mt-1 text-xs text-slate-400">
                          PIC Crew: {s.driver.name} ({s.driver.nik})
                        </p>
                      {/if}
                    </td>

                    <!-- Workshop & Invoice -->
                    <td class="px-4 py-3.5">
                      <p class="font-medium text-slate-700 dark:text-slate-200">
                        {s.workshopName || '—'}
                      </p>
                      {#if s.invoiceNumber}
                        <p class="font-mono text-xs text-slate-400">Inv: {s.invoiceNumber}</p>
                      {/if}
                    </td>

                    <!-- Context / SPJ Link -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      {#if s.spj}
                        <a
                          href="/settlements?spjId={s.spj.id}"
                          title="Masuk ke kolom LAIN-LAIN Form Dinas {s.spj.spjCode}"
                          class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                        >
                          {#if s.isLockedByClosedSpj}
                            <Lock class="size-3" />
                          {:else}
                            <FileText class="size-3" />
                          {/if}
                          <span>{s.spj.spjCode}</span>
                        </a>
                      {:else}
                        <span class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          Rutin / Bengkel
                        </span>
                      {/if}
                    </td>

                    <!-- Amount -->
                    <td class="px-4 py-3.5 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap dark:text-white">
                      {formatRupiah(s.amountRp)}
                    </td>

                    <!-- Invoice Photo Zoom -->
                    <td class="px-4 py-3.5 text-center whitespace-nowrap">
                      {#if s.invoicePhotoUrl}
                        <button
                          type="button"
                          title="Perbesar foto invoice (1x / 2x / 3x)"
                          onclick={() =>
                            openLightbox(
                              s.invoicePhotoUrl,
                              `Invoice Service ${s.vehicle.plateNumber}`,
                              `${formatDate(s.serviceDate)} • ${s.workshopName ?? 'Bengkel'} • ${formatRupiah(s.amountRp)}`
                            )}
                          class="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                        >
                          <ZoomIn class="size-3.5" /> Zoom
                        </button>
                      {:else}
                        <span class="text-xs text-slate-400">—</span>
                      {/if}
                    </td>

                    <!-- Icon-only Actions -->
                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center justify-end gap-1.5">
                        {#if auth.can('service_history', 'edit')}
                          <button
                            disabled={s.isLockedByClosedSpj}
                            title={s.isLockedByClosedSpj
                              ? 'Terkunci karena SPJ sudah CLOSED'
                              : 'Edit catatan service'}
                            aria-label="Edit catatan service"
                            onclick={() => openEditService(s)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 disabled:pointer-events-none disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                          >
                            <Pencil class="size-4" />
                          </button>
                        {/if}

                        {#if auth.can('service_history', 'delete')}
                          <button
                            disabled={s.isLockedByClosedSpj}
                            title={s.isLockedByClosedSpj
                              ? 'Terkunci karena SPJ sudah CLOSED'
                              : 'Hapus catatan service'}
                            aria-label="Hapus catatan service"
                            onclick={() =>
                              (deleteConfirm = {
                                id: s.id,
                                title: `Hapus riwayat service ${s.vehicle.plateNumber}?`,
                                subtitle: `Catatan "${s.description}" senilai ${formatRupiah(s.amountRp)} beserta file foto invoice-nya akan dihapus permanen.`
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

        <div class="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          <span>Menampilkan <strong>{filteredServices.length}</strong> dari <strong>{totalServiceRecords}</strong> catatan service</span>
          <span>Service yang terhubung SPJ otomatis masuk ke kolom <strong>Lain-lain</strong> Form Dinas</span>
        </div>
      </div>
    </div>
  {/if}

  <!-- ========================================================= -->
  <!-- TAB 2: REKAP PERAWATAN PER ARMADA                         -->
  <!-- ========================================================= -->
  {#if activeTab === 'fleet'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-4">
      <div>
        <h3 class="text-base font-bold text-slate-900 dark:text-white">
          Kesehatan &amp; Akumulasi Biaya Pemeliharaan per Unit Armada
        </h3>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Memantau jarak tempuh sejak service terakhir untuk penjadwalan perawatan berkala (ganti oli, rem, filter).
        </p>
      </div>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {#each fleetMaintenanceSummary as item (item.vehicle.id)}
          <div class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-cyan-400 via-sky-500 to-brand-600"></div>

            <div>
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                  <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-brand-600 text-white shadow-sm">
                    <Truck class="size-5" />
                  </div>
                  <div>
                    <span class="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15">
                      {item.vehicle.plateNumber}
                    </span>
                    <p class="mt-1 font-mono text-[11px] font-semibold text-slate-400">
                      {item.vehicle.vehicleCode} • {item.vehicle.vehicleType} • {item.vehicle.engineType === 'GASOLINE' ? 'Bensin' : 'Diesel'}
                    </p>
                    {#if item.vehicle.brand || item.vehicle.model}
                      <p class="text-[11px] font-medium text-slate-500 dark:text-slate-300">
                        {[item.vehicle.brand, item.vehicle.model].filter(Boolean).join(' ')}
                      </p>
                    {/if}
                  </div>
                </div>

                <span class="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
                  {item.serviceCount}x service
                </span>
              </div>

              <div class="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    Total Biaya Service
                  </p>
                  <p class="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatRupiah(item.totalSpend)}
                  </p>
                </div>
                <div>
                  <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    KM Sejak Service
                  </p>
                  <p
                    class="mt-0.5 text-sm font-bold tabular-nums
                      {item.kmSinceLastService !== null &&
                      item.kmSinceLastService >= (item.vehicle.engineType === 'GASOLINE' ? 5000 : 10000)
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'}"
                  >
                    {item.kmSinceLastService !== null
                      ? `+${formatNumber(item.kmSinceLastService)} km`
                      : 'Belum tercatat'}
                  </p>
                </div>
              </div>

              {#if item.latest}
                <div class="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  <p class="truncate">
                    <strong>Terakhir ({formatDate(item.latest.serviceDate)}):</strong>
                    {item.latest.description}
                  </p>
                </div>
              {:else}
                <p class="mt-3 text-xs text-slate-400">Belum pernah ada catatan perawatan untuk unit ini.</p>
              {/if}
            </div>

            <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
              <button
                onclick={() => {
                  vehicleFilter = String(item.vehicle.id);
                  activeTab = 'logs';
                }}
                class="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                <span>Lihat log unit</span>
                <ArrowUpRight class="size-3.5" />
              </button>

              {#if auth.can('service_history', 'create')}
                <button
                  onclick={() => openCreateService(item.vehicle.id)}
                  class="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Plus class="size-3" /> Catat Service
                </button>
              {/if}
            </div>
          </div>
        {/each}
      </div>
    </div>
  {/if}

  <!-- ========================================================= -->
  <!-- TAB 3: REKOMENDASI PERAWATAN AI (PYTHON HYBRID ENGINE)    -->
  <!-- ========================================================= -->
  {#if activeTab === 'recommendations'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      <!-- Python AI Engine Banner -->
      <div class="relative overflow-hidden rounded-3xl border border-indigo-200/80 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-5 text-white shadow-sm dark:border-indigo-500/30">
        <div class="pointer-events-none absolute -top-16 -right-12 size-56 rounded-full bg-indigo-500/20 blur-3xl"></div>
        <div class="relative flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/20 px-3 py-0.5 text-[11px] font-bold tracking-wide text-indigo-200">
                <Cpu class="size-3.5 text-cyan-300" />
                Python Predictive Maintenance AI {aiPayload?.engine.version ? `v${aiPayload.engine.version}` : ''}
              </span>
              {#if aiPayload?.engine.generatedAt}
                <span class="text-[11px] text-slate-400">
                  Dianalisis: {new Date(aiPayload.engine.generatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </span>
              {/if}
            </div>
            <h3 class="text-base font-bold tracking-tight text-white sm:text-lg">
              Prediksi Perawatan Cerdas Berbasis Merk, Tipe, Jenis Mesin &amp; Histori Armada
            </h3>
            <div class="flex flex-wrap gap-1.5 pt-1">
              {#each aiPayload?.engine.methods ?? [
                'OEM Brand-Model Knowledge Graph (Euro 2/4)',
                'TF-IDF & Character N-Gram Semantic Matcher',
                'Weibull Competing-Risks Reliability & RUL',
                'Bayesian Adaptive Interval Learning',
                'SPJ Mileage Velocity Forecasting'
              ] as method}
                <span class="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-[10.5px] font-medium text-slate-300">
                  {method}
                </span>
              {/each}
            </div>
          </div>

          <button
            type="button"
            disabled={aiLoading}
            onclick={loadAiRecommendations}
            class="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-900/40 transition hover:bg-indigo-500 disabled:opacity-60"
          >
            <RefreshCw class="size-3.5 {aiLoading ? 'animate-spin' : ''}" />
            {aiLoading ? 'Menjalankan Python AI...' : 'Analisis Ulang AI'}
          </button>
        </div>
      </div>

      {#if aiError}
        <div class="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <div class="flex items-center gap-2.5">
            <TriangleAlert class="size-4 shrink-0" />
            <span>{aiError}</span>
          </div>
          <button
            type="button"
            onclick={loadAiRecommendations}
            class="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            Coba Lagi
          </button>
        </div>
      {/if}

      <!-- KPI Keputusan Manager -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-xs dark:border-rose-500/20 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Perlu Service Segera</p>
              <p class="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
                <NumberTicker value={recUrgentUnitsCount} suffix=" unit" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
              <ShieldAlert class="size-5" />
            </div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Risiko kegagalan Weibull tinggi / melewati batas</p>
        </div>

        <div class="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-xs dark:border-amber-500/20 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Perlu Dijadwalkan</p>
              <p class="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                <NumberTicker value={recSoonUnitsCount} suffix=" unit" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
              <Clock class="size-5" />
            </div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Sisa umur pakai (RUL) mendekati ambang servis</p>
        </div>

        <div class="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs dark:border-emerald-500/20 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Kondisi Prima</p>
              <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                <NumberTicker value={recOkUnitsCount} suffix=" unit" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <CheckCircle2 class="size-5" />
            </div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">Seluruh komponen OEM berada di zona reliabilitas aman</p>
        </div>

        <div class="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-xs dark:border-indigo-500/20 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Skor Kesehatan Armada</p>
              <p class="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                <NumberTicker value={recAvgHealthScore} suffix="/100" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Activity class="size-5" />
            </div>
          </div>
          <p class="mt-2 text-[11px] text-slate-400">
            {maintenanceRecommendations.length} unit aktif dipantau{recTotalAnomalies > 0 ? ` • ${recTotalAnomalies} anomali terdeteksi` : ''}
          </p>
        </div>
      </div>

      <!-- Filter Bar -->
      <div class="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-center gap-1.5">
          {#each [
            { k: 'ALL', l: 'Semua Unit' },
            { k: 'URGENT', l: 'Segera' },
            { k: 'SOON', l: 'Perlu Jadwal' },
            { k: 'OK', l: 'Prima' }
          ] as f (f.k)}
            <button
              type="button"
              onclick={() => (recPriorityFilter = f.k as 'ALL' | RecPriority)}
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                {recPriorityFilter === f.k
                  ? f.k === 'URGENT'
                    ? 'bg-rose-600 text-white'
                    : f.k === 'SOON'
                      ? 'bg-amber-500 text-white'
                      : f.k === 'OK'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'}"
            >
              {f.l}
            </button>
          {/each}
        </div>

        <select
          bind:value={recVehicleFilter}
          aria-label="Filter kendaraan rekomendasi"
          class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="ALL">Semua Armada Aktif</option>
          {#each vehicles.filter((v) => v.isActive) as v (v.id)}
            <option value={String(v.id)}>{v.plateNumber} — {v.vehicleCode}</option>
          {/each}
        </select>
      </div>

      <!-- Per-Vehicle AI Decision Cards -->
      {#if aiLoading && !aiPayload}
        <div class="rounded-3xl border border-slate-200/80 bg-white py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <LoaderCircle class="mx-auto mb-3 size-8 animate-spin text-indigo-500" />
          <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Menjalankan Engine Python Predictive Maintenance AI...
          </p>
          <p class="mt-1 text-xs text-slate-400">
            Menganalisis spesifikasi OEM, reliabilitas Weibull, pembelajaran Bayesian &amp; kecepatan km SPJ.
          </p>
        </div>
      {:else if filteredRecommendations.length === 0}
        <div class="rounded-3xl border border-slate-200/80 bg-white py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <CheckCircle2 class="mx-auto mb-2 size-8 text-emerald-500" />
          <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Tidak ada unit yang cocok dengan filter ini.
          </p>
        </div>
      {:else}
        <div class="space-y-5">
          {#each filteredRecommendations as rec (rec.vehicle.id)}
            {@const pendingItems = rec.items.filter((i) => i.priority !== 'OK')}
            {@const selectedForVeh = selectedRecParts[rec.vehicle.id] ?? []}
            <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <!-- Vehicle AI Card Header -->
              <div class="flex flex-col justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-800/40">
                <div class="flex items-start gap-3">
                  <div
                    class="flex size-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm
                      {rec.overallStatus === 'URGENT'
                        ? 'bg-gradient-to-br from-rose-500 to-red-600'
                        : rec.overallStatus === 'SOON'
                          ? 'bg-gradient-to-br from-amber-500 to-orange-500'
                          : 'bg-gradient-to-br from-emerald-500 to-teal-600'}"
                  >
                    <Truck class="size-5" />
                  </div>
                  <div class="space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-white dark:bg-slate-950">
                        {rec.vehicle.plateNumber}
                      </span>
                      <span class="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {rec.vehicle.vehicleCode} • {rec.vehicle.vehicleType}
                      </span>
                      <span
                        class="inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold
                          {rec.profile.engineType === 'GASOLINE'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'}"
                      >
                        {rec.profile.engineLabel}
                      </span>
                      {#if rec.profile.matchedOemId}
                        <span class="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                          <Sparkles class="size-3" />
                          OEM: {rec.profile.matchedOemName} ({Math.round(rec.profile.oemMatchConfidence * 100)}%)
                        </span>
                      {/if}
                      <span class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                        <Gauge class="size-3 text-slate-400" />
                        {formatNumber(rec.vehicle.currentKm)} km
                      </span>
                      <span class="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                        <TrendingUp class="size-3 text-brand-500" />
                        ±{formatNumber(Math.round(rec.profile.avgKmPerDay))} km/hr
                      </span>
                    </div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400">
                      {#if rec.vehicle.brand || rec.vehicle.model}
                        <strong class="font-semibold text-slate-700 dark:text-slate-200">
                          {[rec.vehicle.brand, rec.vehicle.model].filter(Boolean).join(' ')}
                        </strong> •
                      {/if}
                      {#if rec.vehicle.productionDate}
                        Produksi: <strong>{formatDate(rec.vehicle.productionDate)}</strong>{rec.profile.mechanicalAgeYears !== null ? ` (${rec.profile.mechanicalAgeYears} thn)` : ''} •
                      {/if}
                      {#if rec.vehicle.acquisitionDate}
                        Perolehan: <strong>{formatDate(rec.vehicle.acquisitionDate)}</strong> •
                      {:else if rec.vehicle.acquisitionYear}
                        Perolehan: <strong>{rec.vehicle.acquisitionYear}</strong> •
                      {/if}
                      {rec.items.length} komponen dipantau • {rec.totalServiceCount} riwayat service • Laju: {rec.profile.velocitySource}
                    </p>
                  </div>
                </div>

                <!-- Health Score + Priority Pill -->
                <div class="flex flex-wrap items-center gap-2.5">
                  <div class="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-slate-900">
                    <Activity
                      class="size-4
                        {rec.healthScore >= 75
                          ? 'text-emerald-500'
                          : rec.healthScore >= 45
                            ? 'text-amber-500'
                            : 'text-rose-500'}"
                    />
                    <div class="leading-tight">
                      <p class="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">Health Score</p>
                      <p class="text-xs font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {rec.healthScore} / 100
                      </p>
                    </div>
                  </div>

                  <span
                    class="inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold
                      {rec.overallStatus === 'URGENT'
                        ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
                        : rec.overallStatus === 'SOON'
                          ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'}"
                  >
                    <span
                      class="size-2 rounded-full
                        {rec.overallStatus === 'URGENT'
                          ? 'bg-rose-500 animate-pulse'
                          : rec.overallStatus === 'SOON'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'}"
                    ></span>
                    {rec.overallStatus === 'URGENT'
                      ? 'Prioritas Tinggi'
                      : rec.overallStatus === 'SOON'
                        ? 'Perlu Dijadwalkan'
                        : 'Kondisi Prima'}
                  </span>
                </div>
              </div>

              <!-- AI Advisor Summary & OEM Note + Batch 1-Nota Actions -->
              <div class="border-b border-slate-100 bg-indigo-50/40 px-5 py-3 dark:border-slate-800 dark:bg-indigo-500/5">
                <div class="flex flex-col justify-between gap-2.5 lg:flex-row lg:items-center">
                  <div class="min-w-0 flex-1">
                    <p class="text-xs font-medium text-slate-700 dark:text-slate-200">
                      <span class="mr-1.5 font-bold text-indigo-700 dark:text-indigo-300">Ringkasan AI:</span>
                      {rec.aiSummary}
                    </p>
                    {#if rec.profile.oemSummaryNote}
                      <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <strong>Catatan Karakteristik OEM:</strong> {rec.profile.oemSummaryNote}
                      </p>
                    {/if}
                  </div>

                  {#if pendingItems.length > 0 && auth.can('service_history', 'create')}
                    <div class="flex shrink-0 flex-wrap items-center gap-2">
                      {#if selectedForVeh.length > 0}
                        <button
                          type="button"
                          onclick={() => {
                            openCreateService(rec.vehicle.id, selectedForVeh);
                            clearRecParts(rec.vehicle.id);
                          }}
                          class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
                        >
                          <Wrench class="size-3.5" />
                          Catat {selectedForVeh.length} Item Terpilih (1 Nota)
                        </button>
                        <button
                          type="button"
                          onclick={() => clearRecParts(rec.vehicle.id)}
                          class="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          Batal
                        </button>
                      {/if}

                      {#if pendingItems.length >= 2}
                        <button
                          type="button"
                          onclick={() => {
                            openCreateService(
                              rec.vehicle.id,
                              pendingItems.map((i) => i.rule.partSuggestion)
                            );
                            clearRecParts(rec.vehicle.id);
                          }}
                          class="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-500/15"
                        >
                          <ClipboardCheck class="size-3.5" />
                          Catat Semua ({pendingItems.length} item) dlm 1 Nota
                        </button>
                      {/if}
                    </div>
                  {/if}
                </div>
                {#if rec.anomalies.length > 0}
                  <div class="mt-2 space-y-1">
                    {#each rec.anomalies as anomaly}
                      <div class="flex items-start gap-1.5 rounded-lg border border-rose-200/80 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                        <TriangleAlert class="mt-0.5 size-3.5 shrink-0" />
                        <span><strong>Anomali AI:</strong> {anomaly}</span>
                      </div>
                    {/each}
                  </div>
                {/if}
              </div>

              <!-- Component Cards Grid -->
              <div class="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-3">
                {#each rec.items as item (item.rule.id)}
                  <div
                    class="flex flex-col justify-between rounded-2xl border p-3.5
                      {item.priority === 'URGENT'
                        ? 'border-rose-200/80 bg-rose-50/40 dark:border-rose-500/25 dark:bg-rose-500/5'
                        : item.priority === 'SOON'
                          ? 'border-amber-200/80 bg-amber-50/40 dark:border-amber-500/25 dark:bg-amber-500/5'
                          : 'border-slate-100 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/30'}"
                  >
                    <div>
                      <div class="flex items-start justify-between gap-2">
                        <p class="text-xs font-bold text-slate-900 dark:text-white">
                          {item.rule.label}
                        </p>
                        <span
                          class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase
                            {item.priority === 'URGENT'
                              ? 'bg-rose-600 text-white'
                              : item.priority === 'SOON'
                                ? 'bg-amber-500 text-white'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'}"
                        >
                          {item.priority === 'URGENT'
                            ? 'Segera'
                            : item.priority === 'SOON'
                              ? 'Jadwalkan'
                              : 'Aman'}
                        </span>
                      </div>

                      <!-- Weibull Failure Risk + Predicted Service Date Pills -->
                      <div class="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          class="rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums
                            {item.failureRiskPercent >= 65
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                              : item.failureRiskPercent >= 35
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                                : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}"
                        >
                          Risiko Weibull: {item.failureRiskPercent}%
                        </span>
                        <span class="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600 ring-1 ring-slate-200/80 dark:bg-slate-900/70 dark:text-slate-300 dark:ring-slate-700">
                          {item.predictedDaysLeft <= 0
                            ? 'Jatuh tempo sekarang'
                            : `Est. ${formatDate(item.predictedServiceDate)} (${item.predictedDaysLeft} hr)`}
                        </span>
                      </div>

                      <p class="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.reason}
                      </p>

                      {#if item.bayesianNote}
                        <p class="mt-1.5 rounded-lg border border-indigo-200/70 bg-indigo-50/70 px-2 py-1 text-[10.5px] font-medium text-indigo-700 dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-300">
                          {item.bayesianNote}
                        </p>
                      {/if}

                      {#if item.rule.oemSpecNote}
                        <p class="mt-1.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                          <em>Spec OEM:</em> {item.rule.oemSpecNote}
                        </p>
                      {/if}

                      <!-- Progress Bar -->
                      <div class="mt-2.5">
                        <div class="flex justify-between text-[10px] font-medium text-slate-400">
                          <span>Interval: {formatNumber(item.rule.intervalKm)} km / {item.rule.intervalDays} hr</span>
                          <span class="tabular-nums font-bold">{item.progressPercent}%</span>
                        </div>
                        <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                          <div
                            class="h-full rounded-full transition-all
                              {item.priority === 'URGENT'
                                ? 'bg-rose-500'
                                : item.priority === 'SOON'
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'}"
                            style="width: {Math.max(4, item.progressPercent)}%"
                          ></div>
                        </div>
                      </div>

                      <div class="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-slate-400">
                        <span>
                          {#if item.lastDate}
                            Terakhir ({item.lastAction === 'PERBAIKI' ? 'Perbaiki' : 'Ganti'}): {formatDate(item.lastDate)}{item.lastKm !== null ? ` • ${formatNumber(item.lastKm)} km` : ''}
                          {:else}
                            Belum ada riwayat komponen ini
                          {/if}
                        </span>
                        {#if item.estimatedCostRp}
                          <span class="font-semibold text-slate-500 dark:text-slate-300">
                            Est. {formatRupiah(item.estimatedCostRp)}
                          </span>
                        {/if}
                      </div>
                    </div>

                    {#if item.priority !== 'OK' && auth.can('service_history', 'create')}
                      {@const isSelected = (selectedRecParts[rec.vehicle.id] ?? []).includes(item.rule.partSuggestion)}
                      <div class="mt-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onclick={() => toggleRecPart(rec.vehicle.id, item.rule.partSuggestion)}
                          title="Pilih untuk digabung dalam 1 nota service"
                          class="inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition
                            {isSelected
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}"
                        >
                          {#if isSelected}
                            <Check class="size-3" /> Dipilih
                          {:else}
                            <Plus class="size-3" /> Gabung Nota
                          {/if}
                        </button>
                        <button
                          type="button"
                          onclick={() => openCreateService(rec.vehicle.id, item.rule.partSuggestion)}
                          class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition
                            {item.priority === 'URGENT'
                              ? 'bg-rose-600 text-white hover:bg-rose-700'
                              : 'bg-amber-500 text-white hover:bg-amber-600'}"
                        >
                          <Wrench class="size-3" /> Catat Service
                        </button>
                      </div>
                    {/if}
                  </div>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>

<!-- ========================================================= -->
<!-- MODAL: CATAT / EDIT SERVICE (WIDESCREEN 6XL + WEBP)       -->
<!-- ========================================================= -->
{#if serviceModalOpen}
  {@const activePreviewImg =
    localPreviewUrl ?? (!removeExistingPhoto ? resolvePhotoUrl(existingPhotoUrl) : '')}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingService) serviceModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] lg:grid-cols-[320px_1fr] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Left Dark 3D Showcase Panel (Seragam dengan User, Driver, Vehicle & Settlement) -->
      <div class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-7 text-white lg:flex">
        <div
          class="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:28px_28px]"
        ></div>
        <div class="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-cyan-500/25 blur-3xl"></div>
        <div class="pointer-events-none absolute -right-16 -bottom-16 size-56 rounded-full bg-brand-500/20 blur-3xl"></div>

        <div class="relative">
          <span class="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-300">
            <Sparkles class="size-3 text-cyan-400" />
            Live Preview Nota Service
          </span>

          <div class="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md">
            <div class="flex items-center justify-between">
              <div class="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-brand-600 text-white shadow-md">
                <Wrench class="size-6" />
              </div>
              <span class="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-white">
                {selectedModalVehicle?.plateNumber ?? 'PILIH UNIT'}
              </span>
            </div>

            <p class="mt-4 line-clamp-2 text-sm font-bold text-white">
              {formDescription.trim() || 'Deskripsi Pekerjaan Service'}
            </p>
            <p class="mt-1 truncate text-xs text-slate-400">
              {formWorkshop.trim() || 'Nama Bengkel'} {formInvoiceNo.trim() ? `• #${formInvoiceNo.trim()}` : ''}
            </p>

            <p class="mt-3.5 text-2xl font-extrabold tabular-nums text-cyan-300">
              {formatRupiah(Number(formAmountRp) || 0)}
            </p>

            <div class="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-400">Tanggal</span>
                <span class="font-semibold text-white">{formatDate(formDate)}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Odometer</span>
                <span class="font-semibold tabular-nums text-white">
                  {String(formOdometerKm).trim() ? `${formatNumber(Number(formOdometerKm))} km` : '—'}
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Alokasi</span>
                <span class="font-semibold {formMode === 'IN_TRIP' ? 'text-amber-300' : 'text-emerald-300'}">
                  {formMode === 'IN_TRIP'
                    ? selectedModalSpj?.spjCode ?? 'Trip SPJ'
                    : 'Rutin / Bengkel'}
                </span>
              </div>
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
          <p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Aturan Integrasi Akuntansi
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-slate-300">
            {#if formMode === 'IN_TRIP'}
              Biaya service dalam perjalanan SPJ otomatis masuk ke kolom <strong>LAIN-LAIN</strong> pada lembar <strong>Form Dinas Settlement</strong> SPJ tersebut.
            {:else}
              Service rutin bengkel tercatat sebagai histori pemeliharaan unit kendaraan tanpa mengurangi uang muka jalan SPJ.
            {/if}
          </p>
        </div>
      </div>

      <!-- Right Main Form Panel (Spacious Scrollable Sections + Pinned Header & Footer) -->
      <div class="flex max-h-[90vh] min-h-0 flex-col overflow-hidden">
        <!-- Pinned Header -->
        <div class="flex shrink-0 items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-9 dark:border-slate-800">
          <div>
            <h3 class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              {editingServiceId === null ? 'Catat Riwayat Service Kendaraan' : 'Edit Riwayat Service'}
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              Isi detail perawatan secara lengkap — foto nota otomatis dikompres ke WebP 1600px.
            </p>
          </div>
          <button
            type="button"
            onclick={() => (serviceModalOpen = false)}
            class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Tutup"
          >
            <X class="size-5" />
          </button>
        </div>

        <form onsubmit={handleSaveService} class="flex min-h-0 flex-1 flex-col" novalidate>
          <!-- Scrollable Spacious Form Body -->
          <div class="flex-1 space-y-7 overflow-y-auto px-7 py-6 sm:px-9">
            {#if formError}
              <div class="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                <TriangleAlert class="size-4 shrink-0" />
                <span>{formError}</span>
              </div>
            {/if}

            <!-- SECTION 1: Konteks Perawatan & SPJ -->
            <div class="space-y-3.5">
              <div class="flex items-center gap-2">
                <span class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">1</span>
                <h4 class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Konteks Perawatan &amp; Alokasi Biaya
                </h4>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onclick={() => {
                    formMode = 'ROUTINE';
                    formSpjId = '';
                  }}
                  class="flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition
                    {formMode === 'ROUTINE'
                      ? 'border-brand-600 bg-brand-600 text-white shadow-sm shadow-brand-600/20'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'}"
                >
                  <div>
                    <p class="text-sm font-bold">Service Rutin / Bengkel</p>
                    <p class="mt-0.5 text-xs opacity-80">Perawatan berkala di luar perjalanan SPJ.</p>
                  </div>
                  {#if formMode === 'ROUTINE'}<Check class="mt-0.5 size-4.5 shrink-0" />{/if}
                </button>

                <button
                  type="button"
                  onclick={() => (formMode = 'IN_TRIP')}
                  class="flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition
                    {formMode === 'IN_TRIP'
                      ? 'border-amber-600 bg-amber-600 text-white shadow-sm shadow-amber-600/20'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'}"
                >
                  <div>
                    <p class="text-sm font-bold">Service Dalam Trip SPJ</p>
                    <p class="mt-0.5 text-xs opacity-80">Otomatis masuk kolom Lain-lain Form Dinas.</p>
                  </div>
                  {#if formMode === 'IN_TRIP'}<Check class="mt-0.5 size-4.5 shrink-0" />{/if}
                </button>
              </div>

              {#if formMode === 'IN_TRIP'}
                <div class="pt-1">
                  <label for="s-spj" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                    Pilih Dokumen SPJ Aktif (Belum CLOSED)
                  </label>
                  <select
                    id="s-spj"
                    value={formSpjId}
                    onchange={(e) => onSpjSelectChange((e.currentTarget as HTMLSelectElement).value)}
                    class="w-full rounded-xl border border-amber-300 bg-amber-50/50 px-4 py-3 text-sm font-semibold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-white"
                  >
                    <option value="">— Pilih Nomor SPJ —</option>
                    {#each openSpjs as spj (spj.id)}
                      <option value={String(spj.id)}>
                        {spj.spjCode} • Tujuan: {spj.destination} ({spj.status})
                      </option>
                    {/each}
                  </select>
                </div>
              {/if}
            </div>

            <!-- SECTION 2: Identitas Armada, PIC & Waktu Service -->
            <div class="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800">
              <div class="flex items-center gap-2">
                <span class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">2</span>
                <h4 class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Armada, PIC Crew &amp; Odometer
                </h4>
              </div>

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label for="s-veh" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                    Unit Kendaraan
                  </label>
                  <div class="relative">
                    <Truck class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <select
                      id="s-veh"
                      value={formVehicleId}
                      onchange={(e) =>
                        onVehicleSelectChange(Number((e.currentTarget as HTMLSelectElement).value))}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm font-semibold text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    >
                      {#each vehicles as v (v.id)}
                        <option value={v.id}>{v.plateNumber} — {v.vehicleCode} ({v.vehicleType})</option>
                      {/each}
                    </select>
                  </div>
                </div>

                <div>
                  <label for="s-drv" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                    PIC Driver / Crew <span class="font-normal text-slate-400 normal-case">(Opsional)</span>
                  </label>
                  <div class="relative">
                    <User class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <select
                      id="s-drv"
                      bind:value={formDriverId}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    >
                      <option value="">— Tanpa Driver —</option>
                      {#each drivers as d (d.id)}
                        <option value={String(d.id)}>{d.name} ({d.nik})</option>
                      {/each}
                    </select>
                  </div>
                </div>
              </div>

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label for="s-date" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                    Tanggal Service
                  </label>
                  <div class="relative">
                    <Calendar class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="s-date"
                      type="date"
                      bind:value={formDate}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label for="s-km" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                    Odometer Saat Service (KM)
                  </label>
                  <div class="relative">
                    <Gauge class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="s-km"
                      type="number"
                      min="0"
                      placeholder="Contoh: 184250"
                      bind:value={formOdometerKm}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            <!-- SECTION 3: Informasi Bengkel, Nomor Invoice & Biaya -->
            <div class="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800">
              <div class="flex items-center gap-2">
                <span class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">3</span>
                <h4 class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Bengkel, Nomor Nota &amp; Total Biaya
                </h4>
              </div>

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label for="s-ws" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                    Nama Bengkel / Toko Sparepart
                  </label>
                  <div class="relative">
                    <Building2 class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="s-ws"
                      type="text"
                      bind:value={formWorkshop}
                      placeholder="Contoh: Bengkel Mitra Jaya Samarinda"
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label for="s-inv" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                    Nomor Invoice / Nota <span class="font-normal text-slate-400 normal-case">(Opsional)</span>
                  </label>
                  <div class="relative">
                    <Hash class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="s-inv"
                      type="text"
                      bind:value={formInvoiceNo}
                      placeholder="Contoh: INV-2026-0041"
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label for="s-amt" class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Total Biaya Service (IDR)
                </label>
                <div class="relative">
                  <Wallet class="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-slate-400" />
                  <input
                    id="s-amt"
                    type="number"
                    min="0"
                    step="10000"
                    bind:value={formAmountRp}
                    class="w-full rounded-xl border border-slate-200 bg-white py-3.5 pr-4 pl-11 text-base font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <!-- SECTION 4: Part yang Diganti/Diperbaiki & Deskripsi Pekerjaan -->
            <div class="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800">
              <div class="flex items-center gap-2">
                <span class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">4</span>
                <h4 class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Part yang Diganti / Diperbaiki &amp; Rincian Pekerjaan
                </h4>
              </div>

              <!-- Input Part Terstruktur -->
              <div class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                <label for="s-part-input" class="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Daftar Part / Komponen Kendaraan
                </label>
                <div class="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="s-part-input"
                    type="text"
                    list="dl-service-parts"
                    bind:value={partDraftName}
                    onkeydown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addPartItem();
                      }
                    }}
                    placeholder="Ketik nama part (misal: Oli Mesin, Kampas Rem, Filter Solar)..."
                    class="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <datalist id="dl-service-parts">
                    {#each COMMON_PARTS as p (p)}
                      <option value={p}></option>
                    {/each}
                  </datalist>

                  <select
                    bind:value={partDraftAction}
                    aria-label="Jenis tindakan part"
                    class="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <option value="GANTI">Diganti</option>
                    <option value="PERBAIKI">Diperbaiki</option>
                  </select>

                  <button
                    type="button"
                    onclick={addPartItem}
                    class="inline-flex items-center justify-center gap-1 rounded-xl bg-brand-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    <Plus class="size-3.5" /> Tambah
                  </button>
                </div>

                {#if formParts.length > 0}
                  <div class="mt-3 flex flex-wrap gap-2">
                    {#each formParts as part, idx (`${part.name}-${idx}`)}
                      <span
                        class="inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold
                          {part.action === 'GANTI'
                            ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'
                            : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300'}"
                      >
                        <span class="rounded bg-white/80 px-1 py-0.5 text-[10px] uppercase dark:bg-slate-900/60">
                          {part.action === 'GANTI' ? 'Ganti' : 'Perbaiki'}
                        </span>
                        <span>{part.name}</span>
                        <button
                          type="button"
                          onclick={() => removePartItem(idx)}
                          aria-label="Hapus part {part.name}"
                          class="ml-0.5 rounded-full p-0.5 opacity-70 hover:opacity-100"
                        >
                          <X class="size-3" />
                        </button>
                      </span>
                    {/each}
                  </div>
                {:else}
                  <p class="mt-2 text-[11px] text-slate-400">
                    Part yang dicatat akan otomatis dianalisis untuk rekomendasi perawatan rutin kendaraan.
                  </p>
                {/if}
              </div>

              <div>
                <label for="s-desc" class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Catatan / Rincian Pekerjaan <span class="font-normal text-slate-400">(otomatis terisi jika kosong dan part sudah ditambahkan)</span>
                </label>
                <textarea
                  id="s-desc"
                  rows="3"
                  bind:value={formDescription}
                  placeholder="Tuliskan rincian perbaikan, jasa mekanik, atau keluhan driver..."
                  class="w-full rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                ></textarea>
                <div class="mt-2.5 flex flex-wrap gap-2">
                  {#each QUICK_SERVICE_TAGS as tag}
                    <button
                      type="button"
                      onclick={() => appendQuickTag(tag)}
                      class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      + {tag}
                    </button>
                  {/each}
                </div>
              </div>
            </div>

            <!-- SECTION 5: Lampiran Foto Nota / Invoice (Full Width Dual-Layer WebP) -->
            <div class="space-y-3 border-t border-slate-100 pt-6 dark:border-slate-800">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">5</span>
                  <h4 class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    Lampiran Foto Nota / Invoice
                  </h4>
                </div>
                <span class="text-[11px] font-medium text-slate-400">Kompresi Otomatis WebP 1600px</span>
              </div>

              {#if activePreviewImg}
                <div class="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                  <img
                    src={activePreviewImg}
                    alt="Preview Invoice"
                    class="size-24 shrink-0 rounded-xl border border-slate-200 object-cover shadow-xs dark:border-slate-700"
                  />
                  <div class="min-w-0 flex-1 text-sm">
                    <p class="truncate font-bold text-slate-800 dark:text-slate-100">
                      {compressedFile ? compressedFile.name : 'Foto Invoice Tersimpan'}
                    </p>
                    {#if compressionInfo}
                      <p class="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        Terkompresi: {compressionInfo.originalKB} KB → {compressionInfo.compressedKB} KB WebP (hemat {compressionInfo.savings}%)
                      </p>
                    {:else}
                      <p class="mt-1 text-xs text-slate-400">Klik tombol Zoom untuk memeriksa detail angka pada nota.</p>
                    {/if}
                    <div class="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onclick={() => openLightbox(activePreviewImg, 'Pratinjau Invoice Service')}
                        class="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                      >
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
                <label
                  for="s-photo"
                  class="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-400 hover:bg-brand-50/40 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-brand-500/50"
                >
                  {#if compressingPhoto}
                    <LoaderCircle class="mb-2 size-8 animate-spin text-brand-500" />
                    <span class="text-sm font-semibold text-brand-600">Mengompres gambar ke WebP 1600px...</span>
                  {:else}
                    <UploadCloud class="mb-2 size-8 text-slate-400" />
                    <span class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Klik di sini untuk memilih foto nota / invoice bengkel
                    </span>
                    <span class="mt-1 text-xs text-slate-400">
                      Mendukung JPG, PNG, WebP (maks. 10 MB) — otomatis dikompres hemat storage VPS
                    </span>
                  {/if}
                  <input
                    id="s-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onchange={handleFileChange}
                    class="hidden"
                  />
                </label>
              {/if}
            </div>
          </div>

          <!-- Pinned Clean Footer -->
          <div class="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-9 dark:border-slate-800 dark:bg-slate-950/40">
            <button
              type="button"
              onclick={() => (serviceModalOpen = false)}
              class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingService || compressingPhoto}
              class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
            >
              {#if savingService}
                <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
              {:else}
                <Save class="size-4" /> {editingServiceId === null ? 'Simpan Catatan Service' : 'Simpan Perubahan'}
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
