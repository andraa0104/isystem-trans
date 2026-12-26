<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, fly, scale } from 'svelte/transition';
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { ROLE_LABEL } from '#lib/config/menus';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import ReceiptZoomModal from '#lib/components/ui/ReceiptZoomModal.svelte';
  import {
    Calculator,
    FileSpreadsheet,
    FileText,
    Truck,
    Fuel,
    Gauge,
    Wallet,
    Receipt,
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
    Printer,
    ZoomIn,
    Lock,
    ShieldCheck,
    Sparkles,
    WandSparkles,
    Calendar,
    Hash,
    Check,
    ArrowRight,
    Camera
  } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

  type TabKey = 'list' | 'worksheet';
  type SpjStatus =
    | 'DRAFT'
    | 'ON_TRIP'
    | 'ARRIVED'
    | 'RETURNING_TO_HO'
    | 'RETURNED_TO_HO'
    | 'VERIFIED_ACCOUNTING'
    | 'CLOSED';
  type ExpenseGroup = 'TRANSPORTASI' | 'HOTEL' | 'MAKAN' | 'LAIN_LAIN' | 'UANG_SAKU';

  interface FormDinasBuckets {
    transportasiRp: number;
    hotelRp: number;
    makanRp: number;
    lainLainRp: number;
    uangSakuRp: number;
    totalFuelRp: number;
    totalAllowanceRp: number;
    totalOtherExpenseRp: number;
    totalServiceRp: number;
    totalExpensesRp: number;
    cashAdvanceRp: number;
    balanceDifferenceRp: number;
  }

  interface LedgerItem {
    uid: string;
    sourceType: 'FUEL' | 'ALLOWANCE' | 'EXPENSE' | 'SERVICE';
    sourceId: number;
    date: string;
    description: string;
    receiptNumber: string | null;
    receiptPhotoUrl: string | null;
    canDelete: boolean;
    transportasiRp: number;
    hotelRp: number;
    makanRp: number;
    lainLainRp: number;
    uangSakuRp: number;
    rowTotalRp: number;
  }

  interface AllowanceItem {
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
  }

  interface SettlementSummary {
    id: number;
    spjNumber: number;
    spjCode: string;
    spjDate: string;
    customerName: string;
    destination: string;
    status: SpjStatus;
    departDate: string;
    arrivalDate: string | null;
    settlementDate: string | null;
    estDays: number;
    actualDays: number;
    kmInitial: number;
    kmDepart: number;
    kmArrival: number | null;
    kmReturnDepart?: number | null;
    kmReturnArrival?: number | null;
    returnArrivalOdometerPhotoUrl?: string | null;
    actualDistanceKm: number;
    departAiDetectedKm: number | null;
    departAiConfidence: number | null;
    departIsManualOverride: boolean;
    departOdometerPhotoUrl: string | null;
    arrivalAiDetectedKm: number | null;
    arrivalAiConfidence: number | null;
    arrivalIsManualOverride: boolean;
    arrivalOdometerPhotoUrl: string | null;
    fuelStockInitial: number;
    fuelPriceInitial: number;
    fuelStockDepart: number;
    fuelAvgPrice: number;
    fuelStockRemaining: number | null;
    fuelUsedLiter: number;
    kmPerLiter: number;
    notes: string | null;
    vehicle: {
      id: number;
      vehicleCode: string;
      plateNumber: string;
      vehicleType: string;
      currentKm: number;
      currentFuelStock: number;
      currentFuelAvgPrice: number;
    };
    driver: { id: number; nik: string; name: string; position: string };
    assistantDriver: { id: number; nik: string; name: string; position: string } | null;
    verifier: { id: number; name: string; username: string } | null;
    approver: { id: number; name: string; username: string } | null;
    receiptPhotosCount: number;
    buckets: FormDinasBuckets;
  }

  interface SettlementDetail extends SettlementSummary {
    ledgerItems: LedgerItem[];
    allowanceLogs: AllowanceItem[];
  }

  // Active Tab
  let activeTab = $state<TabKey>('list');

  // Data States
  let settlements = $state<SettlementSummary[]>([]);
  let activeDetail = $state<SettlementDetail | null>(null);
  let loading = $state(true);
  let loadingDetail = $state(false);
  let error = $state('');

  // Toast Notification
  let toast = $state<{ type: 'success' | 'error'; message: string } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function showToast(message: string, type: 'success' | 'error' = 'success') {
    toast = { type, message };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast = null;
    }, 3800);
  }

  // Filter & Search States (Tab 1)
  let query = $state('');
  let statusFilter = $state<'ALL' | SpjStatus>('ALL');

  // KPI Metrics (Svelte 5 $derived)
  const pendingSettlementCount = $derived(
    settlements.filter((s) => s.status === 'ARRIVED' || s.status === 'VERIFIED_ACCOUNTING').length
  );
  const closedSettlementCount = $derived(
    settlements.filter((s) => s.status === 'CLOSED').length
  );
  const totalCashAdvanceSum = $derived(
    settlements.reduce((sum, s) => sum + (s.buckets.cashAdvanceRp || 0), 0)
  );
  const totalExpensesSum = $derived(
    settlements.reduce((sum, s) => sum + (s.buckets.totalExpensesRp || 0), 0)
  );

  const filteredSettlements = $derived(
    settlements.filter((s) => {
      const matchStatus = statusFilter === 'ALL' || s.status === statusFilter;
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        s.spjCode.toLowerCase().includes(q) ||
        s.destination.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.vehicle.plateNumber.toLowerCase().includes(q) ||
        s.driver.name.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    })
  );

  // Worksheet Form Calibration Inputs (Tab 2)
  let wsArrivalDate = $state('');
  let wsKmArrival = $state<string>('');
  let wsFuelRemaining = $state<string>('');
  let wsActualDays = $state<number>(1);
  let wsMealRate = $state<number>(75000);
  let wsPocketRate = $state<number>(50000);
  let wsNotes = $state('');

  let generatingAllowance = $state(false);
  let verifyingSpj = $state(false);
  let approvingSpj = $state(false);

  // Modal Tambah Biaya Form Dinas
  let expenseModalOpen = $state(false);
  let editingExpenseId = $state<number | null>(null);
  let expDate = $state(new Date().toISOString().slice(0, 10));
  let expGroup = $state<ExpenseGroup>('LAIN_LAIN');
  let expOptionKey = $state<string>('LAIN_LAIN');
  let expDesc = $state('');
  let expReceiptNo = $state('');
  let expAmount = $state<number>(0);
  let expPhotoUrl = $state('');
  let expFormError = $state('');
  let savingExpense = $state(false);

  // Modal Konfirmasi Approve & Close SPJ (Atomic FOR UPDATE)
  let approveModalOpen = $state(false);

  // Modal Konfirmasi Hapus Item Biaya
  let deleteExpenseConfirm = $state<{
    expenseId: number;
    description: string;
    amountRp: number;
  } | null>(null);
  let deletingExpense = $state(false);

  // Receipt Zoom Lightbox State (PRD ReceiptZoomModal.svelte)
  let lightboxOpen = $state(false);
  let lightboxUrl = $state('');
  let lightboxTitle = $state('');
  let lightboxSubtitle = $state('');

  const EXPENSE_GROUPS: Array<{
    key: string;
    code: ExpenseGroup;
    label: string;
    hint: string;
    placeholder: string;
  }> = [
    {
      key: 'TRANSPORTASI',
      code: 'TRANSPORTASI',
      label: 'Transportasi',
      hint: 'BBM tambahan, ojek, atau tiket transportasi armada',
      placeholder: 'Contoh: BBM tambahan / tiket transportasi / ojek lokal'
    },
    {
      key: 'HOTEL',
      code: 'HOTEL',
      label: 'Hotel / Penginapan',
      hint: 'Biaya penginapan crew selama perjalanan multi-hari',
      placeholder: 'Contoh: Menginap di hotel apa dan berapa malam?'
    },
    {
      key: 'MAKAN',
      code: 'MAKAN',
      label: 'Makan',
      hint: 'Tambahan konsumsi di luar uang makan harian standar',
      placeholder: 'Contoh: Makan di warung / rumah makan apa?'
    },
    {
      key: 'PARKIR',
      code: 'LAIN_LAIN',
      label: 'Parkir',
      hint: 'Biaya parkir armada di lokasi muat, bongkar, atau rest area',
      placeholder: 'Contoh: Jelaskan biaya parkir apa dan di lokasi mana?'
    },
    {
      key: 'TOL',
      code: 'LAIN_LAIN',
      label: 'Biaya Tol',
      hint: 'Biaya jalan tol / e-Toll selama perjalanan dinas',
      placeholder: 'Contoh: Dari gerbang tol apa - gerbang tol apa?'
    },
    {
      key: 'PENYEBRANGAN',
      code: 'LAIN_LAIN',
      label: 'Biaya Penyebrangan',
      hint: 'Tiket kapal ferry / penyeberangan armada',
      placeholder: 'Contoh: Kapal apa, dari mana, dan tujuan ke mana?'
    },
    {
      key: 'BONGKAR_MUAT',
      code: 'LAIN_LAIN',
      label: 'Upah Bongkar Muat',
      hint: 'Biaya tenaga buruh untuk bongkar atau muat barang',
      placeholder: 'Contoh: Bongkar / muat barang apa saja?'
    },
    {
      key: 'TAMBAL_BAN',
      code: 'LAIN_LAIN',
      label: 'Tambal Ban / Isi Angin',
      hint: 'Biaya tambal ban atau isi angin di perjalanan',
      placeholder: 'Contoh: Tambal ban / isi angin berapa roda dan di lokasi mana?'
    },
    {
      key: 'GANTI_BAN',
      code: 'LAIN_LAIN',
      label: 'Ganti Ban',
      hint: 'Biaya penggantian ban armada di perjalanan',
      placeholder: 'Contoh: Ganti ban posisi mana, ukuran/merk apa?'
    },
    {
      key: 'LAIN_LAIN',
      code: 'LAIN_LAIN',
      label: 'Lain-lain',
      hint: 'Cuci truk, retribusi, atau biaya jalan lainnya',
      placeholder: 'Contoh: Jelaskan keperluan biaya lain-lain'
    },
    {
      key: 'UANG_SAKU',
      code: 'UANG_SAKU',
      label: 'Uang Saku',
      hint: 'Penyesuaian / tambahan uang saku perjalanan dinas',
      placeholder: 'Contoh: Tambahan / penyesuaian uang saku driver'
    }
  ];

  const activeExpenseOption = $derived(
    EXPENSE_GROUPS.find((g) => g.key === expOptionKey) ?? EXPENSE_GROUPS[0]
  );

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

  function formatNumber(val: number, maxDecimals = 0) {
    return new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDecimals
    }).format(Number.isFinite(val) ? val : 0);
  }

  function handleExpAmountInput(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');
    const numeric = digits ? parseInt(digits, 10) : 0;
    expAmount = numeric;
    input.value = numeric > 0 ? new Intl.NumberFormat('id-ID').format(numeric) : '';
  }

  function formatDate(d: string | null | undefined) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function getStatusBadge(status: SpjStatus) {
    switch (status) {
      case 'CLOSED':
        return {
          label: 'CLOSED (Terkunci)',
          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
          dot: 'bg-emerald-500'
        };
      case 'VERIFIED_ACCOUNTING':
        return {
          label: 'Terverifikasi Accounting',
          cls: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30',
          dot: 'animate-pulse bg-brand-500'
        };
      case 'RETURNED_TO_HO':
        return {
          label: 'Tiba HO — Siap Settlement',
          cls: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30',
          dot: 'animate-pulse bg-teal-500'
        };
      case 'RETURNING_TO_HO':
        return {
          label: 'Kembali ke Head Office',
          cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
          dot: 'animate-pulse bg-indigo-500'
        };
      case 'ARRIVED':
        return {
          label: 'Tiba di Tujuan',
          cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
          dot: 'animate-pulse bg-amber-500'
        };
      case 'ON_TRIP':
        return {
          label: 'Dalam Perjalanan',
          cls: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
          dot: 'animate-pulse bg-violet-500'
        };
      default:
        return {
          label: status,
          cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
          dot: 'bg-slate-400'
        };
    }
  }

  function hydrateWorksheetInputs(detail: SettlementDetail) {
    wsArrivalDate = detail.arrivalDate
      ? new Date(detail.arrivalDate).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    wsKmArrival =
      detail.kmArrival !== null && detail.kmArrival !== undefined ? String(detail.kmArrival) : '';
    wsFuelRemaining =
      detail.fuelStockRemaining !== null && detail.fuelStockRemaining !== undefined
        ? String(detail.fuelStockRemaining)
        : '';
    wsActualDays = detail.actualDays || detail.estDays || 1;
    if (detail.allowanceLogs.length > 0) {
      wsMealRate = detail.allowanceLogs[0].mealAllowancePerDay;
      wsPocketRate = detail.allowanceLogs[0].pocketMoneyPerDay;
    } else {
      wsMealRate = 75000;
      wsPocketRate = 50000;
    }
    wsNotes = detail.notes ?? '';
  }

  async function loadList() {
    loading = true;
    error = '';
    try {
      const res = await fetch(`${API_BASE}/settlements`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? `Gagal memuat daftar settlement (${res.status})`);
      }

      settlements = await res.json();

      // Cek apakah ada query ?spjId= dari link luar
      const urlSpjId = Number(page.url.searchParams.get('spjId'));
      if (urlSpjId && settlements.some((s) => s.id === urlSpjId)) {
        await openWorksheet(urlSpjId);
      } else if (!activeDetail && settlements.length > 0) {
        const priority =
          settlements.find((s) => s.status === 'ARRIVED' || s.status === 'VERIFIED_ACCOUNTING') ??
          settlements[0];
        await loadDetailOnly(priority.id);
      } else if (activeDetail) {
        await loadDetailOnly(activeDetail.id);
      }
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal terhubung ke server API.';
    } finally {
      loading = false;
    }
  }

  async function loadDetailOnly(spjId: number) {
    loadingDetail = true;
    try {
      const res = await fetch(`${API_BASE}/settlements/${spjId}`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (res.ok) {
        const detail: SettlementDetail = await res.json();
        activeDetail = detail;
        hydrateWorksheetInputs(detail);
      }
    } finally {
      loadingDetail = false;
    }
  }

  async function openWorksheet(spjId: number) {
    activeTab = 'worksheet';
    await loadDetailOnly(spjId);
  }

  async function handleGenerateAllowances() {
    if (!activeDetail) return;
    generatingAllowance = true;
    try {
      const res = await fetch(`${API_BASE}/settlements/${activeDetail.id}/generate-allowances`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify({
          daysActual: Math.max(1, Number(wsActualDays) || 1),
          mealAllowancePerDay: Number(wsMealRate) || 0,
          pocketMoneyPerDay: Number(wsPocketRate) || 0
        })
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Gagal menghitung uang dinas.');
      }

      const updated: SettlementDetail = await res.json();
      activeDetail = updated;
      hydrateWorksheetInputs(updated);
      await refreshSummaryListQuietly();
      showToast('Uang makan & uang saku crew berhasil dihitung dan dimasukkan ke Form Dinas.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghitung uang dinas.', 'error');
    } finally {
      generatingAllowance = false;
    }
  }

  async function refreshSummaryListQuietly() {
    try {
      const res = await fetch(`${API_BASE}/settlements`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (res.ok) settlements = await res.json();
    } catch {
      /* ignore */
    }
  }

  function openAddExpenseModal() {
    if (!activeDetail) return;
    editingExpenseId = null;
    expDate = new Date().toISOString().slice(0, 10);
    expGroup = 'LAIN_LAIN';
    expOptionKey = 'LAIN_LAIN';
    expDesc = '';
    expReceiptNo = '';
    expAmount = 0;
    expPhotoUrl = '';
    expFormError = '';
    expenseModalOpen = true;
  }

  function openEditExpenseModal(item: LedgerItem) {
    if (!activeDetail) return;
    editingExpenseId = item.sourceId;
    expDate = item.date ? String(item.date).slice(0, 10) : new Date().toISOString().slice(0, 10);
    if (item.transportasiRp > 0) expGroup = 'TRANSPORTASI';
    else if (item.hotelRp > 0) expGroup = 'HOTEL';
    else if (item.makanRp > 0) expGroup = 'MAKAN';
    else if (item.uangSakuRp > 0) expGroup = 'UANG_SAKU';
    else expGroup = 'LAIN_LAIN';
    const matchedOption = EXPENSE_GROUPS.find(
      (g) =>
        g.key !== 'LAIN_LAIN' &&
        item.description.trim().toLowerCase().startsWith(`${g.label.toLowerCase()}:`)
    );
    if (matchedOption) {
      expOptionKey = matchedOption.key;
      expGroup = matchedOption.code;
      expDesc = item.description
        .trim()
        .slice(matchedOption.label.length + 1)
        .trim();
    } else {
      expOptionKey = expGroup;
      expDesc = item.description;
    }
    expReceiptNo = item.receiptNumber ?? '';
    expAmount = item.rowTotalRp;
    expPhotoUrl = item.receiptPhotoUrl ?? '';
    expFormError = '';
    expenseModalOpen = true;
  }

  async function handleSaveExpense(e: SubmitEvent) {
    e.preventDefault();
    if (!activeDetail) return;
    expFormError = '';

    if (!expDesc.trim()) {
      expFormError = 'Uraian / keterangan biaya wajib diisi.';
      return;
    }
    if (Number(expAmount) <= 0) {
      expFormError = 'Nominal biaya harus lebih besar dari Rp 0.';
      return;
    }

    savingExpense = true;
    try {
      const isEdit = editingExpenseId !== null;
      const url = isEdit
        ? `${API_BASE}/settlements/${activeDetail.id}/expenses/${editingExpenseId}`
        : `${API_BASE}/settlements/${activeDetail.id}/expenses`;

      const rawDesc = expDesc.trim();
      const optionLabel = activeExpenseOption?.label ?? '';
      const prefix = `${optionLabel}: `;
      const finalDescription =
        expOptionKey !== 'LAIN_LAIN' && optionLabel
          ? rawDesc.toLowerCase().startsWith(`${optionLabel.toLowerCase()}:`)
            ? rawDesc
            : `${prefix}${rawDesc}`
          : rawDesc;

      const res = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify({
          expenseDate: expDate,
          expenseGroup: expGroup,
          description: finalDescription,
          receiptNumber: expReceiptNo.trim() || null,
          amountRp: Number(expAmount),
          receiptPhotoUrl: expPhotoUrl.trim() || null
        })
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? (isEdit ? 'Gagal memperbarui item biaya.' : 'Gagal menambahkan item biaya.'));
      }

      const updated: SettlementDetail = await res.json();
      activeDetail = updated;
      expenseModalOpen = false;
      editingExpenseId = null;
      await refreshSummaryListQuietly();
      showToast(
        isEdit
          ? 'Item biaya Form Dinas berhasil diperbarui.'
          : 'Item biaya Form Dinas berhasil ditambahkan.'
      );
    } catch (err) {
      expFormError = err instanceof Error ? err.message : 'Gagal menyimpan biaya.';
    } finally {
      savingExpense = false;
    }
  }

  async function executeDeleteExpense() {
    if (!activeDetail || !deleteExpenseConfirm) return;
    deletingExpense = true;
    try {
      const res = await fetch(
        `${API_BASE}/settlements/${activeDetail.id}/expenses/${deleteExpenseConfirm.expenseId}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${auth.token}` }
        }
      );

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Gagal menghapus item biaya.');
      }

      const updated: SettlementDetail = await res.json();
      activeDetail = updated;
      deleteExpenseConfirm = null;
      await refreshSummaryListQuietly();
      showToast('Item biaya perjalanan berhasil dihapus.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus biaya.', 'error');
      deleteExpenseConfirm = null;
    } finally {
      deletingExpense = false;
    }
  }

  function buildVerificationPayload() {
    const payload: Record<string, unknown> = {
      actualDays: Math.max(1, Number(wsActualDays) || 1),
      notes: wsNotes.trim() || null
    };
    if (wsArrivalDate) payload.arrivalDate = wsArrivalDate;
    if (String(wsKmArrival).trim() !== '') payload.kmArrival = Math.round(Number(wsKmArrival));
    if (String(wsFuelRemaining).trim() !== '') {
      payload.fuelStockRemaining = Number(wsFuelRemaining);
    }
    return payload;
  }

  async function handleVerifyAccounting() {
    if (!activeDetail) return;
    verifyingSpj = true;
    try {
      const res = await fetch(`${API_BASE}/settlements/${activeDetail.id}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify(buildVerificationPayload())
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal memverifikasi settlement.');
      }

      const updated: SettlementDetail = await res.json();
      activeDetail = updated;
      hydrateWorksheetInputs(updated);
      await refreshSummaryListQuietly();
      showToast(`SPJ ${updated.spjCode} ditandai Terverifikasi Accounting.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memverifikasi SPJ.', 'error');
    } finally {
      verifyingSpj = false;
    }
  }

  function openApproveConfirmation() {
    if (!activeDetail) return;
    if (String(wsKmArrival).trim() === '') {
      showToast('Isi KM Tiba terlebih dahulu sebelum menutup SPJ (CLOSED).', 'error');
      return;
    }
    if (Number(wsKmArrival) < activeDetail.kmDepart) {
      showToast(
        `KM Tiba (${wsKmArrival}) tidak boleh lebih kecil dari KM Berangkat (${activeDetail.kmDepart}).`,
        'error'
      );
      return;
    }
    if (String(wsFuelRemaining).trim() === '') {
      showToast('Isi Sisa Stok BBM Tangki (Liter) terlebih dahulu sebelum menutup SPJ.', 'error');
      return;
    }
    approveModalOpen = true;
  }

  async function executeApproveAndClose() {
    if (!activeDetail) return;
    approvingSpj = true;
    try {
      const res = await fetch(`${API_BASE}/settlements/${activeDetail.id}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify(buildVerificationPayload())
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal menyetujui & menutup SPJ.');
      }

      const updated: SettlementDetail = await res.json();
      activeDetail = updated;
      hydrateWorksheetInputs(updated);
      approveModalOpen = false;
      await refreshSummaryListQuietly();
      showToast(
        `SPJ ${updated.spjCode} resmi CLOSED! Rantai KM & BBM armada ${updated.vehicle.plateNumber} telah diperbarui.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menutup SPJ.', 'error');
    } finally {
      approvingSpj = false;
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (lightboxOpen) return;
    if (approveModalOpen && !approvingSpj) approveModalOpen = false;
    else if (deleteExpenseConfirm && !deletingExpense) deleteExpenseConfirm = null;
    else if (expenseModalOpen && !savingExpense) expenseModalOpen = false;
  }

  onMount(loadList);
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<svelte:head><title>Form Dinas & Settlement — isystem trans</title></svelte:head>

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
  <div class="no-print relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <!-- Ambient Decorative Mesh (Emerald-Teal Akuntansi Accent) -->
    <div class="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-emerald-500/10 blur-3xl dark:bg-emerald-500/15"></div>
    <div class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-teal-500/10 blur-3xl dark:bg-teal-500/15"></div>

    <div class="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
      <div class="flex items-start gap-4">
        <div
          class="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 text-white shadow-[0_8px_20px_-4px_rgba(16,185,129,0.5),inset_0_1px_1px_rgba(255,255,255,0.45)]"
        >
          <Calculator class="size-6" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Form Dinas &amp; Settlement
            </h2>
            <span class="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 sm:inline-flex dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
              5 Kolom Standar Akuntansi
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Rekonsiliasi uang muka jalan SPJ ke kolom Transportasi, Hotel, Makan, Lain-lain, dan Uang Saku beserta penguncian rantai armada.
          </p>
        </div>
      </div>

      <!-- Contextual Actions -->
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          onclick={loadList}
          disabled={loading}
          title="Muat ulang data settlement"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>

        {#if activeTab === 'worksheet' && activeDetail}
          <button
            type="button"
            onclick={() => window.print()}
            class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Printer class="size-4" /> Cetak Form Dinas
          </button>

          {#if activeDetail.status !== 'CLOSED' && auth.can('form_dinas', 'create')}
            <button
              type="button"
              onclick={openAddExpenseModal}
              class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
            >
              <Plus class="size-4" /> Tambah Biaya Dinas
            </button>
          {/if}
        {/if}
      </div>
    </div>

    <!-- Segmented Tab Bar -->
    <div class="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800/80">
      <div
        role="tablist"
        aria-label="Tab Daftar Settlement dan Lembar Kerja Form Dinas"
        class="inline-flex rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'list'}
          onclick={() => (activeTab = 'list')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'list'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <FileSpreadsheet class="size-4" />
          <span>Daftar Settlement SPJ</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'list'
                ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {settlements.length}
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'worksheet'}
          onclick={() => (activeTab = 'worksheet')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'worksheet'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Calculator class="size-4" />
          <span>Lembar Kerja Form Dinas</span>
          {#if activeDetail}
            <span
              class="rounded-full px-2 py-0.5 font-mono text-[11px] font-bold
                {activeTab === 'worksheet'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-white/20 dark:text-white'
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
    <div class="no-print flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
      <div class="flex items-center gap-2.5">
        <TriangleAlert class="size-4 shrink-0" />
        <span>{error}</span>
      </div>
      <button
        onclick={loadList}
        class="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
      >
        Coba lagi
      </button>
    </div>
  {/if}

  <!-- ========================================================= -->
  <!-- TAB 1: DAFTAR REKAP SETTLEMENT SPJ                        -->
  <!-- ========================================================= -->
  {#if activeTab === 'list'}
    <div in:fly={{ y: 10, duration: 220 }} class="no-print space-y-5">
      <!-- 4 KPI Bento Cards -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Menunggu Settlement</p>
              <p class="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                <NumberTicker value={pendingSettlementCount} suffix=" SPJ" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <Receipt class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Uang Muka Jalan</p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                <NumberTicker value={Math.round(totalCashAdvanceSum)} prefix="Rp " />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <Wallet class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Realisasi Biaya</p>
              <p class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400">
                <NumberTicker value={Math.round(totalExpensesSum)} prefix="Rp " />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
              <Calculator class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">SPJ Selesai (CLOSED)</p>
              <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                <NumberTicker value={closedSettlementCount} suffix=" SPJ" />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <ShieldCheck class="size-5" />
            </div>
          </div>
        </div>
      </div>

      <!-- Static Dense 5-Column Accounting Grid Card (PRD 2.2) -->
      <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <!-- Filter & Search Toolbar -->
        <div class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div class="flex flex-wrap items-center gap-1.5">
            {#each [
              { key: 'ALL', label: 'Semua Status' },
              { key: 'ARRIVED', label: 'Tiba (ARRIVED)' },
              { key: 'VERIFIED_ACCOUNTING', label: 'Terverifikasi' },
              { key: 'ON_TRIP', label: 'On Trip' },
              { key: 'CLOSED', label: 'CLOSED' }
            ] as const as f (f.key)}
              <button
                onclick={() => (statusFilter = f.key)}
                class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                  {statusFilter === f.key
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
              >
                {f.label}
              </button>
            {/each}
          </div>

          <div class="relative">
            <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              bind:value={query}
              placeholder="Cari No. SPJ, plat, tujuan, driver..."
              class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none sm:w-72 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:bg-slate-900"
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

        <!-- 5-Column Accounting Table -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th class="px-4 py-3.5">No. SPJ &amp; Armada</th>
                <th class="px-4 py-3.5">Tujuan &amp; Driver</th>
                <th class="px-3.5 py-3.5 text-right">Uang Muka</th>
                <th class="px-3.5 py-3.5 text-right">Transportasi</th>
                <th class="px-3.5 py-3.5 text-right">Hotel</th>
                <th class="px-3.5 py-3.5 text-right">Makan</th>
                <th class="px-3.5 py-3.5 text-right">Lain-lain</th>
                <th class="px-3.5 py-3.5 text-right">Uang Saku</th>
                <th class="px-4 py-3.5 text-right">Sisa Lebih/(Kurang)</th>
                <th class="px-4 py-3.5">Status</th>
                <th class="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr>
                  <td colspan="11" class="px-4 py-16 text-center text-slate-400">
                    <LoaderCircle class="mx-auto mb-2.5 size-7 animate-spin text-emerald-500" />
                    <p class="text-sm font-medium">Memuat data Form Dinas &amp; Settlement...</p>
                  </td>
                </tr>
              {:else if filteredSettlements.length === 0}
                <tr>
                  <td colspan="11" class="px-4 py-16 text-center">
                    <div class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <Inbox class="size-6" />
                    </div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Belum ada dokumen SPJ untuk di-settlement
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      SPJ yang sudah berangkat atau tiba (`ON_TRIP` / `ARRIVED`) otomatis masuk ke daftar pertanggungjawaban Form Dinas ini.
                    </p>
                    <a
                      href="/spj"
                      class="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-700"
                    >
                      <FileText class="size-3.5" /> Buka Modul Daftar SPJ
                    </a>
                  </td>
                </tr>
              {:else}
                {#each filteredSettlements as s (s.id)}
                  {@const badge = getStatusBadge(s.status)}
                  {@const diff = s.buckets.balanceDifferenceRp}
                  <tr
                    onclick={() => openWorksheet(s.id)}
                    class="cursor-pointer transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <p class="font-mono text-xs font-bold text-slate-900 dark:text-white">{s.spjCode}</p>
                      <div class="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span class="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-slate-800">
                          {s.vehicle.plateNumber}
                        </span>
                        <span>• {formatDate(s.spjDate)}</span>
                      </div>
                    </td>

                    <td class="px-4 py-3.5">
                      <p class="max-w-44 truncate font-semibold text-slate-800 dark:text-slate-100">
                        {s.destination}
                      </p>
                      <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                        {s.driver.name}{s.assistantDriver ? ` + ${s.assistantDriver.name}` : ''}
                      </p>
                    </td>

                    <td class="px-3.5 py-3.5 text-right font-medium tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-200">
                      {formatRupiah(s.buckets.cashAdvanceRp)}
                    </td>
                    <td class="px-3.5 py-3.5 text-right tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {formatRupiah(s.buckets.transportasiRp)}
                    </td>
                    <td class="px-3.5 py-3.5 text-right tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {formatRupiah(s.buckets.hotelRp)}
                    </td>
                    <td class="px-3.5 py-3.5 text-right tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {formatRupiah(s.buckets.makanRp)}
                    </td>
                    <td class="px-3.5 py-3.5 text-right tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {formatRupiah(s.buckets.lainLainRp)}
                    </td>
                    <td class="px-3.5 py-3.5 text-right tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300">
                      {formatRupiah(s.buckets.uangSakuRp)}
                    </td>

                    <td class="px-4 py-3.5 text-right font-bold tabular-nums whitespace-nowrap">
                      <span
                        class={diff > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : diff < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'}
                      >
                        {diff < 0 ? `(${formatRupiah(Math.abs(diff))})` : formatRupiah(diff)}
                      </span>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold {badge.cls}">
                        <span class="size-1.5 rounded-full {badge.dot}"></span>
                        {badge.label}
                      </span>
                    </td>

                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        title="Buka Lembar Kerja Form Dinas"
                        onclick={(e) => {
                          e.stopPropagation();
                          openWorksheet(s.id);
                        }}
                        class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500/40 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"
                      >
                        <Calculator class="size-3.5" /> Form Dinas
                      </button>
                    </td>
                  </tr>
                {/each}
              {/if}
            </tbody>
          </table>
        </div>

        <div class="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          <span>Menampilkan <strong>{filteredSettlements.length}</strong> dari <strong>{settlements.length}</strong> SPJ</span>
          <span>Klik baris SPJ untuk membuka rincian 5 kolom Form Dinas &amp; verifikasi nota</span>
        </div>
      </div>
    </div>
  {/if}

  <!-- ========================================================= -->
  <!-- TAB 2: LEMBAR KERJA FORM DINAS & VERIFIKASI               -->
  <!-- ========================================================= -->
  {#if activeTab === 'worksheet'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-6">
      <!-- Top SPJ Selector Bar (no-print) -->
      <div class="no-print flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-wrap items-center gap-3">
          <label for="spj-picker" class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Dokumen SPJ:
          </label>
          <select
            id="spj-picker"
            disabled={settlements.length === 0}
            value={activeDetail?.id ?? ''}
            onchange={(e) => {
              const id = Number((e.currentTarget as HTMLSelectElement).value);
              if (id) loadDetailOnly(id);
            }}
            class="min-w-72 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {#if settlements.length === 0}
              <option value="">— Belum ada data SPJ —</option>
            {:else}
              {#each settlements as s (s.id)}
                <option value={s.id}>
                  {s.spjCode} • {s.vehicle.plateNumber} • {s.destination} ({s.status})
                </option>
              {/each}
            {/if}
          </select>
        </div>

        {#if activeDetail}
          {@const st = getStatusBadge(activeDetail.status)}
          <div class="flex flex-wrap items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold {st.cls}">
              {#if activeDetail.status === 'CLOSED'}
                <Lock class="size-3.5" />
              {:else}
                <span class="size-1.5 rounded-full {st.dot}"></span>
              {/if}
              {st.label}
            </span>
          </div>
        {/if}
      </div>

      {#if loadingDetail}
        <div class="rounded-3xl border border-slate-200/80 bg-white py-20 text-center text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          <LoaderCircle class="mx-auto mb-3 size-8 animate-spin text-emerald-500" />
          <p class="text-sm font-medium">Menyiapkan Lembar Kerja Form Dinas...</p>
        </div>
      {:else if !activeDetail}
        <div class="rounded-3xl border border-slate-200/80 bg-white py-20 text-center dark:border-slate-800 dark:bg-slate-900">
          <div class="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
            <Calculator class="size-7" />
          </div>
          <h3 class="text-base font-bold text-slate-800 dark:text-white">
            Belum Ada SPJ yang Dipilih
          </h3>
          <p class="mx-auto mt-1 max-w-md text-xs text-slate-400">
            Terbitkan SPJ terlebih dahulu di modul Daftar SPJ agar lembar pertanggungjawaban Form Dinas 5 kolom dapat diproses oleh tim Accounting.
          </p>
        </div>
      {:else}
        {@const b = activeDetail.buckets}
        {@const diff = b.balanceDifferenceRp}
        {@const isClosed = activeDetail.status === 'CLOSED'}

        <!-- PRINT-ONLY COMPACT 1-PAGE A4 FORM DINAS -->
        <div class="hidden text-black print:block">
          <!-- Header: Nama PT & Alamat PT -->
          <div class="border-b-2 border-black pb-2">
            <h1 class="text-base font-extrabold tracking-wide uppercase">
              PT. SEMESTA JAYA TRANSPORT
            </h1>
            <p class="text-[11px]">Samarinda, Kalimantan Timur</p>
          </div>

          <!-- Judul Formulir -->
          <div class="my-3 text-center">
            <h2 class="text-sm font-extrabold tracking-wide uppercase underline">
              FORMULIR PERTANGGUNGJAWABAN DINAS (FORM DINAS)
            </h2>
          </div>

          <!-- Info SPJ, Armada, Odometer & BBM (Kompak 2 Kolom) -->
          <div class="mb-3 grid grid-cols-2 gap-x-6 gap-y-1 border border-slate-400 p-2.5 text-[10.5px] leading-tight">
            <div class="space-y-0.5">
              <div class="flex justify-between gap-2">
                <span class="font-semibold">Nomor SPJ</span>
                <span class="font-mono font-bold">{activeDetail.spjCode}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="font-semibold">Tanggal SPJ</span>
                <span>{formatDate(activeDetail.spjDate)}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="font-semibold">Customer / Tujuan</span>
                <span class="text-right">{activeDetail.customerName} — {activeDetail.destination}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="font-semibold">Armada / Crew</span>
                <span class="text-right">
                  {activeDetail.vehicle.plateNumber} ({activeDetail.driver.name}{activeDetail.assistantDriver ? ` & ${activeDetail.assistantDriver.name}` : ''})
                </span>
              </div>
            </div>

            <div class="space-y-0.5">
              <div class="flex justify-between gap-2">
                <span class="font-semibold">KM Berangkat / Tiba Tujuan</span>
                <span class="tabular-nums">
                  {formatNumber(activeDetail.kmDepart)} / {activeDetail.kmArrival !== null ? formatNumber(activeDetail.kmArrival) : '—'} km
                </span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="font-semibold">KM Ke Head Office</span>
                <span class="tabular-nums">
                  {activeDetail.kmReturnArrival !== null && activeDetail.kmReturnArrival !== undefined
                    ? `${formatNumber(activeDetail.kmReturnArrival)} km`
                    : '—'}
                </span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="font-semibold">Jarak Tempuh PP / Lama Dinas</span>
                <span class="font-bold tabular-nums">
                  {formatNumber(activeDetail.actualDistanceKm)} km ({activeDetail.actualDays} hari)
                </span>
              </div>
              <div class="flex justify-between gap-2">
                <span class="font-semibold">BBM (Berangkat / Sisa / Rasio)</span>
                <span class="tabular-nums">
                  {formatNumber(activeDetail.fuelStockDepart, 1)} L / {activeDetail.fuelStockRemaining !== null ? `${formatNumber(activeDetail.fuelStockRemaining, 1)} L` : '—'} / {formatNumber(activeDetail.kmPerLiter, 2)} km/L
                </span>
              </div>
            </div>
          </div>

          <!-- Tabel Rincian 5 Kolom Form Dinas (Semua Item Masuk, Kompak 1 Halaman) -->
          <table class="w-full border-collapse border border-black text-[10px]">
            <thead>
              <tr class="bg-slate-100">
                <th class="border border-black px-1.5 py-1 text-center w-6">No</th>
                <th class="border border-black px-1.5 py-1 text-left w-18">Tanggal</th>
                <th class="border border-black px-1.5 py-1 text-left">Uraian Pengeluaran</th>
                <th class="border border-black px-1.5 py-1 text-right">Transportasi</th>
                <th class="border border-black px-1.5 py-1 text-right">Hotel</th>
                <th class="border border-black px-1.5 py-1 text-right">Makan</th>
                <th class="border border-black px-1.5 py-1 text-right">Lain-lain</th>
                <th class="border border-black px-1.5 py-1 text-right">Uang Saku</th>
                <th class="border border-black px-1.5 py-1 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {#if activeDetail.ledgerItems.length === 0}
                <tr>
                  <td colspan="9" class="border border-black px-2 py-3 text-center">
                    Belum ada item pengeluaran tercatat.
                  </td>
                </tr>
              {:else}
                {#each activeDetail.ledgerItems as item, idx (item.uid)}
                  <tr>
                    <td class="border border-black px-1.5 py-1 text-center">{idx + 1}</td>
                    <td class="border border-black px-1.5 py-1 whitespace-nowrap">{formatDate(item.date)}</td>
                    <td class="border border-black px-1.5 py-1">
                      {item.description}{#if item.receiptNumber} <span class="font-mono">({item.receiptNumber})</span>{/if}
                    </td>
                    <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">
                      {item.transportasiRp > 0 ? formatRupiah(item.transportasiRp) : '—'}
                    </td>
                    <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">
                      {item.hotelRp > 0 ? formatRupiah(item.hotelRp) : '—'}
                    </td>
                    <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">
                      {item.makanRp > 0 ? formatRupiah(item.makanRp) : '—'}
                    </td>
                    <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">
                      {item.lainLainRp > 0 ? formatRupiah(item.lainLainRp) : '—'}
                    </td>
                    <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">
                      {item.uangSakuRp > 0 ? formatRupiah(item.uangSakuRp) : '—'}
                    </td>
                    <td class="border border-black px-1.5 py-1 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatRupiah(item.rowTotalRp)}
                    </td>
                  </tr>
                {/each}
              {/if}
            </tbody>
            <tfoot>
              <tr class="bg-slate-100 font-bold">
                <td colspan="3" class="border border-black px-1.5 py-1 text-right">TOTAL BIAYA</td>
                <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">{formatRupiah(activeDetail.buckets.transportasiRp)}</td>
                <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">{formatRupiah(activeDetail.buckets.hotelRp)}</td>
                <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">{formatRupiah(activeDetail.buckets.makanRp)}</td>
                <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">{formatRupiah(activeDetail.buckets.lainLainRp)}</td>
                <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">{formatRupiah(activeDetail.buckets.uangSakuRp)}</td>
                <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">{formatRupiah(activeDetail.buckets.totalExpensesRp)}</td>
              </tr>
              <tr>
                <td colspan="8" class="border border-black px-1.5 py-1 text-right font-semibold">UANG MUKA JALAN</td>
                <td class="border border-black px-1.5 py-1 text-right font-bold tabular-nums whitespace-nowrap">{formatRupiah(activeDetail.buckets.cashAdvanceRp)}</td>
              </tr>
              <tr class="bg-slate-100 font-bold">
                <td colspan="8" class="border border-black px-1.5 py-1 text-right">
                  {activeDetail.buckets.balanceDifferenceRp >= 0
                    ? 'SISA LEBIH UANG MUKA (KEMBALI KE KAS)'
                    : 'SISA KURANG UANG MUKA (REIMBURSE KE DRIVER)'}
                </td>
                <td class="border border-black px-1.5 py-1 text-right tabular-nums whitespace-nowrap">
                  {formatRupiah(activeDetail.buckets.balanceDifferenceRp)}
                </td>
              </tr>
            </tfoot>
          </table>

          {#if activeDetail.notes}
            <p class="mt-2 text-[10px]"><span class="font-semibold">Catatan:</span> {activeDetail.notes}</p>
          {/if}

          <!-- Blok Tanda Tangan Kompak (1 Halaman) -->
          <div class="mt-6 grid grid-cols-3 gap-6 text-center text-[10.5px]">
            <div>
              <p>Dibuat / Diserahkan Oleh,</p>
              <div class="h-12"></div>
              <p class="font-bold underline">{activeDetail.driver.name}</p>
              <p>Driver ({activeDetail.vehicle.plateNumber})</p>
            </div>
            <div>
              <p>Diverifikasi Oleh,</p>
              <div class="h-12"></div>
              <p class="font-bold underline">{auth.user?.name ?? activeDetail.verifier?.name ?? '........................'}</p>
              <p>{auth.user?.role ? ROLE_LABEL[auth.user.role] : 'Accounting'}</p>
            </div>
            <div>
              <p>Disetujui Oleh,</p>
              <div class="h-12"></div>
              <p class="font-bold underline">{activeDetail.approver?.name ?? (activeDetail as any).defaultApprover?.name ?? '........................'}</p>
              <p>{(activeDetail.approver as { role?: { name?: string } } | null)?.role?.name ?? (activeDetail as any).defaultApprover?.role?.name ?? 'Manager'}</p>
            </div>
          </div>
        </div>

        <!-- ON-SCREEN WORKSHEET (HIDDEN SAAT CETAK AGAR PRINT 1 HALAMAN BERSIH) -->
        <div class="no-print space-y-5">
        <!-- 1. SPJ & Operational Trip Metadata + Odometer OCR Audit -->
        <div class="grid gap-4 lg:grid-cols-3">
          <!-- Identitas Perjalanan & Armada -->
          <div class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Identitas SPJ &amp; Armada
            </p>
            <div class="mt-3 space-y-2 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-500">Nomor SPJ</span>
                <span class="font-mono font-bold text-slate-900 dark:text-white">{activeDetail.spjCode}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-500">Customer &amp; Tujuan</span>
                <span class="text-right font-semibold text-slate-800 dark:text-slate-200">
                  {activeDetail.customerName} → {activeDetail.destination}
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-500">Unit Kendaraan</span>
                <span class="font-mono font-bold text-slate-900 dark:text-white">
                  {activeDetail.vehicle.plateNumber} ({activeDetail.vehicle.vehicleType})
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-500">Crew Bertugas</span>
                <span class="text-right font-semibold text-slate-800 dark:text-slate-200">
                  {activeDetail.driver.name}
                  {#if activeDetail.assistantDriver}
                    + {activeDetail.assistantDriver.name}
                  {/if}
                </span>
              </div>
            </div>
          </div>

          <!-- Odometer, Jarak & Audit Gemini Vision OCR -->
          <div class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div class="flex items-center justify-between">
              <p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Odometer &amp; Audit AI OCR
              </p>
              {#if activeDetail.departIsManualOverride || activeDetail.arrivalIsManualOverride}
                <span class="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                   Koreksi Manual Driver
                </span>
              {/if}
            </div>
            <div class="mt-3 space-y-2 text-xs">
              <div class="flex items-center justify-between">
                <span class="text-slate-500">KM Berangkat</span>
                <div class="flex items-center gap-2">
                  <span class="font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatNumber(activeDetail.kmDepart)} km
                  </span>
                  {#if activeDetail.departOdometerPhotoUrl}
                    <button
                      type="button"
                      onclick={() =>
                        openLightbox(
                          activeDetail!.departOdometerPhotoUrl,
                          `Foto Odometer Berangkat — ${activeDetail!.spjCode}`,
                          `KM tercatat: ${formatNumber(activeDetail!.kmDepart)} km`
                        )}
                      class="no-print inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-600 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300"
                    >
                      <Camera class="size-3" /> Zoom
                    </button>
                  {/if}
                </div>
              </div>

              <div class="flex items-center justify-between">
                <span class="text-slate-500">KM Tiba Tujuan</span>
                <div class="flex items-center gap-2">
                  <span class="font-bold tabular-nums text-slate-900 dark:text-white">
                    {activeDetail.kmArrival !== null ? `${formatNumber(activeDetail.kmArrival)} km` : 'Belum diisi'}
                  </span>
                  {#if activeDetail.arrivalOdometerPhotoUrl}
                    <button
                      type="button"
                      onclick={() =>
                        openLightbox(
                          activeDetail!.arrivalOdometerPhotoUrl,
                          `Foto Odometer Tiba Tujuan — ${activeDetail!.spjCode}`,
                          `KM tiba: ${activeDetail!.kmArrival ?? '-'} km`
                        )}
                      class="no-print inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-600 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300"
                    >
                      <Camera class="size-3" /> Zoom
                    </button>
                  {/if}
                </div>
              </div>

              <div class="flex items-center justify-between">
                <span class="text-slate-500">KM Ke Head Office</span>
                <div class="flex items-center gap-2">
                  <span class="font-bold tabular-nums text-teal-700 dark:text-teal-300">
                    {activeDetail.kmReturnArrival !== null && activeDetail.kmReturnArrival !== undefined
                      ? `${formatNumber(activeDetail.kmReturnArrival)} km`
                      : 'Belum tiba HO'}
                  </span>
                  {#if activeDetail.returnArrivalOdometerPhotoUrl}
                    <button
                      type="button"
                      onclick={() =>
                        openLightbox(
                          activeDetail!.returnArrivalOdometerPhotoUrl ?? null,
                          `Foto Odometer Tiba Head Office — ${activeDetail!.spjCode}`,
                          `KM tiba HO: ${activeDetail!.kmReturnArrival ?? '-'} km`
                        )}
                      class="no-print inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700 hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300"
                    >
                      <Camera class="size-3" /> Zoom
                    </button>
                  {/if}
                </div>
              </div>

              <div class="flex justify-between">
                <span class="text-slate-500">Jarak Tempuh Aktual</span>
                <span class="font-bold tabular-nums text-brand-600 dark:text-brand-400">
                  {formatNumber(activeDetail.actualDistanceKm)} km ({activeDetail.actualDays} hari)
                </span>
              </div>
            </div>
          </div>

          <!-- Efisiensi & Rantai Stok BBM -->
          <div class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Konsumsi &amp; Rantai BBM
            </p>
            <div class="mt-3 space-y-2 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-500">Stok Berangkat (Awal + HOME)</span>
                <span class="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                  {formatNumber(activeDetail.fuelStockDepart, 2)} L
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-500">Sisa Sounding Tangki Tiba</span>
                <span class="font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {activeDetail.fuelStockRemaining !== null
                    ? `${formatNumber(activeDetail.fuelStockRemaining, 2)} L`
                    : 'Belum diisi'}
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-500">BBM Terpakai &amp; Rasio</span>
                <span class="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                  {formatNumber(activeDetail.fuelUsedLiter, 2)} L ({formatNumber(activeDetail.kmPerLiter, 2)} km/L)
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-500">Harga Rata-rata Tertimbang</span>
                <span class="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                  {formatRupiah(activeDetail.fuelAvgPrice)} / L
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. Ringkasan 5 Kolom Standar Form Dinas + Sisa Lebih/Kurang Banner -->
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {#each [
            { label: '1. Transportasi', val: b.transportasiRp, sub: 'BBM + Biaya Transp.' },
            { label: '2. Hotel', val: b.hotelRp, sub: 'Penginapan Crew' },
            { label: '3. Makan', val: b.makanRp, sub: 'Uang Makan + Nota' },
            { label: '4. Lain-lain', val: b.lainLainRp, sub: 'Tol, Ferry, Ban, Service' },
            { label: '5. Uang Saku', val: b.uangSakuRp, sub: 'Uang Saku Crew' }
          ] as col (col.label)}
            <div class="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p class="text-xs font-bold text-slate-700 dark:text-slate-200">{col.label}</p>
              <p class="mt-1.5 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatRupiah(col.val)}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-400">{col.sub}</p>
            </div>
          {/each}
        </div>

        <!-- Rekonsiliasi Uang Muka vs Realisasi Biaya Banner -->
        <div
          class="flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center
            {diff > 0
              ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10'
              : diff < 0
                ? 'border-rose-200 bg-rose-50/70 dark:border-rose-500/30 dark:bg-rose-500/10'
                : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900'}"
        >
          <div class="flex flex-wrap items-center gap-6">
            <div>
              <p class="text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Uang Muka Jalan
              </p>
              <p class="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {formatRupiah(b.cashAdvanceRp)}
              </p>
            </div>

            <span class="text-lg font-bold text-slate-400">−</span>

            <div>
              <p class="text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Total Biaya (5 Kolom)
              </p>
              <p class="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {formatRupiah(b.totalExpensesRp)}
              </p>
            </div>

            <span class="text-lg font-bold text-slate-400">=</span>

            <div>
              <p class="text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Sisa Lebih / (Kurang)
              </p>
              <p
                class="mt-0.5 text-xl font-extrabold tabular-nums
                  {diff > 0
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : diff < 0
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-slate-800 dark:text-white'}"
              >
                {diff < 0 ? `(${formatRupiah(Math.abs(diff))})` : formatRupiah(diff)}
              </p>
            </div>
          </div>

          <div class="text-xs font-semibold sm:text-right">
            {#if diff > 0}
              <p class="text-emerald-800 dark:text-emerald-200">SISA LEBIH UANG MUKA</p>
              <p class="font-normal text-emerald-700/80 dark:text-emerald-300/80">
                Driver wajib mengembalikan selisih kas ke Accounting.
              </p>
            {:else if diff < 0}
              <p class="text-rose-800 dark:text-rose-200">KURANG BAYAR (REIMBURSE)</p>
              <p class="font-normal text-rose-700/80 dark:text-rose-300/80">
                Accounting membayar penggantian kekurangan biaya ke Driver.
              </p>
            {:else}
              <p class="text-slate-700 dark:text-slate-200">SALDO NIHIL / PAS</p>
              <p class="font-normal text-slate-500">Uang muka sama persis dengan total pengeluaran.</p>
            {/if}
          </div>
        </div>

        <!-- 3. Tabel Buku Besar 5 Kolom FORM DINAS (Mirrors FORM DINAS.xlsx) -->
        <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 class="text-base font-bold text-slate-900 dark:text-white">
                Rincian Pertanggungjawaban Perjalanan Dinas (`FORM DINAS`)
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                 Seluruh transaksi BBM, uang dinas crew, biaya jalan, dan service armada selama trip berlangsung.
              </p>
            </div>
            <span class="no-print text-xs font-medium text-slate-400">
              {activeDetail.receiptPhotosCount} lampiran foto/nota
            </span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs sm:text-sm">
              <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <tr>
                  <th class="px-4 py-3">No</th>
                  <th class="px-4 py-3">Tanggal</th>
                  <th class="px-4 py-3">Uraian Pengeluaran</th>
                  <th class="px-3 py-3 text-right">Transportasi</th>
                  <th class="px-3 py-3 text-right">Hotel</th>
                  <th class="px-3 py-3 text-right">Makan</th>
                  <th class="px-3 py-3 text-right">Lain-lain</th>
                  <th class="px-3 py-3 text-right">Uang Saku</th>
                  <th class="px-4 py-3 text-right">Jumlah</th>
                  <th class="no-print px-4 py-3 text-right">Nota / Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
                {#if activeDetail.ledgerItems.length === 0}
                  <tr>
                    <td colspan="10" class="px-4 py-12 text-center text-slate-400">
                      Belum ada item pengeluaran tercatat pada SPJ ini.
                    </td>
                  </tr>
                {:else}
                  {#each activeDetail.ledgerItems as item, idx (item.uid)}
                    <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td class="px-4 py-3 text-slate-400">{idx + 1}</td>
                      <td class="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {formatDate(item.date)}
                      </td>
                      <td class="px-4 py-3">
                        <p class="font-medium text-slate-900 dark:text-slate-100">{item.description}</p>
                        {#if item.receiptNumber}
                          <p class="font-mono text-[11px] text-slate-400">Nota: {item.receiptNumber}</p>
                        {/if}
                      </td>
                      <td class="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {item.transportasiRp > 0 ? formatRupiah(item.transportasiRp) : '—'}
                      </td>
                      <td class="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {item.hotelRp > 0 ? formatRupiah(item.hotelRp) : '—'}
                      </td>
                      <td class="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {item.makanRp > 0 ? formatRupiah(item.makanRp) : '—'}
                      </td>
                      <td class="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {item.lainLainRp > 0 ? formatRupiah(item.lainLainRp) : '—'}
                      </td>
                      <td class="px-3 py-3 text-right tabular-nums text-slate-700 whitespace-nowrap dark:text-slate-300">
                        {item.uangSakuRp > 0 ? formatRupiah(item.uangSakuRp) : '—'}
                      </td>
                      <td class="px-4 py-3 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap dark:text-white">
                        {formatRupiah(item.rowTotalRp)}
                      </td>
                      <td class="no-print px-4 py-3 text-right whitespace-nowrap">
                        <div class="inline-flex items-center justify-end gap-1.5">
                          {#if item.receiptPhotoUrl}
                            <button
                              type="button"
                              title="Perbesar foto struk / nota (1x/2x/3x)"
                              onclick={() =>
                                openLightbox(
                                  item.receiptPhotoUrl,
                                  item.description,
                                  `${activeDetail!.spjCode} • ${formatRupiah(item.rowTotalRp)}`
                                )}
                              class="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                            >
                              <ZoomIn class="size-3.5" /> Zoom
                            </button>
                          {/if}
                          {#if item.sourceType === 'EXPENSE' && item.canDelete && auth.can('form_dinas', 'edit')}
                            <button
                              type="button"
                              title="Edit catatan / item biaya"
                              aria-label="Edit catatan / item biaya"
                              onclick={() => openEditExpenseModal(item)}
                              class="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                            >
                              <Pencil class="size-3.5" />
                            </button>
                          {/if}
                          {#if item.canDelete && auth.can('form_dinas', 'edit')}
                            <button
                              type="button"
                              title="Hapus item biaya"
                              aria-label="Hapus item biaya"
                              onclick={() =>
                                (deleteExpenseConfirm = {
                                  expenseId: item.sourceId,
                                  description: item.description,
                                  amountRp: item.rowTotalRp
                                })}
                              class="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/15"
                            >
                              <Trash2 class="size-3.5" />
                            </button>
                          {/if}
                        </div>
                      </td>
                    </tr>
                  {/each}
                {/if}
              </tbody>
              <tfoot class="border-t-2 border-slate-200 bg-slate-50/90 font-bold tabular-nums dark:border-slate-700 dark:bg-slate-800/60">
                <tr>
                  <td colspan="3" class="px-4 py-3 text-right uppercase">Subtotal Per Kategori</td>
                  <td class="px-3 py-3 text-right whitespace-nowrap">{formatRupiah(b.transportasiRp)}</td>
                  <td class="px-3 py-3 text-right whitespace-nowrap">{formatRupiah(b.hotelRp)}</td>
                  <td class="px-3 py-3 text-right whitespace-nowrap">{formatRupiah(b.makanRp)}</td>
                  <td class="px-3 py-3 text-right whitespace-nowrap">{formatRupiah(b.lainLainRp)}</td>
                  <td class="px-3 py-3 text-right whitespace-nowrap">{formatRupiah(b.uangSakuRp)}</td>
                  <td class="px-4 py-3 text-right text-slate-900 whitespace-nowrap dark:text-white">
                    {formatRupiah(b.totalExpensesRp)}
                  </td>
                  <td class="no-print"></td>
                </tr>
                <tr class="border-t border-slate-200/80 dark:border-slate-700/80">
                  <td colspan="8" class="px-4 py-2.5 text-right text-slate-500 uppercase dark:text-slate-400">
                    Uang Muka Perjalanan (Cash Advance)
                  </td>
                  <td class="px-4 py-2.5 text-right whitespace-nowrap">{formatRupiah(b.cashAdvanceRp)}</td>
                  <td class="no-print"></td>
                </tr>
                <tr class="border-t border-slate-200/80 text-sm dark:border-slate-700/80">
                  <td colspan="8" class="px-4 py-3 text-right uppercase">
                    Sisa Lebih / (Kurang) Uang Muka
                  </td>
                  <td
                    class="px-4 py-3 text-right whitespace-nowrap
                      {diff > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : diff < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : ''}"
                  >
                    {diff < 0 ? `(${formatRupiah(Math.abs(diff))})` : formatRupiah(diff)}
                  </td>
                  <td class="no-print"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <!-- 4. Panel Kalibrasi Kedatangan, Kalkulator Uang Dinas & Pengesahan Accounting (no-print) -->
        {#if !isClosed}
          <div class="no-print grid gap-5 lg:grid-cols-2">
            <!-- Kalkulator Uang Dinas Crew (PRD Section 2.3) -->
            <div class="rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div class="flex items-center justify-between">
                <div>
                  <h3 class="text-base font-bold text-slate-900 dark:text-white">
                    Perhitungan Uang Dinas Crew (`Uang Makan` &amp; `Uang Saku`)
                  </h3>
                  <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Dihitung otomatis untuk Driver Utama {activeDetail.assistantDriver ? '+ Asisten Driver' : ''}.
                  </p>
                </div>
              </div>

              <div class="mt-4 grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label for="ws-days" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Hari Aktual Trip
                  </label>
                  <input
                    id="ws-days"
                    type="number"
                    min="1"
                    bind:value={wsActualDays}
                    class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold tabular-nums focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label for="ws-meal" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Uang Makan / Hari
                  </label>
                  <input
                    id="ws-meal"
                    type="number"
                    min="0"
                    step="5000"
                    bind:value={wsMealRate}
                    class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label for="ws-pocket" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Uang Saku / Hari
                  </label>
                  <input
                    id="ws-pocket"
                    type="number"
                    min="0"
                    step="5000"
                    bind:value={wsPocketRate}
                    class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {#if auth.can('form_dinas', 'edit')}
                <div class="mt-4 flex justify-end">
                  <button
                    type="button"
                    disabled={generatingAllowance}
                    onclick={handleGenerateAllowances}
                    class="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-bold text-brand-700 transition hover:bg-brand-100 disabled:opacity-50 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                  >
                    {#if generatingAllowance}
                      <LoaderCircle class="size-3.5 animate-spin" /> Menghitung...
                    {:else}
                      <WandSparkles class="size-3.5" /> Hitung &amp; Terapkan Uang Dinas
                    {/if}
                  </button>
                </div>
              {/if}
            </div>

            <!-- Verifikasi Akhir Kedatangan & Penguncian Settlement -->
            <div class="rounded-3xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 class="text-base font-bold text-slate-900 dark:text-white">
                Verifikasi Akhir Odometer, Sisa BBM &amp; Penutupan SPJ
              </h3>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Pastikan KM Tiba dan Sisa BBM Tangki sudah benar sebelum mengunci SPJ (`CLOSED`).
              </p>

              <div class="mt-4 grid gap-3.5 sm:grid-cols-3">
                <div>
                  <label for="ws-arr-date" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tanggal Tiba
                  </label>
                  <input
                    id="ws-arr-date"
                    type="date"
                    bind:value={wsArrivalDate}
                    class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label for="ws-km-arr" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    KM Tiba (≥ {formatNumber(activeDetail.kmDepart)})
                  </label>
                  <input
                    id="ws-km-arr"
                    type="number"
                    min={activeDetail.kmDepart}
                    placeholder="Contoh: 184500"
                    bind:value={wsKmArrival}
                    class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold tabular-nums focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <div>
                  <label for="ws-fuel-rem" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Sisa BBM Tangki (Liter)
                  </label>
                  <input
                    id="ws-fuel-rem"
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="Contoh: 35.5"
                    bind:value={wsFuelRemaining}
                    class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold tabular-nums focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div class="mt-3.5">
                <label for="ws-notes" class="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Catatan Settlement Accounting
                </label>
                <input
                  id="ws-notes"
                  type="text"
                  bind:value={wsNotes}
                  placeholder="Catatan pengembalian sisa uang muka / nomor bukti kas..."
                  class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div class="mt-5 flex flex-wrap justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                {#if auth.can('form_dinas', 'edit')}
                  <button
                    type="button"
                    disabled={verifyingSpj || approvingSpj}
                    onclick={handleVerifyAccounting}
                    class="inline-flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-xs font-bold text-brand-700 transition hover:bg-brand-100 disabled:opacity-50 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                  >
                    {#if verifyingSpj}
                      <LoaderCircle class="size-4 animate-spin" /> Memverifikasi...
                    {:else}
                      <CheckCircle2 class="size-4" /> Verifikasi Accounting
                    {/if}
                  </button>
                {/if}

                {#if auth.can('form_dinas', 'approve')}
                  <button
                    type="button"
                    disabled={approvingSpj || verifyingSpj}
                    onclick={openApproveConfirmation}
                    class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/25 transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-50"
                  >
                    <Lock class="size-4" /> Setujui &amp; Tutup SPJ (CLOSED)
                  </button>
                {/if}
              </div>
            </div>
          </div>
        {:else}
          <!-- Immutable Lock Audit Banner when CLOSED -->
          <div class="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <div class="flex items-center gap-3.5">
              <div class="flex size-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <Lock class="size-5" />
              </div>
              <div>
                <p class="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  Dokumen SPJ &amp; Form Dinas Terkunci Permanen (`CLOSED`)
                </p>
                <p class="text-xs text-emerald-700/80 dark:text-emerald-300/80">
                  Tanggal Settlement: {formatDate(activeDetail.settlementDate)}
                  {#if activeDetail.verifier} • Diverifikasi: {activeDetail.verifier.name}{/if}
                  {#if activeDetail.approver} • Disetujui: {activeDetail.approver.name}{/if}
                </p>
              </div>
            </div>
          </div>
        {/if}
        </div>
      {/if}
    </div>
  {/if}
</div>

<!-- ========================================================= -->
<!-- MODAL: TAMBAH ITEM BIAYA FORM DINAS (WIDESCREEN 5XL)      -->
<!-- ========================================================= -->
{#if expenseModalOpen && activeDetail}
  {@const previewDiff = activeDetail.buckets.balanceDifferenceRp - (Number(expAmount) || 0)}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingExpense) expenseModalOpen = false;
    }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] lg:grid-cols-[290px_1fr] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Left Dark 3D Preview Panel -->
      <div class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-7 text-white lg:flex">
        <div
          class="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:28px_28px]"
        ></div>
        <div class="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-emerald-500/25 blur-3xl"></div>

        <div class="relative">
          <span class="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold text-slate-300">
            <Sparkles class="size-3 text-emerald-400" />
            Simulasi Saldo Form Dinas
          </span>

          <div class="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-5 backdrop-blur-md">
            <p class="font-mono text-xs font-bold text-emerald-300">{activeDetail.spjCode}</p>
            <p class="mt-1 text-sm font-bold text-white">
              {expDesc.trim() || 'Uraian Pengeluaran Baru'}
            </p>
            <p class="mt-3 text-2xl font-extrabold tabular-nums text-white">
              {formatRupiah(Number(expAmount) || 0)}
            </p>
            <span class="mt-2 inline-block rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              Kolom: {activeExpenseOption.label}
            </span>

            <div class="mt-4 border-t border-white/10 pt-3.5 text-xs">
              <p class="text-slate-400">Estimasi Sisa Lebih/(Kurang) Baru:</p>
              <p
                class="mt-1 text-base font-extrabold tabular-nums {previewDiff >= 0 ? 'text-emerald-300' : 'text-rose-300'}"
              >
                {previewDiff < 0
                  ? `(${formatRupiah(Math.abs(previewDiff))})`
                  : formatRupiah(previewDiff)}
              </p>
            </div>
          </div>
        </div>

        <div class="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs text-slate-300">
          {activeExpenseOption.hint}
        </div>
      </div>

      <!-- Right Form Panel -->
      <div class="flex max-h-[88vh] flex-col overflow-hidden">
        <div class="flex items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-8 dark:border-slate-800">
          <div>
            <h3 class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              {editingExpenseId !== null ? 'Edit Item Biaya Form Dinas' : 'Tambah Item Biaya Form Dinas'}
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {editingExpenseId !== null
                ? 'Perbarui tanggal, kelompok biaya, keterangan, nomor nota, atau nominal.'
                : 'Tambahkan nota/pengeluaran perjalanan ke salah satu dari 5 kolom akuntansi.'}
            </p>
          </div>
          <button
            type="button"
            onclick={() => (expenseModalOpen = false)}
            class="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Tutup"
          >
            <X class="size-5" />
          </button>
        </div>

        <form onsubmit={handleSaveExpense} class="flex flex-1 flex-col overflow-y-auto" novalidate>
          <div class="space-y-5 px-7 py-6 sm:px-8">
            {#if expFormError}
              <div class="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                <TriangleAlert class="size-4 shrink-0" />
                <span>{expFormError}</span>
              </div>
            {/if}

            <!--Pilih Kelompok 5 Kolom Form Dinas -->
            <div>
              <span class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                Kolom Form Dinas
              </span>
              <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {#each EXPENSE_GROUPS as g (g.key)}
                  {@const selected = expOptionKey === g.key}
                  <button
                    type="button"
                    onclick={() => {
                      expOptionKey = g.key;
                      expGroup = g.code;
                    }}
                    class="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition
                      {selected
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'}"
                  >
                    <span class="truncate">{g.label}</span>
                    {#if selected}<Check class="size-3.5 shrink-0" />{/if}
                  </button>
                {/each}
              </div>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="e-date" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Tanggal Nota
                </label>
                <div class="relative">
                  <Calendar class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="e-date"
                    type="date"
                    bind:value={expDate}
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label for="e-amount" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Nominal Biaya (Rp)
                </label>
                <div class="relative">
                  <span class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    Rp
                  </span>
                  <input
                    id="e-amount"
                    type="text"
                    inputmode="numeric"
                    placeholder="0"
                    value={expAmount > 0 ? formatNumber(expAmount) : ''}
                    oninput={handleExpAmountInput}
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm font-semibold tabular-nums text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div class="space-y-4">
              <div>
                <label for="e-desc" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Uraian / Keterangan Biaya
                </label>
                <textarea
                  id="e-desc"
                  rows="3"
                  bind:value={expDesc}
                  placeholder={activeExpenseOption.placeholder}
                  class="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                ></textarea>
              </div>

              <div>
                <label for="e-no" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Nomor Nota / Kwitansi <span class="font-normal text-slate-400 normal-case">(Opsional)</span>
                </label>
                <div class="relative">
                  <Hash class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="e-no"
                    type="text"
                    bind:value={expReceiptNo}
                    placeholder="Contoh: INV-0092"
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="mt-auto flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-950/40">
            <button
              type="button"
              onclick={() => (expenseModalOpen = false)}
              class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingExpense}
              class="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
            >
              {#if savingExpense}
                <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
              {:else}
                <Save class="size-4" /> Tambahkan ke Form Dinas
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

<!-- ========================================================= -->
<!-- MODAL: KONFIRMASI TUTUP SPJ & UPDATE RANTAI ARMADA (4XL)  -->
<!-- ========================================================= -->
{#if approveModalOpen && activeDetail}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !approvingSpj) approveModalOpen = false;
    }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="border-b border-slate-100 px-7 py-5 sm:px-8 dark:border-slate-800">
        <div class="flex items-center gap-3.5">
          <div class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            <Lock class="size-6" />
          </div>
          <div>
            <h3 class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              Setujui Settlement &amp; Kunci SPJ (`CLOSED`)
            </h3>
            <p class="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              Transaksi atomik database (`FOR UPDATE`) akan mengunci <strong>{activeDetail.spjCode}</strong> dan memperbarui master kendaraan <strong>{activeDetail.vehicle.plateNumber}</strong>.
            </p>
          </div>
        </div>
      </div>

      <div class="space-y-4 px-7 py-6 sm:px-8">
        <p class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
          Perubahan Rantai Master Kendaraan ({activeDetail.vehicle.plateNumber}) untuk SPJ Berikutnya:
        </p>

        <div class="grid gap-3 sm:grid-cols-3">
          <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <p class="text-xs text-slate-500">Odometer (`current_km`)</p>
            <div class="mt-1.5 flex items-center gap-2 font-bold tabular-nums">
              <span class="text-xs text-slate-400 line-through">{formatNumber(activeDetail.vehicle.currentKm)}</span>
              <ArrowRight class="size-3.5 text-emerald-500" />
              <span class="text-base text-slate-900 dark:text-white">{formatNumber(Number(wsKmArrival))} km</span>
            </div>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <p class="text-xs text-slate-500">Stok BBM (`current_fuel_stock`)</p>
            <div class="mt-1.5 flex items-center gap-2 font-bold tabular-nums">
              <span class="text-xs text-slate-400 line-through">{formatNumber(activeDetail.vehicle.currentFuelStock, 2)} L</span>
              <ArrowRight class="size-3.5 text-emerald-500" />
              <span class="text-base text-amber-600 dark:text-amber-400">{formatNumber(Number(wsFuelRemaining), 2)} L</span>
            </div>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <p class="text-xs text-slate-500">Harga Rata-rata BBM</p>
            <div class="mt-1.5 flex items-center gap-2 font-bold tabular-nums">
              <span class="text-base text-slate-900 dark:text-white">{formatRupiah(activeDetail.fuelAvgPrice)}/L</span>
            </div>
          </div>
        </div>

        <div class="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <strong>Perhatian:</strong> Setelah berstatus <code>CLOSED</code>, seluruh data biaya, BBM, dan uang dinas pada SPJ ini bersifat <strong>immutable</strong> (terkunci permanen dan tidak dapat diedit/dihapus lagi).
        </div>
      </div>

      <div class="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-950/40">
        <button
          type="button"
          disabled={approvingSpj}
          onclick={() => (approveModalOpen = false)}
          class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={approvingSpj}
          onclick={executeApproveAndClose}
          class="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
        >
          {#if approvingSpj}
            <LoaderCircle class="size-4 animate-spin" /> Mengunci SPJ...
          {:else}
            <Lock class="size-4" /> Ya, Setujui &amp; Kunci SPJ
          {/if}
        </button>
      </div>
    </div>
  </div>
{/if}

<!-- ========================================================= -->
<!-- MODAL: KONFIRMASI HAPUS ITEM BIAYA (2XL)                  -->
<!-- ========================================================= -->
{#if deleteExpenseConfirm}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !deletingExpense) deleteExpenseConfirm = null;
    }}
    class="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="p-7 sm:p-8">
        <div class="flex items-start gap-4">
          <div class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400">
            <Trash2 class="size-6" />
          </div>
          <div>
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">
              Hapus item biaya "{deleteExpenseConfirm.description}"?
            </h3>
            <p class="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Item senilai <strong>{formatRupiah(deleteExpenseConfirm.amountRp)}</strong> akan dihapus dari perhitungan Form Dinas SPJ ini.
            </p>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-950/40">
        <button
          type="button"
          disabled={deletingExpense}
          onclick={() => (deleteExpenseConfirm = null)}
          class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={deletingExpense}
          onclick={executeDeleteExpense}
          class="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
        >
          {#if deletingExpense}
            <LoaderCircle class="size-4 animate-spin" /> Menghapus...
          {:else}
            <Trash2 class="size-4" /> Ya, Hapus
          {/if}
        </button>
      </div>
    </div>
  </div>
{/if}
