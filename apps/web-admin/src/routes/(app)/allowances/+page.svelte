<script lang="ts">
  import { onMount } from "svelte";
  import { fade, fly, scale } from "svelte/transition";
  import { auth } from "#lib/stores/auth.svelte";
  import NumberTicker from "#lib/components/ui/NumberTicker.svelte";
  import {
    Wallet,
    Calculator,
    Truck,
    FileText,
    Users,
    User,
    Plus,
    Minus,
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
    Calendar,
    Utensils,
    Coins,
    Lock,
    Sparkles,
    Check,
    ArrowUpRight,
    RotateCcw,
    ExternalLink,
  } from "@lucide/svelte";

  const API_BASE =
    import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api/v1";

  const DEFAULT_MEAL_RATE = 75000;
  const DEFAULT_POCKET_RATE = 50000;
  const DAY_PRESETS = [1, 2, 3, 4, 5, 7, 10];

  type TabKey = "logs" | "spj_matrix";
  type CrewRole = "DRIVER" | "ASISTEN_DRIVER";
  type CalcMode = "BATCH_SPJ" | "SINGLE_CREW";

  interface DriverBrief {
    id: number;
    nik: string;
    name: string;
    position: CrewRole;
    phone?: string | null;
  }

  interface SpjOption {
    id: number;
    spjNumber: number;
    spjCode: string;
    spjDate: string;
    departDate: string;
    arrivalDate: string | null;
    estDays: number;
    actualDays: number;
    suggestedActualDays: number;
    customerName: string;
    destination: string;
    status: string;
    cashAdvanceRp: number;
    totalAllowanceRp: number;
    allowanceCount: number;
    vehicle: {
      id: number;
      vehicleCode: string;
      plateNumber: string;
      vehicleType: string;
    };
    driver: DriverBrief;
    assistantDriver: DriverBrief | null;
  }

  interface AllowanceRow {
    id: number;
    spjId: number;
    driverId: number;
    roleType: CrewRole;
    daysData: number;
    daysActual: number;
    mealAllowancePerDay: number;
    totalMealRp: number;
    pocketMoneyPerDay: number;
    totalPocketMoneyRp: number;
    totalAllowanceRp: number;
    createdAt: string;
    driver: DriverBrief;
    spj: {
      id: number;
      spjNumber: number;
      spjCode: string;
      spjDate: string;
      departDate: string;
      arrivalDate: string | null;
      estDays: number;
      actualDays: number;
      customerName: string;
      destination: string;
      status: string;
      cashAdvanceRp: number;
      vehicle: {
        id: number;
        vehicleCode: string;
        plateNumber: string;
        vehicleType: string;
      };
    } | null;
    isLockedByClosedSpj: boolean;
  }

  // Active Tab
  let activeTab = $state<TabKey>("logs");

  // Data States
  let allowances = $state<AllowanceRow[]>([]);
  let openSpjs = $state<SpjOption[]>([]);
  let allSpjs = $state<SpjOption[]>([]);
  let drivers = $state<DriverBrief[]>([]);
  let loading = $state(true);
  let error = $state("");

  // Floating Toast
  let toast = $state<{ type: "success" | "error"; message: string } | null>(
    null,
  );
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function showToast(message: string, type: "success" | "error" = "success") {
    toast = { type, message };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast = null;
    }, 3600);
  }

  // Filter & Search States (Tab 1)
  let query = $state("");
  let roleFilter = $state<"ALL" | CrewRole>("ALL");
  let spjFilter = $state<string>("ALL");

  // KPI Metrics (Svelte 5 $derived)
  const totalAllowanceRows = $derived(allowances.length);
  const totalMealSumRp = $derived(
    allowances.reduce((sum, r) => sum + (Number(r.totalMealRp) || 0), 0),
  );
  const totalPocketSumRp = $derived(
    allowances.reduce((sum, r) => sum + (Number(r.totalPocketMoneyRp) || 0), 0),
  );
  const grandTotalAllowanceRp = $derived(
    allowances.reduce((sum, r) => sum + (Number(r.totalAllowanceRp) || 0), 0),
  );
  const uncalculatedOpenSpjCount = $derived(
    openSpjs.filter((s) => s.allowanceCount === 0).length,
  );

  const filteredAllowances = $derived(
    allowances.filter((r) => {
      const matchRole = roleFilter === "ALL" || r.roleType === roleFilter;
      const matchSpj = spjFilter === "ALL" || String(r.spjId) === spjFilter;
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        r.driver.name.toLowerCase().includes(q) ||
        r.driver.nik.toLowerCase().includes(q) ||
        (r.spj?.spjCode.toLowerCase().includes(q) ?? false) ||
        (r.spj?.destination.toLowerCase().includes(q) ?? false) ||
        (r.spj?.vehicle.plateNumber.toLowerCase().includes(q) ?? false) ||
        (r.spj?.vehicle.vehicleCode.toLowerCase().includes(q) ?? false);
      return matchRole && matchSpj && matchQuery;
    }),
  );

  // Tab 2: Per-SPJ Allowance Matrix
  const spjAllowanceMatrix = $derived(
    allSpjs.map((spj) => {
      const rows = allowances.filter((a) => a.spjId === spj.id);
      const mealSum = rows.reduce(
        (s, a) => s + (Number(a.totalMealRp) || 0),
        0,
      );
      const pocketSum = rows.reduce(
        (s, a) => s + (Number(a.totalPocketMoneyRp) || 0),
        0,
      );
      const totalSum = rows.reduce(
        (s, a) => s + (Number(a.totalAllowanceRp) || 0),
        0,
      );
      const expectedCrewCount = spj.assistantDriver ? 2 : 1;
      return {
        spj,
        rows,
        rowCount: rows.length,
        expectedCrewCount,
        isCalculated: rows.length > 0,
        daysActualUsed: rows[0]?.daysActual ?? spj.suggestedActualDays,
        mealSum,
        pocketSum,
        totalSum,
      };
    }),
  );

  // Tab 2: Per-Crew Accumulation Bento Summary
  const crewAccumulationSummary = $derived.by(() => {
    const map = new Map<
      number,
      {
        driver: DriverBrief;
        tripCount: number;
        totalDaysActual: number;
        totalMealRp: number;
        totalPocketRp: number;
        totalAllowanceRp: number;
      }
    >();

    for (const r of allowances) {
      const existing = map.get(r.driverId);
      if (existing) {
        existing.tripCount += 1;
        existing.totalDaysActual += Number(r.daysActual) || 0;
        existing.totalMealRp += Number(r.totalMealRp) || 0;
        existing.totalPocketRp += Number(r.totalPocketMoneyRp) || 0;
        existing.totalAllowanceRp += Number(r.totalAllowanceRp) || 0;
      } else {
        map.set(r.driverId, {
          driver: r.driver,
          tripCount: 1,
          totalDaysActual: Number(r.daysActual) || 0,
          totalMealRp: Number(r.totalMealRp) || 0,
          totalPocketRp: Number(r.totalPocketMoneyRp) || 0,
          totalAllowanceRp: Number(r.totalAllowanceRp) || 0,
        });
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.totalAllowanceRp - a.totalAllowanceRp,
    );
  });

  // =========================================================
  // MODAL 1: KALKULATOR & GENERATE UANG DINAS SPJ
  // =========================================================
  let calcModalOpen = $state(false);
  let calcMode = $state<CalcMode>("BATCH_SPJ");
  let calcSpjId = $state<string>("");
  let calcDaysActual = $state<number>(1);

  // Batch SPJ Rates (Driver & Assistant)
  let calcDriverMealRate = $state<number>(DEFAULT_MEAL_RATE);
  let calcDriverPocketRate = $state<number>(DEFAULT_POCKET_RATE);
  let calcAssistantMealRate = $state<number>(DEFAULT_MEAL_RATE);
  let calcAssistantPocketRate = $state<number>(DEFAULT_POCKET_RATE);

  // Single Crew Mode Fields
  let singleDriverId = $state<string>("");
  let singleRoleType = $state<CrewRole>("DRIVER");
  let singleDaysData = $state<number>(1);
  let singleMealRate = $state<number>(DEFAULT_MEAL_RATE);
  let singlePocketRate = $state<number>(DEFAULT_POCKET_RATE);

  let calcError = $state("");
  let savingCalc = $state(false);

  const selectedCalcSpj = $derived(
    openSpjs.find((s) => String(s.id) === String(calcSpjId)) ?? null,
  );

  const liveCalcPreview = $derived.by(() => {
    const days = Math.max(1, Math.round(Number(calcDaysActual) || 1));
    if (calcMode === "SINGLE_CREW") {
      const meal = days * (Number(singleMealRate) || 0);
      const pocket = days * (Number(singlePocketRate) || 0);
      return {
        crewCount: 1,
        days,
        totalMeal: meal,
        totalPocket: pocket,
        grandTotal: meal + pocket,
        driverSubtotal: meal + pocket,
        assistantSubtotal: 0,
      };
    }

    const dMeal = days * (Number(calcDriverMealRate) || 0);
    const dPocket = days * (Number(calcDriverPocketRate) || 0);
    const hasAssistant = Boolean(selectedCalcSpj?.assistantDriver);
    const aMeal = hasAssistant
      ? days * (Number(calcAssistantMealRate) || 0)
      : 0;
    const aPocket = hasAssistant
      ? days * (Number(calcAssistantPocketRate) || 0)
      : 0;

    return {
      crewCount: hasAssistant ? 2 : 1,
      days,
      totalMeal: dMeal + aMeal,
      totalPocket: dPocket + aPocket,
      grandTotal: dMeal + dPocket + aMeal + aPocket,
      driverSubtotal: dMeal + dPocket,
      assistantSubtotal: aMeal + aPocket,
    };
  });

  // =========================================================
  // MODAL 2: EDIT INDIVIDUAL CREW ALLOWANCE ROW
  // =========================================================
  let editModalOpen = $state(false);
  let editingRow = $state<AllowanceRow | null>(null);
  let editRoleType = $state<CrewRole>("DRIVER");
  let editDaysData = $state<number>(1);
  let editDaysActual = $state<number>(1);
  let editMealRate = $state<number>(DEFAULT_MEAL_RATE);
  let editPocketRate = $state<number>(DEFAULT_POCKET_RATE);
  let editError = $state("");
  let savingEdit = $state(false);

  const liveEditPreview = $derived.by(() => {
    const days = Math.max(1, Math.round(Number(editDaysActual) || 1));
    const meal = days * (Number(editMealRate) || 0);
    const pocket = days * (Number(editPocketRate) || 0);
    return {
      days,
      totalMeal: meal,
      totalPocket: pocket,
      grandTotal: meal + pocket,
    };
  });

  // =========================================================
  // MODAL 3: DELETE CONFIRMATION
  // =========================================================
  let deleteConfirm = $state<{
    id: number;
    title: string;
    subtitle: string;
  } | null>(null);
  let deleting = $state(false);

  function formatRupiah(val: number): string {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0);
  }

  function formatDate(iso: string | null | undefined): string {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function roleLabel(role: CrewRole): string {
    return role === "DRIVER" ? "Driver Utama" : "Asisten Driver";
  }

  function roleBadgeClass(role: CrewRole): string {
    return role === "DRIVER"
      ? "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
      : "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300";
  }

  function spjStatusBadge(status: string): { label: string; cls: string } {
    switch (status) {
      case "DRAFT":
        return {
          label: "DRAFT",
          cls: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
        };
      case "ON_TRIP":
        return {
          label: "ON TRIP",
          cls: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
        };
      case "ARRIVED":
        return {
          label: "TIBA",
          cls: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
        };
      case "VERIFIED_ACCOUNTING":
        return {
          label: "VERIFIED",
          cls: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300",
        };
      case "CLOSED":
        return {
          label: "CLOSED",
          cls: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
        };
      default:
        return {
          label: status,
          cls: "border-slate-200 bg-slate-100 text-slate-600",
        };
    }
  }

  function getInitials(name: string): string {
    return (
      name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("") || "CR"
    );
  }

  function authHeaders(json = false): Record<string, string> {
    const h: Record<string, string> = {
      Authorization: `Bearer ${auth.token}`,
    };
    if (json) h["Content-Type"] = "application/json";
    return h;
  }

  async function loadAll() {
    loading = true;
    error = "";
    try {
      const [listRes, optRes] = await Promise.all([
        fetch(`${API_BASE}/allowances`, { headers: authHeaders() }),
        fetch(`${API_BASE}/allowances/options`, { headers: authHeaders() }),
      ]);

      if (!listRes.ok) {
        const body = await listRes.json().catch(() => ({}));
        throw new Error(
          body.message ?? `Gagal memuat data uang dinas (${listRes.status})`,
        );
      }

      allowances = await listRes.json();

      if (optRes.ok) {
        const opts = await optRes.json();
        openSpjs = opts.openSpjs ?? [];
        allSpjs = opts.allSpjs ?? [];
        drivers = opts.drivers ?? [];
      }
    } catch (e) {
      error =
        e instanceof Error ? e.message : "Tidak dapat terhubung ke server API.";
    } finally {
      loading = false;
    }
  }

  function applySpjDefaultsToCalculator(spj: SpjOption | null) {
    if (!spj) {
      calcDaysActual = 1;
      singleDaysData = 1;
      return;
    }
    const existingForSpj = allowances.filter((a) => a.spjId === spj.id);
    const existingDriver = existingForSpj.find((a) => a.roleType === "DRIVER");
    const existingAsst = existingForSpj.find(
      (a) => a.roleType === "ASISTEN_DRIVER",
    );

    calcDaysActual =
      existingDriver?.daysActual ??
      spj.suggestedActualDays ??
      Math.max(1, spj.estDays || 1);
    singleDaysData = Math.max(1, spj.estDays || calcDaysActual);

    calcDriverMealRate =
      existingDriver?.mealAllowancePerDay ?? DEFAULT_MEAL_RATE;
    calcDriverPocketRate =
      existingDriver?.pocketMoneyPerDay ?? DEFAULT_POCKET_RATE;
    calcAssistantMealRate =
      existingAsst?.mealAllowancePerDay ?? DEFAULT_MEAL_RATE;
    calcAssistantPocketRate =
      existingAsst?.pocketMoneyPerDay ?? DEFAULT_POCKET_RATE;

    singleDriverId = String(spj.driver.id);
    singleRoleType = "DRIVER";
    singleMealRate = DEFAULT_MEAL_RATE;
    singlePocketRate = DEFAULT_POCKET_RATE;
  }

  function openCalculatorModal(preselectedSpjId?: number) {
    calcMode = "BATCH_SPJ";
    const targetSpj =
      (preselectedSpjId
        ? openSpjs.find((s) => s.id === preselectedSpjId)
        : null) ??
      openSpjs.find((s) => s.allowanceCount === 0) ??
      openSpjs[0] ??
      null;

    calcSpjId = targetSpj ? String(targetSpj.id) : "";
    applySpjDefaultsToCalculator(targetSpj);
    calcError = "";
    calcModalOpen = true;
  }

  function onCalcSpjChange(newSpjId: string) {
    calcSpjId = newSpjId;
    const found = openSpjs.find((s) => String(s.id) === newSpjId) ?? null;
    applySpjDefaultsToCalculator(found);
  }

  function onSingleDriverChange(newDriverId: string) {
    singleDriverId = newDriverId;
    const drv = drivers.find((d) => String(d.id) === newDriverId);
    if (drv) {
      singleRoleType = drv.position;
    }
  }

  function resetStandardRates() {
    calcDriverMealRate = DEFAULT_MEAL_RATE;
    calcDriverPocketRate = DEFAULT_POCKET_RATE;
    calcAssistantMealRate = DEFAULT_MEAL_RATE;
    calcAssistantPocketRate = DEFAULT_POCKET_RATE;
    singleMealRate = DEFAULT_MEAL_RATE;
    singlePocketRate = DEFAULT_POCKET_RATE;
  }

  async function handleSaveCalculator(e: SubmitEvent) {
    e.preventDefault();
    calcError = "";

    if (!calcSpjId) {
      calcError = "Dokumen SPJ aktif wajib dipilih terlebih dahulu.";
      return;
    }
    const days = Math.round(Number(calcDaysActual));
    if (!days || days < 1) {
      calcError = "Hari aktual perjalanan minimal 1 hari.";
      return;
    }

    savingCalc = true;
    try {
      if (calcMode === "BATCH_SPJ") {
        const res = await fetch(
          `${API_BASE}/allowances/generate/${calcSpjId}`,
          {
            method: "POST",
            headers: authHeaders(true),
            body: JSON.stringify({
              daysActual: days,
              driverMealPerDay: Number(calcDriverMealRate) || 0,
              driverPocketPerDay: Number(calcDriverPocketRate) || 0,
              assistantMealPerDay: Number(calcAssistantMealRate) || 0,
              assistantPocketPerDay: Number(calcAssistantPocketRate) || 0,
            }),
          },
        );

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = Array.isArray(data.message)
            ? data.message.join(", ")
            : data.message;
          throw new Error(msg ?? "Gagal menghitung uang dinas SPJ.");
        }

        calcModalOpen = false;
        await loadAll();
        showToast(
          "Uang Dinas SPJ berhasil dihitung & disinkronkan ke Form Dinas.",
        );
      } else {
        if (!singleDriverId) {
          calcError = "Personel crew wajib dipilih.";
          savingCalc = false;
          return;
        }
        const res = await fetch(`${API_BASE}/allowances`, {
          method: "POST",
          headers: authHeaders(true),
          body: JSON.stringify({
            spjId: Number(calcSpjId),
            driverId: Number(singleDriverId),
            roleType: singleRoleType,
            daysData: Math.max(1, Math.round(Number(singleDaysData) || days)),
            daysActual: days,
            mealAllowancePerDay: Number(singleMealRate) || 0,
            pocketMoneyPerDay: Number(singlePocketRate) || 0,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = Array.isArray(data.message)
            ? data.message.join(", ")
            : data.message;
          throw new Error(msg ?? "Gagal menyimpan uang dinas personel crew.");
        }

        calcModalOpen = false;
        await loadAll();
        showToast("Uang Dinas personel crew berhasil disimpan.");
      }
    } catch (err) {
      calcError =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan.";
    } finally {
      savingCalc = false;
    }
  }

  function openEditModal(row: AllowanceRow) {
    editingRow = row;
    editRoleType = row.roleType;
    editDaysData = row.daysData;
    editDaysActual = row.daysActual;
    editMealRate = row.mealAllowancePerDay;
    editPocketRate = row.pocketMoneyPerDay;
    editError = "";
    editModalOpen = true;
  }

  async function handleSaveEdit(e: SubmitEvent) {
    e.preventDefault();
    if (!editingRow) return;
    editError = "";

    const days = Math.round(Number(editDaysActual));
    if (!days || days < 1) {
      editError = "Hari aktual minimal 1 hari.";
      return;
    }

    savingEdit = true;
    try {
      const res = await fetch(`${API_BASE}/allowances/${editingRow.id}`, {
        method: "PATCH",
        headers: authHeaders(true),
        body: JSON.stringify({
          roleType: editRoleType,
          daysData: Math.max(1, Math.round(Number(editDaysData) || days)),
          daysActual: days,
          mealAllowancePerDay: Number(editMealRate) || 0,
          pocketMoneyPerDay: Number(editPocketRate) || 0,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(", ")
          : data.message;
        throw new Error(msg ?? "Gagal memperbarui perhitungan uang dinas.");
      }

      editModalOpen = false;
      editingRow = null;
      await loadAll();
      showToast(
        "Perhitungan Uang Dinas crew berhasil diperbarui & disinkronkan ke Form Dinas.",
      );
    } catch (err) {
      editError =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan.";
    } finally {
      savingEdit = false;
    }
  }

  async function executeDelete() {
    if (!deleteConfirm) return;
    deleting = true;
    try {
      const res = await fetch(`${API_BASE}/allowances/${deleteConfirm.id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message ?? "Gagal menghapus perhitungan uang dinas.",
        );
      }

      deleteConfirm = null;
      await loadAll();
      showToast(
        "Data Uang Dinas crew berhasil dihapus & Form Dinas diperbarui.",
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal menghapus perhitungan uang dinas.",
        "error",
      );
      deleteConfirm = null;
    } finally {
      deleting = false;
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    if (deleteConfirm && !deleting) deleteConfirm = null;
    else if (editModalOpen && !savingEdit) editModalOpen = false;
    else if (calcModalOpen && !savingCalc) calcModalOpen = false;
  }

  onMount(() => {
    const params = new URLSearchParams(window.location.search);
    const urlSpjId = params.get("spjId");
    if (urlSpjId) {
      spjFilter = urlSpjId;
    }
    loadAll();
  });
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<svelte:head><title>Uang Dinas Crew — isystem trans</title></svelte:head>

<!-- Floating Toast Notification -->
{#if toast}
  <div
    transition:fly={{ y: -16, duration: 220 }}
    class="fixed top-20 right-6 z-50 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-xl
      {toast.type === 'success'
      ? 'border-emerald-200/80 bg-white/95 text-emerald-700 dark:border-emerald-500/30 dark:bg-slate-900/95 dark:text-emerald-300'
      : 'border-red-200/80 bg-white/95 text-red-700 dark:border-red-500/30 dark:bg-slate-900/95 dark:text-red-300'}"
  >
    {#if toast.type === "success"}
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
  <div
    class="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
  >
    <!-- Ambient Decorative Mesh (Cyan-Sky Operasional Accent) -->
    <div
      class="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-cyan-500/10 blur-3xl dark:bg-cyan-500/15"
    ></div>
    <div
      class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/15"
    ></div>

    <div
      class="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center"
    >
      <div class="flex items-start gap-4">
        <div
          class="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-600 text-white shadow-[0_8px_20px_-4px_rgba(14,165,233,0.55),inset_0_1px_1px_rgba(255,255,255,0.45)]"
        >
          <Wallet class="size-6" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h2
              class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white"
            >
              Uang Dinas Crew (Allowance)
            </h2>
            <span
              class="hidden rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 sm:inline-flex dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
            >
              Kolom Makan &amp; Uang Saku Form Dinas
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Perhitungan otomatis Uang Makan (Rp 75.000/hari) &amp; Uang Saku (Rp
            50.000/hari) untuk Driver dan Asisten Driver sesuai hari aktual
            perjalanan SPJ.
          </p>
        </div>
      </div>

      <!-- Primary Actions -->
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          onclick={loadAll}
          disabled={loading}
          title="Muat ulang data uang dinas"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>

        {#if auth.can("allowance_calc", "create")}
          <button
            onclick={() => openCalculatorModal()}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <Calculator class="size-4" /> Hitung Uang Dinas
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
        aria-label="Tab Daftar Uang Dinas dan Matriks SPJ"
        class="inline-flex rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70"
      >
        <button
          role="tab"
          aria-selected={activeTab === "logs"}
          onclick={() => (activeTab = "logs")}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'logs'
            ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Wallet class="size-4" />
          <span>Daftar Uang Dinas Crew</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'logs'
              ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white'
              : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {totalAllowanceRows}
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === "spj_matrix"}
          onclick={() => (activeTab = "spj_matrix")}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'spj_matrix'
            ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Users class="size-4" />
          <span>Status SPJ &amp; Rekap Crew</span>
          {#if uncalculatedOpenSpjCount > 0}
            <span
              class="rounded-full px-2 py-0.5 text-xs font-bold
                {activeTab === 'spj_matrix'
                ? 'bg-amber-100 text-amber-800 dark:bg-white/20 dark:text-white'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'}"
            >
              {uncalculatedOpenSpjCount} belum
            </span>
          {:else}
            <span
              class="rounded-full px-2 py-0.5 text-xs font-bold
                {activeTab === 'spj_matrix'
                ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
            >
              {allSpjs.length} SPJ
            </span>
          {/if}
        </button>
      </div>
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
        onclick={loadAll}
        class="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
      >
        Coba lagi
      </button>
    </div>
  {/if}

  <!-- ========================================================= -->
  <!-- TAB 1: DAFTAR UANG DINAS CREW                             -->
  <!-- ========================================================= -->
  {#if activeTab === "logs"}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      <!-- 4 KPI Bento Cards (PRD NumberTicker) -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Perhitungan Crew
              </p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                <NumberTicker value={totalAllowanceRows} suffix=" crew" />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"
            >
              <Users class="size-5" />
            </div>
          </div>
        </div>

        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Uang Makan (Makan)
              </p>
              <p
                class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400"
              >
                <NumberTicker value={Math.round(totalMealSumRp)} prefix="Rp " />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <Utensils class="size-5" />
            </div>
          </div>
        </div>

        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Uang Saku (Uang Saku)
              </p>
              <p
                class="mt-1 text-2xl font-bold text-brand-600 dark:text-brand-400"
              >
                <NumberTicker
                  value={Math.round(totalPocketSumRp)}
                  prefix="Rp "
                />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"
            >
              <Coins class="size-5" />
            </div>
          </div>
        </div>

        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Akumulasi Uang Dinas
              </p>
              <p
                class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400"
              >
                <NumberTicker
                  value={Math.round(grandTotalAllowanceRp)}
                  prefix="Rp "
                />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"
            >
              <Wallet class="size-5" />
            </div>
          </div>
        </div>
      </div>

      <!-- Alert Banner if Open SPJs haven't had Allowances Calculated yet -->
      {#if uncalculatedOpenSpjCount > 0}
        <div
          class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/80 px-5 py-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <div class="flex items-center gap-2.5">
            <Calculator
              class="size-4 shrink-0 text-amber-600 dark:text-amber-400"
            />
            <span>
              Terdapat <strong>
                {uncalculatedOpenSpjCount} dokumen SPJ aktif
              </strong> yang belum dihitung Uang Dinas crew-nya.
            </span>
          </div>
          <button
            onclick={() => (activeTab = "spj_matrix")}
            class="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 font-semibold text-white transition hover:bg-amber-700"
          >
            <span>Lihat Status SPJ</span>
            <ArrowUpRight class="size-3.5" />
          </button>
        </div>
      {/if}

      <!-- Static Dense Operational Table Card (PRD 2.2) -->
      <div
        class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <!-- Filter & Search Toolbar -->
        <div
          class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800"
        >
          <div class="flex flex-wrap items-center gap-1.5">
            {#each [{ key: "ALL", label: "Semua Posisi Crew" }, { key: "DRIVER", label: "Driver Utama" }, { key: "ASISTEN_DRIVER", label: "Asisten Driver" }] as const as f (f.key)}
              <button
                onclick={() => (roleFilter = f.key)}
                class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                  {roleFilter === f.key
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
                <option value={String(spj.id)}>
                  {spj.spjCode} — {spj.vehicle.plateNumber} ({spj.destination})
                </option>
              {/each}
            </select>

            <div class="relative flex-1 sm:flex-initial">
              <Search
                class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                bind:value={query}
                placeholder="Cari SPJ, nama crew, NIK, plat..."
                class="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-8 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:outline-none sm:w-64 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:bg-slate-900"
              />
              {#if query}
                <button
                  onclick={() => (query = "")}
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
            <thead
              class="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400"
            >
              <tr>
                <th class="px-5 py-3.5">Dokumen SPJ &amp; Armada</th>
                <th class="px-4 py-3.5">Personel Crew</th>
                <th class="px-4 py-3.5">Posisi</th>
                <th class="px-4 py-3.5 text-center">Hari Data / Aktual</th>
                <th class="px-4 py-3.5 text-right">Uang Makan</th>
                <th class="px-4 py-3.5 text-right">Uang Saku</th>
                <th class="px-4 py-3.5 text-right">Total Uang Dinas</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr>
                  <td colspan="8" class="px-4 py-16 text-center text-slate-400">
                    <LoaderCircle
                      class="mx-auto mb-2.5 size-7 animate-spin text-sky-500"
                    />
                    <p class="text-sm font-medium">
                      Memuat perhitungan uang dinas crew...
                    </p>
                  </td>
                </tr>
              {:else if filteredAllowances.length === 0}
                <tr>
                  <td colspan="8" class="px-4 py-16 text-center">
                    <div
                      class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"
                    >
                      <Inbox class="size-6" />
                    </div>
                    <p
                      class="text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Belum ada perhitungan uang dinas tercatat
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      Klik tombol "Hitung Uang Dinas" untuk mengalkulasi Uang
                      Makan &amp; Uang Saku crew berdasarkan SPJ.
                    </p>
                  </td>
                </tr>
              {:else}
                {#each filteredAllowances as row (row.id)}
                  {@const dayDiff = row.daysActual - row.daysData}
                  <tr
                    class="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <!-- SPJ + Vehicle -->
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      {#if row.spj}
                        <a
                          href="/settlements?spjId={row.spj.id}"
                          title="Buka Form Dinas {row.spj.spjCode}"
                          class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition
                            {row.isLockedByClosedSpj
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300'}"
                        >
                          {#if row.isLockedByClosedSpj}
                            <Lock class="size-3" />
                          {:else}
                            <FileText class="size-3" />
                          {/if}
                          <span>{row.spj.spjCode}</span>
                        </a>
                        <div class="mt-1.5 flex items-center gap-1.5">
                          <span
                            class="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15"
                          >
                            {row.spj.vehicle.plateNumber}
                          </span>
                          <span
                            class="max-w-[140px] truncate text-xs text-slate-400"
                          >
                            {row.spj.destination}
                          </span>
                        </div>
                      {:else}
                        <span class="text-xs text-slate-400">—</span>
                      {/if}
                    </td>

                    <!-- Crew Name & NIK -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <div class="flex items-center gap-3">
                        <div
                          class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xs font-bold text-white shadow-2xs
                            {row.roleType === 'DRIVER'
                            ? 'from-sky-500 to-brand-600'
                            : 'from-violet-500 to-purple-600'}"
                        >
                          {getInitials(row.driver.name)}
                        </div>
                        <div>
                          <p
                            class="font-semibold text-slate-900 dark:text-white"
                          >
                            {row.driver.name}
                          </p>
                          <p class="font-mono text-xs text-slate-400">
                            {row.driver.nik}
                          </p>
                        </div>
                      </div>
                    </td>

                    <!-- Role Badge -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold {roleBadgeClass(
                          row.roleType,
                        )}"
                      >
                        <span class="size-1.5 rounded-full bg-current"></span>
                        {roleLabel(row.roleType)}
                      </span>
                    </td>

                    <!-- Days Data vs Actual -->
                    <td class="px-4 py-3.5 text-center whitespace-nowrap">
                      <div
                        class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800/70"
                      >
                        <span class="text-slate-500 dark:text-slate-400">
                          Est {row.daysData}h
                        </span>
                        <span class="text-slate-300 dark:text-slate-600">
                          →
                        </span>
                        <span class="font-bold text-slate-900 dark:text-white">
                          {row.daysActual} hari
                        </span>
                      </div>
                      {#if dayDiff !== 0}
                        <span
                          class="ml-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold
                            {dayDiff > 0
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'}"
                        >
                          {dayDiff > 0 ? `+${dayDiff}h` : `${dayDiff}h`}
                        </span>
                      {/if}
                    </td>

                    <!-- Meal Allowance -->
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                      <p
                        class="font-semibold tabular-nums text-slate-800 dark:text-slate-100"
                      >
                        {formatRupiah(row.totalMealRp)}
                      </p>
                      <p class="text-[11px] tabular-nums text-slate-400">
                        @ {formatRupiah(row.mealAllowancePerDay)}/hr
                      </p>
                    </td>

                    <!-- Pocket Money -->
                    <td class="px-4 py-3.5 text-right whitespace-nowrap">
                      <p
                        class="font-semibold tabular-nums text-slate-800 dark:text-slate-100"
                      >
                        {formatRupiah(row.totalPocketMoneyRp)}
                      </p>
                      <p class="text-[11px] tabular-nums text-slate-400">
                        @ {formatRupiah(row.pocketMoneyPerDay)}/hr
                      </p>
                    </td>

                    <!-- Total Allowance -->
                    <td
                      class="px-4 py-3.5 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap dark:text-white"
                    >
                      {formatRupiah(row.totalAllowanceRp)}
                    </td>

                    <!-- Icon-only Actions -->
                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center justify-end gap-1.5">
                        {#if auth.can("allowance_calc", "edit")}
                          <button
                            disabled={row.isLockedByClosedSpj}
                            title={row.isLockedByClosedSpj
                              ? "Terkunci karena SPJ sudah CLOSED"
                              : "Edit hari aktual / tarif uang dinas crew"}
                            aria-label="Edit perhitungan uang dinas"
                            onclick={() => openEditModal(row)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 disabled:pointer-events-none disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                          >
                            <Pencil class="size-4" />
                          </button>
                        {/if}

                        {#if auth.can("allowance_calc", "delete")}
                          <button
                            disabled={row.isLockedByClosedSpj}
                            title={row.isLockedByClosedSpj
                              ? "Terkunci karena SPJ sudah CLOSED"
                              : "Hapus perhitungan uang dinas"}
                            aria-label="Hapus perhitungan uang dinas"
                            onclick={() =>
                              (deleteConfirm = {
                                id: row.id,
                                title: `Hapus Uang Dinas ${row.driver.name}?`,
                                subtitle: `Perhitungan Uang Dinas (${roleLabel(row.roleType)}) senilai ${formatRupiah(row.totalAllowanceRp)} pada SPJ ${row.spj?.spjCode ?? ""} akan dihapus dan Form Dinas diperbarui otomatis.`,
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

        <div
          class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400"
        >
          <span>
            Menampilkan <strong>{filteredAllowances.length}</strong> dari
            <strong>{totalAllowanceRows}</strong> perhitungan uang dinas crew
          </span>
          <span>
            Uang Makan masuk kolom <strong>MAKAN</strong> &amp; Uang Saku masuk
            kolom <strong>UANG SAKU</strong> Form Dinas
          </span>
        </div>
      </div>
    </div>
  {/if}

  <!-- ========================================================= -->
  <!-- TAB 2: STATUS GENERATE PER SPJ & REKAP PER PERSONEL CREW  -->
  <!-- ========================================================= -->
  {#if activeTab === "spj_matrix"}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-6">
      <!-- Per-SPJ Allowance Status Table -->
      <div
        class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800"
        >
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">
              Status Kalkulasi Uang Dinas per Dokumen SPJ
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Klik tombol "Hitung" atau "Hitung Ulang" untuk menghasilkan Uang
              Makan &amp; Uang Saku otomatis bagi crew SPJ.
            </p>
          </div>
          <span
            class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {allSpjs.length} Dokumen SPJ
          </span>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead
              class="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400"
            >
              <tr>
                <th class="px-5 py-3.5">Dokumen SPJ &amp; Armada</th>
                <th class="px-4 py-3.5">Crew Bertugas</th>
                <th class="px-4 py-3.5">Jadwal &amp; Hari</th>
                <th class="px-4 py-3.5">Status SPJ</th>
                <th class="px-4 py-3.5">Status Uang Dinas</th>
                <th class="px-4 py-3.5 text-right">Total Uang Dinas</th>
                <th class="px-5 py-3.5 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if spjAllowanceMatrix.length === 0}
                <tr>
                  <td
                    colspan="7"
                    class="px-4 py-12 text-center text-sm text-slate-400"
                  >
                    Belum ada dokumen SPJ terdaftar.
                  </td>
                </tr>
              {:else}
                {#each spjAllowanceMatrix as item (item.spj.id)}
                  {@const st = spjStatusBadge(item.spj.status)}
                  <tr
                    class="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <p
                        class="font-mono text-xs font-bold text-slate-900 dark:text-white"
                      >
                        {item.spj.spjCode}
                      </p>
                      <div class="mt-1 flex items-center gap-1.5">
                        <span
                          class="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15"
                        >
                          {item.spj.vehicle.plateNumber}
                        </span>
                        <span
                          class="max-w-[140px] truncate text-xs text-slate-400"
                        >
                          {item.spj.destination}
                        </span>
                      </div>
                    </td>

                    <td class="px-4 py-3.5">
                      <p
                        class="text-xs font-semibold text-slate-800 dark:text-slate-100"
                      >
                        Driver: {item.spj.driver.name}
                      </p>
                      {#if item.spj.assistantDriver}
                        <p
                          class="mt-0.5 text-xs text-violet-600 dark:text-violet-400"
                        >
                          Asisten: {item.spj.assistantDriver.name}
                        </p>
                      {:else}
                        <p class="mt-0.5 text-xs text-slate-400">
                          Tanpa Asisten Driver
                        </p>
                      {/if}
                    </td>

                    <td class="px-4 py-3.5 text-xs whitespace-nowrap">
                      <p class="font-medium text-slate-700 dark:text-slate-200">
                        {formatDate(item.spj.departDate)} → {formatDate(
                          item.spj.arrivalDate,
                        )}
                      </p>
                      <p class="mt-0.5 text-slate-400">
                        {item.daysActualUsed} hari aktual (Est {item.spj
                          .estDays}h)
                      </p>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span
                        class="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold {st.cls}"
                      >
                        {#if item.spj.status === "CLOSED"}<Lock
                            class="size-3"
                          />{/if}
                        {st.label}
                      </span>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      {#if item.isCalculated}
                        <span
                          class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                        >
                          <CheckCircle2 class="size-3.5" />
                          Sudah Dihitung ({item.rowCount} crew)
                        </span>
                      {:else}
                        <span
                          class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                        >
                          Belum Dihitung
                        </span>
                      {/if}
                    </td>

                    <td
                      class="px-4 py-3.5 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap dark:text-white"
                    >
                      {formatRupiah(item.totalSum)}
                    </td>

                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5">
                        {#if item.spj.status !== "CLOSED" && auth.can("allowance_calc", "create")}
                          <button
                            onclick={() => openCalculatorModal(item.spj.id)}
                            class="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition
                              {item.isCalculated
                              ? 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                              : 'border-brand-600 bg-brand-600 text-white shadow-2xs hover:bg-brand-700'}"
                          >
                            <Calculator class="size-3.5" />
                            <span>
                              {item.isCalculated ? "Hitung Ulang" : "Hitung"}
                            </span>
                          </button>
                        {/if}

                        <a
                          href="/settlements?spjId={item.spj.id}"
                          class="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300"
                        >
                          <span>Form Dinas</span>
                          <ExternalLink class="size-3" />
                        </a>
                      </div>
                    </td>
                  </tr>
                {/each}
              {/if}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Rekapitulasi Akumulasi per Personel Crew Bento Cards -->
      <div class="space-y-3">
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Rekapitulasi Akumulasi Uang Dinas per Personel Crew
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Ringkasan jumlah penugasan, total hari perjalanan aktual, dan
            akumulasi Uang Makan + Uang Saku per crew.
          </p>
        </div>

        {#if crewAccumulationSummary.length === 0}
          <div
            class="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900"
          >
            Belum ada histori penerimaan uang dinas crew untuk ditampilkan.
          </div>
        {:else}
          <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {#each crewAccumulationSummary as c (c.driver.id)}
              <div
                class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div
                  class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r
                    {c.driver.position === 'DRIVER'
                    ? 'from-cyan-400 via-sky-500 to-brand-600'
                    : 'from-violet-400 via-purple-500 to-fuchsia-600'}"
                ></div>

                <div>
                  <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3">
                      <div
                        class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xs font-bold text-white shadow-sm
                          {c.driver.position === 'DRIVER'
                          ? 'from-sky-500 to-brand-600'
                          : 'from-violet-500 to-purple-600'}"
                      >
                        {getInitials(c.driver.name)}
                      </div>
                      <div>
                        <p class="font-bold text-slate-900 dark:text-white">
                          {c.driver.name}
                        </p>
                        <p class="font-mono text-xs text-slate-400">
                          {c.driver.nik} • {roleLabel(c.driver.position)}
                        </p>
                      </div>
                    </div>

                    <span
                      class="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-bold text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
                    >
                      {c.tripCount} trip ({c.totalDaysActual} hr)
                    </span>
                  </div>

                  <div
                    class="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div>
                      <p
                        class="text-[10px] font-bold tracking-wider text-slate-400 uppercase"
                      >
                        Uang Makan
                      </p>
                      <p
                        class="mt-0.5 text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400"
                      >
                        {formatRupiah(c.totalMealRp)}
                      </p>
                    </div>
                    <div>
                      <p
                        class="text-[10px] font-bold tracking-wider text-slate-400 uppercase"
                      >
                        Uang Saku
                      </p>
                      <p
                        class="mt-0.5 text-sm font-bold tabular-nums text-brand-600 dark:text-brand-400"
                      >
                        {formatRupiah(c.totalPocketRp)}
                      </p>
                    </div>
                  </div>

                  <div class="mt-3 flex items-center justify-between text-xs">
                    <span
                      class="font-medium text-slate-500 dark:text-slate-400"
                    >
                      Total Diterima
                    </span>
                    <span
                      class="text-base font-extrabold tabular-nums text-slate-900 dark:text-white"
                    >
                      {formatRupiah(c.totalAllowanceRp)}
                    </span>
                  </div>
                </div>

                <div
                  class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800"
                >
                  <button
                    onclick={() => {
                      query = c.driver.nik;
                      activeTab = "logs";
                    }}
                    class="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
                  >
                    <span>Lihat rincian trip crew</span>
                    <ArrowUpRight class="size-3.5" />
                  </button>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>

<!-- ========================================================= -->
<!-- MODAL 1: KALKULATOR & GENERATE UANG DINAS SPJ (6XL)       -->
<!-- ========================================================= -->
{#if calcModalOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingCalc) calcModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] lg:grid-cols-[320px_1fr] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Left Dark 3D Showcase Panel -->
      <div
        class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-7 text-white lg:flex"
      >
        <div
          class="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:28px_28px]"
        ></div>
        <div
          class="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-cyan-500/25 blur-3xl"
        ></div>
        <div
          class="pointer-events-none absolute -right-16 -bottom-16 size-56 rounded-full bg-brand-500/20 blur-3xl"
        ></div>

        <div class="relative">
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-300"
          >
            <Sparkles class="size-3 text-cyan-400" />
            Live Kalkulator Uang Dinas
          </span>

          <div
            class="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md"
          >
            <div class="flex items-center justify-between gap-2">
              <div
                class="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-brand-600 text-white shadow-md"
              >
                <Wallet class="size-6" />
              </div>
              <span
                class="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-white"
              >
                {selectedCalcSpj?.vehicle.plateNumber ?? "PILIH SPJ"}
              </span>
            </div>

            <p class="mt-4 text-sm font-bold text-white">
              {selectedCalcSpj?.spjCode ?? "Dokumen SPJ"}
            </p>
            <p class="mt-0.5 truncate text-xs text-slate-400">
              {selectedCalcSpj?.destination ?? "Tujuan Perjalanan"}
            </p>

            <p
              class="mt-3.5 text-2xl font-extrabold tabular-nums text-cyan-300"
            >
              {formatRupiah(liveCalcPreview.grandTotal)}
            </p>
            <p class="mt-0.5 text-[11px] text-slate-400">
              {liveCalcPreview.crewCount} personel crew × {liveCalcPreview.days}
              hari aktual
            </p>

            <div class="mt-4 space-y-2 border-t border-white/10 pt-3 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-400">Kolom MAKAN</span>
                <span class="font-bold tabular-nums text-emerald-300">
                  {formatRupiah(liveCalcPreview.totalMeal)}
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Kolom UANG SAKU</span>
                <span class="font-bold tabular-nums text-sky-300">
                  {formatRupiah(liveCalcPreview.totalPocket)}
                </span>
              </div>
              {#if calcMode === "BATCH_SPJ" && selectedCalcSpj?.assistantDriver}
                <div class="border-t border-white/10 pt-2">
                  <div class="flex justify-between text-[11px]">
                    <span class="text-slate-400">Driver Utama</span>
                    <span class="font-semibold tabular-nums text-white">
                      {formatRupiah(liveCalcPreview.driverSubtotal)}
                    </span>
                  </div>
                  <div class="mt-1 flex justify-between text-[11px]">
                    <span class="text-slate-400">Asisten Driver</span>
                    <span class="font-semibold tabular-nums text-white">
                      {formatRupiah(liveCalcPreview.assistantSubtotal)}
                    </span>
                  </div>
                </div>
              {/if}
            </div>
          </div>
        </div>

        <div
          class="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4"
        >
          <p
            class="text-[11px] font-bold tracking-wider text-slate-400 uppercase"
          >
            Standar PRD PT. SJT
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-slate-300">
            Tarif standar Uang Makan <strong>Rp 75.000/hari</strong> dan Uang
            Saku <strong>Rp 50.000/hari</strong> dikalikan hari aktual
            perjalanan, otomatis tersinkron ke <strong>Form Dinas</strong>.
          </p>
        </div>
      </div>

      <!-- Right Main Form Panel (Spacious Scrollable Sections + Pinned Header & Footer) -->
      <div class="flex max-h-[90vh] min-h-0 flex-col overflow-hidden">
        <!-- Pinned Header -->
        <div
          class="flex shrink-0 items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-9 dark:border-slate-800"
        >
          <div>
            <h3
              class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white"
            >
              Kalkulator &amp; Generate Uang Dinas Crew
            </h3>
            <p
              class="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400"
            >
              Hitung otomatis Uang Makan &amp; Uang Saku crew SPJ sesuai hari
              aktual perjalanan.
            </p>
          </div>
          <button
            type="button"
            onclick={() => (calcModalOpen = false)}
            class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Tutup"
          >
            <X class="size-5" />
          </button>
        </div>

        <form
          onsubmit={handleSaveCalculator}
          class="flex min-h-0 flex-1 flex-col"
          novalidate
        >
          <!-- Scrollable Spacious Form Body -->
          <div class="flex-1 space-y-7 overflow-y-auto px-7 py-6 sm:px-9">
            {#if calcError}
              <div
                class="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              >
                <TriangleAlert class="size-4 shrink-0" />
                <span>{calcError}</span>
              </div>
            {/if}

            <!-- SECTION 1: Mode Kalkulasi & Dokumen SPJ -->
            <div class="space-y-4">
              <div class="flex items-center gap-2">
                <span
                  class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                >
                  1
                </span>
                <h4
                  class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
                >
                  Metode Perhitungan &amp; Dokumen SPJ
                </h4>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onclick={() => (calcMode = "BATCH_SPJ")}
                  class="flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition
                    {calcMode === 'BATCH_SPJ'
                    ? 'border-brand-600 bg-brand-600 text-white shadow-sm shadow-brand-600/20'
                    : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'}"
                >
                  <div>
                    <p class="text-sm font-bold">Otomatis Seluruh Crew SPJ</p>
                    <p class="mt-0.5 text-xs opacity-80">
                      Hitung sekaligus Driver Utama &amp; Asisten Driver pada
                      SPJ.
                    </p>
                  </div>
                  {#if calcMode === "BATCH_SPJ"}<Check
                      class="mt-0.5 size-4.5 shrink-0"
                    />{/if}
                </button>

                <button
                  type="button"
                  onclick={() => (calcMode = "SINGLE_CREW")}
                  class="flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition
                    {calcMode === 'SINGLE_CREW'
                    ? 'border-violet-600 bg-violet-600 text-white shadow-sm shadow-violet-600/20'
                    : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200'}"
                >
                  <div>
                    <p class="text-sm font-bold">Input Per Personel Crew</p>
                    <p class="mt-0.5 text-xs opacity-80">
                      Tambah atau sesuaikan 1 personel crew tertentu secara
                      terpisah.
                    </p>
                  </div>
                  {#if calcMode === "SINGLE_CREW"}<Check
                      class="mt-0.5 size-4.5 shrink-0"
                    />{/if}
                </button>
              </div>

              {#if openSpjs.length === 0}
                <div
                  class="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  <p class="font-bold">
                    Belum ada dokumen SPJ aktif (non-CLOSED).
                  </p>
                  <p class="mt-1">
                    Silakan buat dokumen SPJ terlebih dahulu pada halaman <a
                      href="/spj"
                      class="font-bold underline"
                    >
                      Daftar SPJ
                    </a>.
                  </p>
                </div>
              {/if}

              <div>
                <label
                  for="c-spj"
                  class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                >
                  Pilih Dokumen SPJ Aktif (Belum CLOSED)
                </label>
                <div class="relative">
                  <FileText
                    class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                  />
                  <select
                    id="c-spj"
                    value={calcSpjId}
                    onchange={(e) =>
                      onCalcSpjChange(
                        (e.currentTarget as HTMLSelectElement).value,
                      )}
                    class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm font-semibold text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  >
                    <option value="">— Pilih Nomor SPJ —</option>
                    {#each openSpjs as spj (spj.id)}
                      <option value={String(spj.id)}>
                        {spj.spjCode} • {spj.vehicle.plateNumber} — {spj.destination}
                        {spj.allowanceCount > 0
                          ? " (Sudah Dihitung)"
                          : " (Belum Dihitung)"}
                      </option>
                    {/each}
                  </select>
                </div>
              </div>

              {#if selectedCalcSpj}
                <div
                  class="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div class="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p
                        class="text-[10px] font-bold tracking-wider text-slate-400 uppercase"
                      >
                        Crew SPJ Terdaftar
                      </p>
                      <p
                        class="mt-1 font-semibold text-slate-800 dark:text-slate-100"
                      >
                        Driver: {selectedCalcSpj.driver.name} ({selectedCalcSpj
                          .driver.nik})
                      </p>
                      {#if selectedCalcSpj.assistantDriver}
                        <p
                          class="mt-0.5 font-semibold text-violet-600 dark:text-violet-400"
                        >
                          Asisten: {selectedCalcSpj.assistantDriver.name} ({selectedCalcSpj
                            .assistantDriver.nik})
                        </p>
                      {:else}
                        <p class="mt-0.5 text-slate-400">
                          Tanpa Asisten Driver (1 Crew)
                        </p>
                      {/if}
                    </div>
                    <div>
                      <p
                        class="text-[10px] font-bold tracking-wider text-slate-400 uppercase"
                      >
                        Jadwal &amp; Estimasi SPJ
                      </p>
                      <p
                        class="mt-1 font-semibold text-slate-800 dark:text-slate-100"
                      >
                        Berangkat: {formatDate(selectedCalcSpj.departDate)} • Tiba:
                        {formatDate(selectedCalcSpj.arrivalDate)}
                      </p>
                      <p class="mt-0.5 text-slate-500 dark:text-slate-400">
                        Hari Estimasi SPJ: <strong>
                          {selectedCalcSpj.estDays} hari
                        </strong>
                        • Saran Aktual:
                        <strong>
                          {selectedCalcSpj.suggestedActualDays} hari
                        </strong>
                      </p>
                    </div>
                  </div>
                </div>
              {/if}

              {#if calcMode === "SINGLE_CREW"}
                <div class="grid gap-5 pt-1 sm:grid-cols-2">
                  <div>
                    <label
                      for="c-drv"
                      class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                    >
                      Personel Crew
                    </label>
                    <div class="relative">
                      <User
                        class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                      />
                      <select
                        id="c-drv"
                        value={singleDriverId}
                        onchange={(e) =>
                          onSingleDriverChange(
                            (e.currentTarget as HTMLSelectElement).value,
                          )}
                        class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm font-semibold text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                      >
                        <option value="">— Pilih Crew —</option>
                        {#each drivers as d (d.id)}
                          <option value={String(d.id)}>
                            {d.name} ({d.nik}) — {roleLabel(d.position)}
                          </option>
                        {/each}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      for="c-role"
                      class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                    >
                      Posisi Penugasan di SPJ
                    </label>
                    <select
                      id="c-role"
                      bind:value={singleRoleType}
                      class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    >
                      <option value="DRIVER">Driver Utama</option>
                      <option value="ASISTEN_DRIVER">Asisten Driver</option>
                    </select>
                  </div>
                </div>
              {/if}
            </div>

            <!-- SECTION 2: Durasi Perjalanan (Hari Aktual) -->
            <div
              class="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800"
            >
              <div class="flex items-center gap-2">
                <span
                  class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                >
                  2
                </span>
                <h4
                  class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
                >
                  Durasi Hari Aktual Perjalanan
                </h4>
              </div>

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    for="c-days"
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Jumlah Hari Aktual Dihitung
                  </label>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      onclick={() =>
                        (calcDaysActual = Math.max(
                          1,
                          Number(calcDaysActual) - 1,
                        ))}
                      class="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      aria-label="Kurangi 1 hari"
                    >
                      <Minus class="size-4" />
                    </button>
                    <div class="relative flex-1">
                      <Calendar
                        class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        id="c-days"
                        type="number"
                        min="1"
                        bind:value={calcDaysActual}
                        class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-base font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onclick={() =>
                        (calcDaysActual = Math.max(
                          1,
                          Number(calcDaysActual) + 1,
                        ))}
                      class="flex size-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      aria-label="Tambah 1 hari"
                    >
                      <Plus class="size-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <span
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Pintasan Cepat Durasi Trip
                  </span>
                  <div class="flex flex-wrap gap-2 pt-0.5">
                    {#each DAY_PRESETS as d}
                      <button
                        type="button"
                        onclick={() => (calcDaysActual = d)}
                        class="rounded-xl border px-3 py-2 text-xs font-bold transition
                          {Number(calcDaysActual) === d
                          ? 'border-brand-600 bg-brand-600 text-white shadow-2xs'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}"
                      >
                        {d} Hari
                      </button>
                    {/each}
                  </div>
                </div>
              </div>
            </div>

            <!-- SECTION 3: Tarif Harian Uang Makan & Uang Saku -->
            <div
              class="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span
                    class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                  >
                    3
                  </span>
                  <h4
                    class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
                  >
                    Tarif Harian Uang Makan &amp; Uang Saku (IDR / Hari)
                  </h4>
                </div>
                <button
                  type="button"
                  onclick={resetStandardRates}
                  class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw class="size-3" /> Reset Standar SJT (75rb / 50rb)
                </button>
              </div>

              {#if calcMode === "BATCH_SPJ"}
                <!-- Driver Utama Rate Card -->
                <div
                  class="space-y-4 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div class="flex items-center justify-between">
                    <span
                      class="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-0.5 text-xs font-bold text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
                    >
                      Driver Utama {selectedCalcSpj
                        ? `— ${selectedCalcSpj.driver.name}`
                        : ""}
                    </span>
                    <span
                      class="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200"
                    >
                      Subtotal: {formatRupiah(liveCalcPreview.driverSubtotal)}
                    </span>
                  </div>

                  <div class="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        for="c-dm"
                        class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                      >
                        Uang Makan / Hari (IDR)
                      </label>
                      <div class="relative">
                        <Utensils
                          class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-emerald-500"
                        />
                        <input
                          id="c-dm"
                          type="number"
                          min="0"
                          step="5000"
                          bind:value={calcDriverMealRate}
                          class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-sm font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        for="c-dp"
                        class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                      >
                        Uang Saku / Hari (IDR)
                      </label>
                      <div class="relative">
                        <Coins
                          class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-brand-500"
                        />
                        <input
                          id="c-dp"
                          type="number"
                          min="0"
                          step="5000"
                          bind:value={calcDriverPocketRate}
                          class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-sm font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Asisten Driver Rate Card (Shown when SPJ has assistantDriver) -->
                {#if selectedCalcSpj?.assistantDriver}
                  <div
                    class="space-y-4 rounded-2xl border border-violet-200/80 bg-violet-50/40 p-5 dark:border-violet-500/25 dark:bg-violet-500/5"
                  >
                    <div class="flex items-center justify-between">
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-0.5 text-xs font-bold text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300"
                      >
                        Asisten Driver — {selectedCalcSpj.assistantDriver.name}
                      </span>
                      <span
                        class="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200"
                      >
                        Subtotal: {formatRupiah(
                          liveCalcPreview.assistantSubtotal,
                        )}
                      </span>
                    </div>

                    <div class="grid gap-5 sm:grid-cols-2">
                      <div>
                        <label
                          for="c-am"
                          class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                        >
                          Uang Makan Asisten / Hari (IDR)
                        </label>
                        <div class="relative">
                          <Utensils
                            class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-emerald-500"
                          />
                          <input
                            id="c-am"
                            type="number"
                            min="0"
                            step="5000"
                            bind:value={calcAssistantMealRate}
                            class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-sm font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          for="c-ap"
                          class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                        >
                          Uang Saku Asisten / Hari (IDR)
                        </label>
                        <div class="relative">
                          <Coins
                            class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-brand-500"
                          />
                          <input
                            id="c-ap"
                            type="number"
                            min="0"
                            step="5000"
                            bind:value={calcAssistantPocketRate}
                            class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-sm font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                {/if}
              {:else}
                <!-- Single Crew Rate Inputs -->
                <div class="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      for="c-sm"
                      class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                    >
                      Uang Makan / Hari (IDR)
                    </label>
                    <div class="relative">
                      <Utensils
                        class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-emerald-500"
                      />
                      <input
                        id="c-sm"
                        type="number"
                        min="0"
                        step="5000"
                        bind:value={singleMealRate}
                        class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-sm font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      for="c-sp"
                      class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                    >
                      Uang Saku / Hari (IDR)
                    </label>
                    <div class="relative">
                      <Coins
                        class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-brand-500"
                      />
                      <input
                        id="c-sp"
                        type="number"
                        min="0"
                        step="5000"
                        bind:value={singlePocketRate}
                        class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-sm font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              {/if}
            </div>
          </div>

          <!-- Pinned Clean Footer -->
          <div
            class="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-9 dark:border-slate-800 dark:bg-slate-950/40"
          >
            <button
              type="button"
              onclick={() => (calcModalOpen = false)}
              class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingCalc}
              class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
            >
              {#if savingCalc}
                <LoaderCircle class="size-4 animate-spin" /> Menghitung...
              {:else}
                <Save class="size-4" />
                {calcMode === "BATCH_SPJ"
                  ? "Simpan & Generate Uang Dinas"
                  : "Simpan Uang Dinas Crew"}
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

<!-- ========================================================= -->
<!-- MODAL 2: EDIT UANG DINAS PER CREW (WIDESCREEN 6XL)        -->
<!-- ========================================================= -->
{#if editModalOpen && editingRow}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingEdit) editModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] lg:grid-cols-[320px_1fr] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Left Dark 3D Showcase Panel -->
      <div
        class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-7 text-white lg:flex"
      >
        <div
          class="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:28px_28px]"
        ></div>
        <div
          class="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-cyan-500/25 blur-3xl"
        ></div>
        <div
          class="pointer-events-none absolute -right-16 -bottom-16 size-56 rounded-full bg-brand-500/20 blur-3xl"
        ></div>

        <div class="relative">
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-300"
          >
            <Sparkles class="size-3 text-cyan-400" />
            Penyesuaian Uang Dinas Crew
          </span>

          <div
            class="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md"
          >
            <div class="flex items-center justify-between gap-2">
              <div
                class="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-brand-600 text-sm font-bold text-white shadow-md"
              >
                {getInitials(editingRow.driver.name)}
              </div>
              <span
                class="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-white"
              >
                {editingRow.spj?.spjCode ?? "SPJ"}
              </span>
            </div>

            <p class="mt-4 text-sm font-bold text-white">
              {editingRow.driver.name}
            </p>
            <p class="mt-0.5 font-mono text-xs text-slate-400">
              {editingRow.driver.nik} • {roleLabel(editRoleType)}
            </p>

            <p
              class="mt-3.5 text-2xl font-extrabold tabular-nums text-cyan-300"
            >
              {formatRupiah(liveEditPreview.grandTotal)}
            </p>

            <div class="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-400">Durasi Aktual</span>
                <span class="font-semibold text-white">
                  {liveEditPreview.days} hari
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Uang Makan</span>
                <span class="font-semibold tabular-nums text-emerald-300">
                  {formatRupiah(liveEditPreview.totalMeal)}
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Uang Saku</span>
                <span class="font-semibold tabular-nums text-sky-300">
                  {formatRupiah(liveEditPreview.totalPocket)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div
          class="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4"
        >
          <p
            class="text-[11px] font-bold tracking-wider text-slate-400 uppercase"
          >
            Penyesuaian Accounting
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-slate-300">
            Perubahan hari aktual atau tarif harian crew ini otomatis
            memperbarui total <strong>Form Dinas</strong> dan sisa uang muka SPJ.
          </p>
        </div>
      </div>

      <!-- Right Main Form Panel -->
      <div class="flex max-h-[90vh] min-h-0 flex-col overflow-hidden">
        <div
          class="flex shrink-0 items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-9 dark:border-slate-800"
        >
          <div>
            <h3
              class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white"
            >
              Edit Uang Dinas — {editingRow.driver.name}
            </h3>
            <p
              class="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400"
            >
              Dokumen {editingRow.spj?.spjCode ?? ""} • Armada {editingRow.spj
                ?.vehicle.plateNumber ?? ""} ({editingRow.spj?.destination ??
                ""})
            </p>
          </div>
          <button
            type="button"
            onclick={() => (editModalOpen = false)}
            class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Tutup"
          >
            <X class="size-5" />
          </button>
        </div>

        <form
          onsubmit={handleSaveEdit}
          class="flex min-h-0 flex-1 flex-col"
          novalidate
        >
          <div class="flex-1 space-y-7 overflow-y-auto px-7 py-6 sm:px-9">
            {#if editError}
              <div
                class="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              >
                <TriangleAlert class="size-4 shrink-0" />
                <span>{editError}</span>
              </div>
            {/if}

            <!-- SECTION 1: Posisi & Durasi Hari -->
            <div class="space-y-4">
              <div class="flex items-center gap-2">
                <span
                  class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                >
                  1
                </span>
                <h4
                  class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
                >
                  Posisi Crew &amp; Durasi Perjalanan
                </h4>
              </div>

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    for="ed-role"
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Posisi Penugasan
                  </label>
                  <select
                    id="ed-role"
                    bind:value={editRoleType}
                    class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  >
                    <option value="DRIVER">Driver Utama</option>
                    <option value="ASISTEN_DRIVER">Asisten Driver</option>
                  </select>
                </div>

                <div>
                  <label
                    for="ed-data"
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Hari Data / Estimasi SPJ
                  </label>
                  <input
                    id="ed-data"
                    type="number"
                    min="1"
                    bind:value={editDaysData}
                    class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label
                  for="ed-act"
                  class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                >
                  Hari Aktual Dihitung
                </label>
                <div class="flex flex-wrap items-center gap-3">
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      onclick={() =>
                        (editDaysActual = Math.max(
                          1,
                          Number(editDaysActual) - 1,
                        ))}
                      class="flex size-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      aria-label="Kurangi 1 hari"
                    >
                      <Minus class="size-4" />
                    </button>
                    <input
                      id="ed-act"
                      type="number"
                      min="1"
                      bind:value={editDaysActual}
                      class="w-28 rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-base font-bold tabular-nums text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                    <button
                      type="button"
                      onclick={() =>
                        (editDaysActual = Math.max(
                          1,
                          Number(editDaysActual) + 1,
                        ))}
                      class="flex size-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      aria-label="Tambah 1 hari"
                    >
                      <Plus class="size-4" />
                    </button>
                  </div>

                  <div class="flex flex-wrap gap-1.5">
                    {#each DAY_PRESETS as d}
                      <button
                        type="button"
                        onclick={() => (editDaysActual = d)}
                        class="rounded-xl border px-2.5 py-1.5 text-xs font-bold transition
                          {Number(editDaysActual) === d
                          ? 'border-brand-600 bg-brand-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}"
                      >
                        {d}h
                      </button>
                    {/each}
                  </div>
                </div>
              </div>
            </div>

            <!-- SECTION 2: Tarif Harian -->
            <div
              class="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span
                    class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                  >
                    2
                  </span>
                  <h4
                    class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
                  >
                    Tarif Harian Crew (IDR / Hari)
                  </h4>
                </div>
                <button
                  type="button"
                  onclick={() => {
                    editMealRate = DEFAULT_MEAL_RATE;
                    editPocketRate = DEFAULT_POCKET_RATE;
                  }}
                  class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <RotateCcw class="size-3" /> Reset 75rb / 50rb
                </button>
              </div>

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    for="ed-meal"
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Uang Makan / Hari (IDR)
                  </label>
                  <div class="relative">
                    <Utensils
                      class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-emerald-500"
                    />
                    <input
                      id="ed-meal"
                      type="number"
                      min="0"
                      step="5000"
                      bind:value={editMealRate}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-base font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    for="ed-pock"
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Uang Saku / Hari (IDR)
                  </label>
                  <div class="relative">
                    <Coins
                      class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-brand-500"
                    />
                    <input
                      id="ed-pock"
                      type="number"
                      min="0"
                      step="5000"
                      bind:value={editPocketRate}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-10 text-base font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            class="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-9 dark:border-slate-800 dark:bg-slate-950/40"
          >
            <button
              type="button"
              onclick={() => (editModalOpen = false)}
              class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
            >
              {#if savingEdit}
                <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
              {:else}
                <Save class="size-4" /> Simpan Perubahan
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

<!-- ========================================================= -->
<!-- MODAL 3: KONFIRMASI HAPUS (CLEAN DIALOG 2XL)              -->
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
          <div
            class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400"
          >
            <Trash2 class="size-6" />
          </div>
          <div class="min-w-0 flex-1">
            <h3 class="text-lg font-bold text-slate-900 dark:text-white">
              {deleteConfirm.title}
            </h3>
            <p
              class="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400"
            >
              {deleteConfirm.subtitle}
            </p>
          </div>
        </div>
      </div>

      <div
        class="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-950/40"
      >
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
