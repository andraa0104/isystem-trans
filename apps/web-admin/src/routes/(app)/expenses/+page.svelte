<script lang="ts">
  import { onMount } from "svelte";
  import { fade, fly, scale } from "svelte/transition";
  import { auth } from "#lib/stores/auth.svelte";
  import { compressReceiptImage } from "#lib/utils/image-compression";
  import NumberTicker from "#lib/components/ui/NumberTicker.svelte";
  import ReceiptZoomModal from "#lib/components/ui/ReceiptZoomModal.svelte";
  import {
    Receipt,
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
    Hash,
    User,
    Lock,
    Sparkles,
    Check,
    ArrowUpRight,
    MapPin,
    Hotel,
    Utensils,
    Coins,
    Layers,
    ExternalLink,
  } from "@lucide/svelte";

  const API_BASE =
    import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api/v1";
  const SERVER_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, "");

  type TabKey = "logs" | "summary";
  type ExpenseGroupKey =
    | "LAIN_LAIN"
    | "TRANSPORTASI"
    | "HOTEL"
    | "MAKAN"
    | "UANG_SAKU";

  interface ExpenseGroupMeta {
    key: ExpenseGroupKey;
    label: string;
    shortLabel: string;
    hint: string;
    badgeClass: string;
    cardAccentClass: string;
    activeButtonClass: string;
    quickTags: string[];
  }

  const EXPENSE_GROUPS: ExpenseGroupMeta[] = [
    {
      key: "LAIN_LAIN",
      label: "Lain-lain Operasional",
      shortLabel: "Lain-lain",
      hint: "e-Toll, parkir, retribusi, cuci truk, tambal ban, bongkar muat.",
      badgeClass:
        "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300",
      cardAccentClass: "from-violet-500 via-purple-500 to-fuchsia-600",
      activeButtonClass:
        "border-violet-600 bg-violet-600 text-white shadow-sm shadow-violet-600/25",
      quickTags: [
        "Pembayaran e-Toll",
        "Parkir & Retribusi Kawasan",
        "Tambal / Angin Ban",
        "Cuci Truk Operasional",
        "Upah Bongkar Muat",
        "Timbangan Jembatan",
      ],
    },
    {
      key: "TRANSPORTASI",
      label: "Transportasi Non-BBM",
      shortLabel: "Transportasi",
      hint: "Tiket kapal ferry, penyeberangan sungai/laut, pengawalan.",
      badgeClass:
        "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
      cardAccentClass: "from-cyan-400 via-sky-500 to-blue-600",
      activeButtonClass:
        "border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/25",
      quickTags: [
        "Tiket Penyeberangan Ferry",
        "Tiket Kapal Ro-Ro",
        "Biaya Jembatan / Dermaga",
        "Transportasi Lokal Crew",
      ],
    },
    {
      key: "HOTEL",
      label: "Hotel & Penginapan",
      shortLabel: "Hotel",
      hint: "Biaya penginapan atau mess crew selama perjalanan luar kota.",
      badgeClass:
        "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300",
      cardAccentClass: "from-amber-400 via-orange-500 to-amber-600",
      activeButtonClass:
        "border-amber-600 bg-amber-600 text-white shadow-sm shadow-amber-600/25",
      quickTags: [
        "Penginapan Hotel Crew (1 Malam)",
        "Sewa Kamar Transit Pelabuhan",
        "Mess Istirahat Luar Kota",
      ],
    },
    {
      key: "MAKAN",
      label: "Konsumsi / Makan Tambahan",
      shortLabel: "Makan",
      hint: "Biaya makan tambahan di luar uang makan harian standar Form Dinas.",
      badgeClass:
        "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
      cardAccentClass: "from-emerald-400 via-teal-500 to-emerald-600",
      activeButtonClass:
        "border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/25",
      quickTags: [
        "Makan Lembur Bongkar Muat",
        "Konsumsi Tambahan Perjalanan",
        "Air Minum & Logistik Kabin",
      ],
    },
    {
      key: "UANG_SAKU",
      label: "Uang Saku Tambahan",
      shortLabel: "Uang Saku",
      hint: "Tambahan uang saku atau insentif khusus di luar tarif harian crew.",
      badgeClass:
        "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300",
      cardAccentClass: "from-rose-400 via-pink-500 to-rose-600",
      activeButtonClass:
        "border-rose-600 bg-rose-600 text-white shadow-sm shadow-rose-600/25",
      quickTags: [
        "Insentif Pengiriman Cepat",
        "Tambahan Uang Saku Hari Libur",
        "Tunjangan Tunggu Muatan",
      ],
    },
  ];

  const GROUP_META_MAP: Record<ExpenseGroupKey, ExpenseGroupMeta> =
    Object.fromEntries(EXPENSE_GROUPS.map((g) => [g.key, g])) as Record<
      ExpenseGroupKey,
      ExpenseGroupMeta
    >;

  interface SpjOption {
    id: number;
    spjNumber: number;
    spjCode: string;
    spjDate: string;
    departDate: string;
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
    driver: {
      id: number;
      nik: string;
      name: string;
      position: string;
    };
  }

  interface ExpenseRow {
    id: number;
    spjId: number;
    expenseDate: string;
    expenseGroup: ExpenseGroupKey;
    description: string;
    receiptNumber: string | null;
    amountRp: number;
    receiptPhotoUrl: string | null;
    lat: number | null;
    lng: number | null;
    createdAt: string;
    spj: {
      id: number;
      spjNumber: number;
      spjCode: string;
      spjDate: string;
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
      driver: {
        id: number;
        nik: string;
        name: string;
        position: string;
      };
    } | null;
    creator: {
      id: number;
      name: string;
      username: string;
    };
    isLockedByClosedSpj: boolean;
  }

  // Active Tab
  let activeTab = $state<TabKey>("logs");

  // Data States
  let expenses = $state<ExpenseRow[]>([]);
  let openSpjs = $state<SpjOption[]>([]);
  let allSpjs = $state<SpjOption[]>([]);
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
  let groupFilter = $state<"ALL" | ExpenseGroupKey>("ALL");
  let spjFilter = $state<string>("ALL");

  // KPI Metrics (Svelte 5 $derived)
  const totalExpenseRecords = $derived(expenses.length);
  const totalExpenseSpendRp = $derived(
    expenses.reduce((sum, e) => sum + (Number(e.amountRp) || 0), 0),
  );
  const currentMonthSpendRp = $derived.by(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    return expenses
      .filter((e) => e.expenseDate.startsWith(ym))
      .reduce((sum, e) => sum + (Number(e.amountRp) || 0), 0);
  });
  const attachedReceiptsCount = $derived(
    expenses.filter((e) => Boolean(e.receiptPhotoUrl)).length,
  );

  const filteredExpenses = $derived(
    expenses.filter((e) => {
      const matchGroup =
        groupFilter === "ALL" || e.expenseGroup === groupFilter;
      const matchSpj = spjFilter === "ALL" || String(e.spjId) === spjFilter;
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        e.description.toLowerCase().includes(q) ||
        (e.receiptNumber?.toLowerCase().includes(q) ?? false) ||
        (e.spj?.spjCode.toLowerCase().includes(q) ?? false) ||
        (e.spj?.destination.toLowerCase().includes(q) ?? false) ||
        (e.spj?.vehicle.plateNumber.toLowerCase().includes(q) ?? false) ||
        (e.spj?.vehicle.vehicleCode.toLowerCase().includes(q) ?? false) ||
        (e.spj?.driver.name.toLowerCase().includes(q) ?? false);
      return matchGroup && matchSpj && matchQuery;
    }),
  );

  // Tab 2: 5-Column Form Dinas Bucket Summary
  const bucketSummary = $derived(
    EXPENSE_GROUPS.map((meta) => {
      const items = expenses.filter((e) => e.expenseGroup === meta.key);
      const totalRp = items.reduce(
        (sum, e) => sum + (Number(e.amountRp) || 0),
        0,
      );
      const sharePct =
        totalExpenseSpendRp > 0
          ? Math.round((totalRp / totalExpenseSpendRp) * 100)
          : 0;
      return {
        meta,
        count: items.length,
        totalRp,
        sharePct,
      };
    }),
  );

  // Tab 2: Per-SPJ Expense Summary
  const spjExpenseSummary = $derived(
    allSpjs.map((spj) => {
      const spjItems = expenses.filter((e) => e.spjId === spj.id);
      const totalRp = spjItems.reduce(
        (sum, e) => sum + (Number(e.amountRp) || 0),
        0,
      );
      const receiptsCount = spjItems.filter((e) =>
        Boolean(e.receiptPhotoUrl),
      ).length;
      return {
        spj,
        itemCount: spjItems.length,
        receiptsCount,
        totalRp,
      };
    }),
  );

  // Zoomable Receipt Lightbox State
  let lightboxOpen = $state(false);
  let lightboxUrl = $state("");
  let lightboxTitle = $state("Nota Biaya Perjalanan");
  let lightboxSubtitle = $state("");

  function resolvePhotoUrl(url: string | null | undefined): string {
    if (!url) return "";
    if (
      url.startsWith("http://") ||
      url.startsWith("https://") ||
      url.startsWith("blob:")
    ) {
      return url;
    }
    return `${SERVER_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
  }

  function openLightbox(
    url: string | null | undefined,
    title: string,
    subtitle = "",
  ) {
    const resolved = resolvePhotoUrl(url);
    if (!resolved) return;
    lightboxUrl = resolved;
    lightboxTitle = title;
    lightboxSubtitle = subtitle;
    lightboxOpen = true;
  }

  // Create / Edit Modal State
  let expenseModalOpen = $state(false);
  let editingExpenseId = $state<number | null>(null);
  let formSpjId = $state<string>("");
  let formDate = $state("");
  let formGroup = $state<ExpenseGroupKey>("LAIN_LAIN");
  let formDescription = $state("");
  let formReceiptNo = $state("");
  let formAmountRp = $state<number>(0);
  let existingPhotoUrl = $state<string | null>(null);
  let removeExistingPhoto = $state(false);

  // Client-side Dual-Layer WebP Compression States
  let compressedFile = $state<File | null>(null);
  let localPreviewUrl = $state<string | null>(null);
  let compressingPhoto = $state(false);
  let compressionInfo = $state<{
    originalKB: number;
    compressedKB: number;
    savings: number;
  } | null>(null);

  let formError = $state("");
  let savingExpense = $state(false);

  // Delete Confirmation Modal State
  let deleteConfirm = $state<{
    id: number;
    title: string;
    subtitle: string;
  } | null>(null);
  let deleting = $state(false);

  const selectedModalSpj = $derived(
    allSpjs.find((s) => String(s.id) === String(formSpjId)) ?? null,
  );

  const activeGroupMeta = $derived(
    GROUP_META_MAP[formGroup] ?? EXPENSE_GROUPS[0],
  );

  function todayIsoDate(): string {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function toInputDate(iso: string | null | undefined): string {
    if (!iso) return todayIsoDate();
    return iso.slice(0, 10);
  }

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

  function authHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${auth.token}`,
    };
  }

  async function loadAll() {
    loading = true;
    error = "";
    try {
      const [expRes, optRes] = await Promise.all([
        fetch(`${API_BASE}/expenses`, { headers: authHeaders() }),
        fetch(`${API_BASE}/expenses/options`, { headers: authHeaders() }),
      ]);

      if (!expRes.ok) {
        const body = await expRes.json().catch(() => ({}));
        throw new Error(
          body.message ?? `Gagal memuat biaya perjalanan (${expRes.status})`,
        );
      }

      expenses = await expRes.json();

      if (optRes.ok) {
        const opts = await optRes.json();
        openSpjs = opts.openSpjs ?? [];
        allSpjs = opts.allSpjs ?? [];
      }
    } catch (e) {
      error =
        e instanceof Error ? e.message : "Tidak dapat terhubung ke server API.";
    } finally {
      loading = false;
    }
  }

  function cleanupPreviewBlob() {
    if (localPreviewUrl && localPreviewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    localPreviewUrl = null;
    compressedFile = null;
    compressionInfo = null;
  }

  function openCreateExpense(
    preselectedSpjId?: number,
    preselectedGroup?: ExpenseGroupKey,
  ) {
    cleanupPreviewBlob();
    editingExpenseId = null;
    const defaultSpj =
      (preselectedSpjId
        ? openSpjs.find((s) => s.id === preselectedSpjId)
        : null) ??
      openSpjs[0] ??
      null;
    formSpjId = defaultSpj ? String(defaultSpj.id) : "";
    formDate = todayIsoDate();
    formGroup = preselectedGroup ?? "LAIN_LAIN";
    formDescription = "";
    formReceiptNo = "";
    formAmountRp = 0;
    existingPhotoUrl = null;
    removeExistingPhoto = false;
    formError = "";
    expenseModalOpen = true;
  }

  function openEditExpense(row: ExpenseRow) {
    cleanupPreviewBlob();
    editingExpenseId = row.id;
    formSpjId = String(row.spjId);
    formDate = toInputDate(row.expenseDate);
    formGroup = row.expenseGroup;
    formDescription = row.description;
    formReceiptNo = row.receiptNumber ?? "";
    formAmountRp = Number(row.amountRp) || 0;
    existingPhotoUrl = row.receiptPhotoUrl;
    removeExistingPhoto = false;
    formError = "";
    expenseModalOpen = true;
  }

  function applyQuickTag(tag: string) {
    const cur = formDescription.trim();
    if (!cur) {
      formDescription = tag;
    } else if (!cur.toLowerCase().includes(tag.toLowerCase())) {
      formDescription = `${cur}, ${tag}`;
    }
  }

  async function handleFileChange(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const rawFile = input.files?.[0];
    if (!rawFile) return;

    if (rawFile.size > 10 * 1024 * 1024) {
      formError = "Ukuran foto maksimal 10 MB.";
      input.value = "";
      return;
    }

    compressingPhoto = true;
    formError = "";
    try {
      cleanupPreviewBlob();
      const result = await compressReceiptImage(rawFile);

      compressedFile = result.file;
      localPreviewUrl = result.previewUrl;
      compressionInfo = {
        originalKB: result.originalSizeKB,
        compressedKB: result.compressedSizeKB,
        savings: result.savingsPercent,
      };
      removeExistingPhoto = false;
    } catch {
      formError =
        "Gagal memproses gambar. Pastikan format JPG, PNG, atau WebP.";
    } finally {
      compressingPhoto = false;
      input.value = "";
    }
  }

  async function handleSaveExpense(e: SubmitEvent) {
    e.preventDefault();
    formError = "";

    if (!formSpjId) {
      formError = "Dokumen SPJ aktif wajib dipilih terlebih dahulu.";
      return;
    }
    if (!formDate) {
      formError = "Tanggal biaya perjalanan wajib diisi.";
      return;
    }
    if (!formDescription.trim()) {
      formError = "Keterangan pengeluaran wajib diisi.";
      return;
    }
    if (Number(formAmountRp) < 0 || Number.isNaN(Number(formAmountRp))) {
      formError = "Nominal biaya perjalanan tidak valid.";
      return;
    }

    savingExpense = true;
    try {
      const fd = new FormData();
      fd.append("spjId", String(formSpjId));
      fd.append("expenseDate", formDate);
      fd.append("expenseGroup", formGroup);
      fd.append("description", formDescription.trim());
      fd.append("receiptNumber", formReceiptNo.trim());
      fd.append("amountRp", String(Number(formAmountRp) || 0));

      if (editingExpenseId !== null && removeExistingPhoto && !compressedFile) {
        fd.append("removePhoto", "true");
      }
      if (compressedFile) {
        fd.append("receiptPhoto", compressedFile, compressedFile.name);
      }

      const isCreate = editingExpenseId === null;
      const url = isCreate
        ? `${API_BASE}/expenses`
        : `${API_BASE}/expenses/${editingExpenseId}`;

      const res = await fetch(url, {
        method: isCreate ? "POST" : "PATCH",
        headers: authHeaders(),
        body: fd,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(", ")
          : data.message;
        throw new Error(msg ?? "Gagal menyimpan data biaya perjalanan.");
      }

      expenseModalOpen = false;
      cleanupPreviewBlob();
      await loadAll();
      showToast(
        isCreate
          ? "Biaya perjalanan berhasil dicatat & disinkronkan ke Form Dinas."
          : "Biaya perjalanan berhasil diperbarui.",
      );
    } catch (err) {
      formError =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan.";
    } finally {
      savingExpense = false;
    }
  }

  async function executeDelete() {
    if (!deleteConfirm) return;
    deleting = true;
    try {
      const res = await fetch(`${API_BASE}/expenses/${deleteConfirm.id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? "Gagal menghapus biaya perjalanan.");
      }

      deleteConfirm = null;
      await loadAll();
      showToast(
        "Item biaya perjalanan berhasil dihapus & Form Dinas diperbarui.",
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal menghapus biaya perjalanan.",
        "error",
      );
      deleteConfirm = null;
    } finally {
      deleting = false;
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    if (lightboxOpen) return;
    if (deleteConfirm && !deleting) deleteConfirm = null;
    else if (expenseModalOpen && !savingExpense) expenseModalOpen = false;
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
<svelte:head><title>Biaya Perjalanan — isystem trans</title></svelte:head>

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
          <Receipt class="size-6" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h2
              class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white"
            >
              Biaya Perjalanan (Trip Expenses)
            </h2>
            <span
              class="hidden rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 sm:inline-flex dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300"
            >
              5 Kolom Form Dinas &amp; WebP Struk
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Pencatatan e-Toll, tiket ferry, hotel crew, parkir, bongkar muat,
            dan biaya operasional jalan yang tersinkron otomatis ke Form Dinas
            SPJ.
          </p>
        </div>
      </div>

      <!-- Primary Actions -->
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          onclick={loadAll}
          disabled={loading}
          title="Muat ulang data biaya perjalanan"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>

        {#if auth.can("trip_expenses", "create")}
          <button
            onclick={() => openCreateExpense()}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <Plus class="size-4" /> Tambah Biaya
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
        aria-label="Tab Log Biaya Perjalanan dan Rekap Form Dinas"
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
          <Receipt class="size-4" />
          <span>Log Biaya Perjalanan</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'logs'
              ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white'
              : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {totalExpenseRecords}
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === "summary"}
          onclick={() => (activeTab = "summary")}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'summary'
            ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Layers class="size-4" />
          <span>Rekap Form Dinas &amp; SPJ</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'summary'
              ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white'
              : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            5 kolom
          </span>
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
  <!-- TAB 1: LOG BIAYA PERJALANAN                               -->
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
                Total Item Biaya
              </p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                <NumberTicker value={totalExpenseRecords} suffix=" item" />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"
            >
              <Receipt class="size-5" />
            </div>
          </div>
        </div>

        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Biaya Jalan Bulan Ini
              </p>
              <p
                class="mt-1 text-2xl font-bold text-brand-600 dark:text-brand-400"
              >
                <NumberTicker
                  value={Math.round(currentMonthSpendRp)}
                  prefix="Rp "
                />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"
            >
              <Calendar class="size-5" />
            </div>
          </div>
        </div>

        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Akumulasi Biaya
              </p>
              <p
                class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400"
              >
                <NumberTicker
                  value={Math.round(totalExpenseSpendRp)}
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

        <div
          class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Lampiran Struk WebP
              </p>
              <p
                class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400"
              >
                <NumberTicker value={attachedReceiptsCount} suffix=" nota" />
              </p>
            </div>
            <div
              class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <ZoomIn class="size-5" />
            </div>
          </div>
        </div>
      </div>

      <!-- Static Dense Operational Table Card (PRD 2.2) -->
      <div
        class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <!-- Filter & Search Toolbar -->
        <div
          class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 xl:flex-row xl:items-center dark:border-slate-800"
        >
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              onclick={() => (groupFilter = "ALL")}
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                {groupFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
            >
              Semua Kelompok
            </button>
            {#each EXPENSE_GROUPS as g (g.key)}
              <button
                onclick={() => (groupFilter = g.key)}
                class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                  {groupFilter === g.key
                  ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
              >
                {g.shortLabel}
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
                placeholder="Cari SPJ, plat, keterangan, no. nota..."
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
                <th class="px-5 py-3.5">Tanggal &amp; Dokumen SPJ</th>
                <th class="px-4 py-3.5">Armada &amp; Driver</th>
                <th class="px-4 py-3.5">Kelompok Form Dinas</th>
                <th class="px-4 py-3.5">Keterangan &amp; No. Nota</th>
                <th class="px-4 py-3.5 text-right">Jumlah Biaya</th>
                <th class="px-4 py-3.5 text-center">Foto Nota</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr>
                  <td colspan="7" class="px-4 py-16 text-center text-slate-400">
                    <LoaderCircle
                      class="mx-auto mb-2.5 size-7 animate-spin text-sky-500"
                    />
                    <p class="text-sm font-medium">
                      Memuat data biaya perjalanan...
                    </p>
                  </td>
                </tr>
              {:else if filteredExpenses.length === 0}
                <tr>
                  <td colspan="7" class="px-4 py-16 text-center">
                    <div
                      class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800"
                    >
                      <Inbox class="size-6" />
                    </div>
                    <p
                      class="text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Belum ada biaya perjalanan tercatat
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      Klik tombol "+ Tambah Biaya" untuk mencatat pengeluaran
                      e-Toll, ferry, hotel, atau operasional SPJ.
                    </p>
                  </td>
                </tr>
              {:else}
                {#each filteredExpenses as row (row.id)}
                  {@const gMeta =
                    GROUP_META_MAP[row.expenseGroup] ?? EXPENSE_GROUPS[0]}
                  <tr
                    class="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <!-- Date + SPJ Link -->
                    <td class="px-5 py-3.5 whitespace-nowrap">
                      <p
                        class="text-xs font-semibold text-slate-800 dark:text-slate-200"
                      >
                        {formatDate(row.expenseDate)}
                      </p>
                      {#if row.spj}
                        <a
                          href="/settlements?spjId={row.spj.id}"
                          title="Lihat Form Dinas {row.spj.spjCode} ({row.spj
                            .destination})"
                          class="mt-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition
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
                      {/if}
                    </td>

                    <!-- Vehicle & Driver -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      {#if row.spj}
                        <div class="flex items-center gap-1.5">
                          <span
                            class="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15"
                          >
                            {row.spj.vehicle.plateNumber}
                          </span>
                          <span class="font-mono text-[11px] text-slate-400">
                            {row.spj.vehicle.vehicleCode}
                          </span>
                        </div>
                        <p
                          class="mt-1 truncate text-xs text-slate-500 dark:text-slate-400"
                        >
                          {row.spj.driver.name} • {row.spj.destination}
                        </p>
                      {:else}
                        <span class="text-xs text-slate-400">—</span>
                      {/if}
                    </td>

                    <!-- Form Dinas Group Badge -->
                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold {gMeta.badgeClass}"
                      >
                        <span class="size-1.5 rounded-full bg-current"></span>
                        {gMeta.shortLabel}
                      </span>
                    </td>

                    <!-- Description, Receipt Number & Optional GPS Pin -->
                    <td class="px-4 py-3.5">
                      <p
                        class="max-w-sm font-medium text-slate-900 dark:text-slate-100"
                      >
                        {row.description}
                      </p>
                      <div
                        class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400"
                      >
                        {#if row.receiptNumber}
                          <span class="font-mono">
                            Nota: #{row.receiptNumber}
                          </span>
                        {:else}
                          <span>Tanpa no. nota</span>
                        {/if}

                        {#if row.lat !== null && row.lng !== null}
                          <a
                            href="https://www.google.com/maps?q={row.lat},{row.lng}"
                            target="_blank"
                            rel="noreferrer"
                            title="Lihat titik koordinat GPS pencatatan struk"
                            class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:text-brand-600 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <MapPin class="size-3 text-rose-500" />
                            <span>GPS</span>
                          </a>
                        {/if}
                      </div>
                    </td>

                    <!-- Amount -->
                    <td
                      class="px-4 py-3.5 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap dark:text-white"
                    >
                      {formatRupiah(row.amountRp)}
                    </td>

                    <!-- Receipt Photo Zoom -->
                    <td class="px-4 py-3.5 text-center whitespace-nowrap">
                      {#if row.receiptPhotoUrl}
                        <button
                          type="button"
                          title="Perbesar foto nota (1x / 2x / 3x)"
                          onclick={() =>
                            openLightbox(
                              row.receiptPhotoUrl,
                              `Nota ${gMeta.shortLabel} — ${row.spj?.spjCode ?? ""}`,
                              `${formatDate(row.expenseDate)} • ${row.description} • ${formatRupiah(row.amountRp)}`,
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
                        {#if auth.can("trip_expenses", "edit")}
                          <button
                            disabled={row.isLockedByClosedSpj}
                            title={row.isLockedByClosedSpj
                              ? "Terkunci karena SPJ sudah CLOSED"
                              : "Edit biaya perjalanan"}
                            aria-label="Edit biaya perjalanan"
                            onclick={() => openEditExpense(row)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 disabled:pointer-events-none disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                          >
                            <Pencil class="size-4" />
                          </button>
                        {/if}

                        {#if auth.can("trip_expenses", "delete")}
                          <button
                            disabled={row.isLockedByClosedSpj}
                            title={row.isLockedByClosedSpj
                              ? "Terkunci karena SPJ sudah CLOSED"
                              : "Hapus biaya perjalanan"}
                            aria-label="Hapus biaya perjalanan"
                            onclick={() =>
                              (deleteConfirm = {
                                id: row.id,
                                title: `Hapus biaya "${row.description}"?`,
                                subtitle: `Transaksi senilai ${formatRupiah(row.amountRp)} pada SPJ ${row.spj?.spjCode ?? ""} akan dihapus permanen dan total Form Dinas diperbarui otomatis.`,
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
            Menampilkan <strong>{filteredExpenses.length}</strong> dari
            <strong>{totalExpenseRecords}</strong> transaksi biaya perjalanan
          </span>
          <span>
            Tersinkron otomatis dengan kolom <strong>
              Form Dinas Settlement
            </strong> pada masing-masing SPJ
          </span>
        </div>
      </div>
    </div>
  {/if}

  <!-- ========================================================= -->
  <!-- TAB 2: REKAP 5 KOLOM FORM DINAS & AKUMULASI PER SPJ       -->
  <!-- ========================================================= -->
  {#if activeTab === "summary"}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-6">
      <!-- 5 Bento Cards: 5 Kolom Form Dinas -->
      <div class="space-y-3">
        <div>
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Distribusi 5 Kolom Akuntansi Form Dinas
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Pengelompokan biaya perjalanan sesuai struktur standar laporan
            pertanggungjawaban Form Dinas PT. SJT.
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {#each bucketSummary as b (b.meta.key)}
            <div
              class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div
                class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r {b.meta
                  .cardAccentClass}"
              ></div>

              <div>
                <div class="flex items-center justify-between gap-2">
                  <span
                    class="rounded-full border px-2.5 py-0.5 text-xs font-bold {b
                      .meta.badgeClass}"
                  >
                    {b.meta.shortLabel}
                  </span>
                  <span class="text-xs font-semibold text-slate-400">
                    {b.count} item
                  </span>
                </div>

                <p
                  class="mt-3 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white"
                >
                  {formatRupiah(b.totalRp)}
                </p>
                <p
                  class="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400"
                >
                  {b.meta.hint}
                </p>

                <!-- Share Bar -->
                <div class="mt-3">
                  <div
                    class="flex items-center justify-between text-[10px] font-semibold text-slate-400"
                  >
                    <span>Porsi Biaya</span>
                    <span>{b.sharePct}%</span>
                  </div>
                  <div
                    class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  >
                    <div
                      class="h-full rounded-full bg-gradient-to-r {b.meta
                        .cardAccentClass} transition-all duration-300"
                      style="width: {b.sharePct}%"
                    ></div>
                  </div>
                </div>
              </div>

              <div
                class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800"
              >
                <button
                  onclick={() => {
                    groupFilter = b.meta.key;
                    activeTab = "logs";
                  }}
                  class="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
                >
                  <span>Filter log</span>
                  <ArrowUpRight class="size-3.5" />
                </button>

                {#if auth.can("trip_expenses", "create")}
                  <button
                    onclick={() => openCreateExpense(undefined, b.meta.key)}
                    class="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Plus class="size-3" /> Catat
                  </button>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      </div>

      <!-- Per-SPJ Expense Table -->
      <div
        class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800"
        >
          <div>
            <h4 class="text-sm font-bold text-slate-900 dark:text-white">
              Akumulasi Biaya Perjalanan per Dokumen SPJ
            </h4>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Klik "Form Dinas" untuk meninjau rekonsiliasi penuh (BBM + Uang
              Dinas + Biaya Jalan + Service).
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
                <th class="px-5 py-3.5">No. SPJ &amp; Tanggal</th>
                <th class="px-4 py-3.5">Armada &amp; Driver</th>
                <th class="px-4 py-3.5">Tujuan &amp; Customer</th>
                <th class="px-4 py-3.5">Status SPJ</th>
                <th class="px-4 py-3.5 text-center">Item / Nota</th>
                <th class="px-4 py-3.5 text-right">Uang Muka Jalan</th>
                <th class="px-4 py-3.5 text-right">Total Biaya Jalan</th>
                <th class="px-5 py-3.5 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if spjExpenseSummary.length === 0}
                <tr>
                  <td
                    colspan="8"
                    class="px-4 py-12 text-center text-sm text-slate-400"
                  >
                    Belum ada dokumen SPJ terdaftar.
                  </td>
                </tr>
              {:else}
                {#each spjExpenseSummary as item (item.spj.id)}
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
                      <p class="mt-0.5 text-xs text-slate-400">
                        {formatDate(item.spj.spjDate)}
                      </p>
                    </td>

                    <td class="px-4 py-3.5 whitespace-nowrap">
                      <span
                        class="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-white dark:bg-slate-950 dark:ring-1 dark:ring-white/15"
                      >
                        {item.spj.vehicle.plateNumber}
                      </span>
                      <p
                        class="mt-1 text-xs text-slate-500 dark:text-slate-400"
                      >
                        {item.spj.driver.name}
                      </p>
                    </td>

                    <td class="px-4 py-3.5">
                      <p class="font-medium text-slate-800 dark:text-slate-100">
                        {item.spj.destination}
                      </p>
                      <p class="text-xs text-slate-400">
                        {item.spj.customerName}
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

                    <td
                      class="px-4 py-3.5 text-center text-xs whitespace-nowrap"
                    >
                      <span
                        class="font-bold text-slate-800 dark:text-slate-200"
                      >
                        {item.itemCount} item
                      </span>
                      <span class="text-slate-400">
                        ({item.receiptsCount} nota)
                      </span>
                    </td>

                    <td
                      class="px-4 py-3.5 text-right tabular-nums text-slate-600 whitespace-nowrap dark:text-slate-300"
                    >
                      {formatRupiah(item.spj.cashAdvanceRp)}
                    </td>

                    <td
                      class="px-4 py-3.5 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap dark:text-white"
                    >
                      {formatRupiah(item.totalRp)}
                    </td>

                    <td class="px-5 py-3.5 text-right whitespace-nowrap">
                      <div class="inline-flex items-center gap-1.5">
                        {#if item.spj.status !== "CLOSED" && auth.can("trip_expenses", "create")}
                          <button
                            onclick={() => openCreateExpense(item.spj.id)}
                            class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Plus class="size-3.5" /> Biaya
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
    </div>
  {/if}
</div>

<!-- ========================================================= -->
<!-- MODAL: TAMBAH / EDIT BIAYA PERJALANAN (WIDESCREEN 6XL)    -->
<!-- ========================================================= -->
{#if expenseModalOpen}
  {@const activePreviewImg =
    localPreviewUrl ??
    (!removeExistingPhoto ? resolvePhotoUrl(existingPhotoUrl) : "")}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingExpense)
        expenseModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] lg:grid-cols-[320px_1fr] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Left Dark 3D Showcase Panel (Seragam dengan User, Driver, Vehicle, Settlement & Service) -->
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
            Live Preview Struk Biaya Jalan
          </span>

          <div
            class="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md"
          >
            <div class="flex items-center justify-between gap-2">
              <div
                class="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br {activeGroupMeta.cardAccentClass} text-white shadow-md"
              >
                <Receipt class="size-6" />
              </div>
              <span
                class="rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-white"
              >
                {selectedModalSpj?.vehicle.plateNumber ?? "PILIH SPJ"}
              </span>
            </div>

            <div class="mt-3.5">
              <span
                class="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200"
              >
                Kolom: {activeGroupMeta.shortLabel}
              </span>
            </div>

            <p class="mt-3 line-clamp-2 text-sm font-bold text-white">
              {formDescription.trim() || "Keterangan Pengeluaran Perjalanan"}
            </p>
            <p class="mt-1 truncate text-xs text-slate-400">
              {selectedModalSpj?.spjCode ?? "Nomor SPJ"}
              {formReceiptNo.trim() ? ` • Nota #${formReceiptNo.trim()}` : ""}
            </p>

            <p
              class="mt-3.5 text-2xl font-extrabold tabular-nums text-cyan-300"
            >
              {formatRupiah(Number(formAmountRp) || 0)}
            </p>

            <div class="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-xs">
              <div class="flex justify-between">
                <span class="text-slate-400">Tanggal Nota</span>
                <span class="font-semibold text-white">
                  {formatDate(formDate)}
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Driver</span>
                <span class="max-w-[150px] truncate font-semibold text-white">
                  {selectedModalSpj?.driver.name ?? "—"}
                </span>
              </div>
              <div class="flex justify-between">
                <span class="text-slate-400">Tujuan</span>
                <span
                  class="max-w-[150px] truncate font-semibold text-emerald-300"
                >
                  {selectedModalSpj?.destination ?? "—"}
                </span>
              </div>
            </div>

            {#if compressionInfo}
              <div
                class="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-2 text-[11px] text-emerald-200"
              >
                WebP Ready: <strong>
                  {compressionInfo.originalKB} KB → {compressionInfo.compressedKB}
                  KB
                </strong>
                ({compressionInfo.savings > 0
                  ? `hemat ${compressionInfo.savings}%`
                  : "optimal"})
              </div>
            {/if}
          </div>
        </div>

        <div
          class="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4"
        >
          <p
            class="text-[11px] font-bold tracking-wider text-slate-400 uppercase"
          >
            Sinkronisasi Form Dinas
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-slate-300">
            Pengeluaran ini otomatis masuk ke kolom <strong>
              {activeGroupMeta.shortLabel.toUpperCase()}
            </strong>
            pada lembar <strong>Form Dinas Settlement</strong> dan memperbarui selisih
            uang muka SPJ secara real-time.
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
              {editingExpenseId === null
                ? "Catat Biaya Perjalanan SPJ"
                : "Edit Biaya Perjalanan SPJ"}
            </h3>
            <p
              class="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400"
            >
              Pilih SPJ aktif, kelompokkan sesuai 5 kolom Form Dinas, dan
              lampirkan foto struk fisik.
            </p>
          </div>
          <button
            type="button"
            onclick={() => (expenseModalOpen = false)}
            class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Tutup"
          >
            <X class="size-5" />
          </button>
        </div>

        <form
          onsubmit={handleSaveExpense}
          class="flex min-h-0 flex-1 flex-col"
          novalidate
        >
          <!-- Scrollable Spacious Form Body -->
          <div class="flex-1 space-y-7 overflow-y-auto px-7 py-6 sm:px-9">
            {#if formError}
              <div
                class="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              >
                <TriangleAlert class="size-4 shrink-0" />
                <span>{formError}</span>
              </div>
            {/if}

            <!-- SECTION 1: Dokumen SPJ & Tanggal Transaksi -->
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
                  Dokumen SPJ &amp; Tanggal Transaksi
                </h4>
              </div>

              {#if openSpjs.length === 0 && editingExpenseId === null}
                <div
                  class="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  <p class="font-bold">
                    Belum ada dokumen SPJ aktif (non-CLOSED).
                  </p>
                  <p class="mt-1">
                    Silakan terbitkan dokumen SPJ terlebih dahulu pada menu <a
                      href="/spj"
                      class="font-bold underline"
                    >
                      Surat Perintah Jalan (SPJ)
                    </a> sebelum mencatat biaya perjalanan.
                  </p>
                </div>
              {/if}

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    for="e-spj"
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Dokumen SPJ Aktif (Belum CLOSED)
                  </label>
                  <div class="relative">
                    <FileText
                      class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                    />
                    <select
                      id="e-spj"
                      bind:value={formSpjId}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm font-semibold text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    >
                      <option value="">— Pilih Nomor SPJ —</option>
                      {#each openSpjs as spj (spj.id)}
                        <option value={String(spj.id)}>
                          {spj.spjCode} • {spj.vehicle.plateNumber} ({spj.destination})
                        </option>
                      {/each}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    for="e-date"
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Tanggal Nota / Pengeluaran
                  </label>
                  <div class="relative">
                    <Calendar
                      class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="e-date"
                      type="date"
                      bind:value={formDate}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {#if selectedModalSpj}
                <div
                  class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div class="flex flex-wrap items-center gap-3">
                    <span
                      class="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <Truck class="size-3.5 text-sky-500" />
                      {selectedModalSpj.vehicle.plateNumber} ({selectedModalSpj
                        .vehicle.vehicleType})
                    </span>
                    <span class="text-slate-300 dark:text-slate-600">•</span>
                    <span
                      class="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300"
                    >
                      <User class="size-3.5 text-brand-500" />
                      {selectedModalSpj.driver.name}
                    </span>
                  </div>
                  <span
                    class="font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Uang Muka SPJ: <strong
                      class="text-brand-600 dark:text-brand-400"
                    >
                      {formatRupiah(selectedModalSpj.cashAdvanceRp)}
                    </strong>
                  </span>
                </div>
              {/if}
            </div>

            <!-- SECTION 2: Kelompok Akuntansi Form Dinas (5 Kolom) -->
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
                  Kelompok Akuntansi Form Dinas (5 Kolom)
                </h4>
              </div>

              <div class="grid gap-3 sm:grid-cols-2">
                {#each EXPENSE_GROUPS as g (g.key)}
                  {@const isSelected = formGroup === g.key}
                  <button
                    type="button"
                    onclick={() => (formGroup = g.key)}
                    class="flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition
                      {isSelected
                      ? g.activeButtonClass
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'}"
                  >
                    <div class="flex items-start gap-3">
                      <div
                        class="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl
                          {isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-slate-600 shadow-2xs dark:bg-slate-900 dark:text-slate-300'}"
                      >
                        {#if g.key === "TRANSPORTASI"}
                          <Truck class="size-4.5" />
                        {:else if g.key === "HOTEL"}
                          <Hotel class="size-4.5" />
                        {:else if g.key === "MAKAN"}
                          <Utensils class="size-4.5" />
                        {:else if g.key === "UANG_SAKU"}
                          <Coins class="size-4.5" />
                        {:else}
                          <Receipt class="size-4.5" />
                        {/if}
                      </div>
                      <div>
                        <p class="text-sm font-bold">{g.label}</p>
                        <p class="mt-0.5 text-xs leading-relaxed opacity-80">
                          {g.hint}
                        </p>
                      </div>
                    </div>
                    {#if isSelected}
                      <Check class="mt-0.5 size-4.5 shrink-0" />
                    {/if}
                  </button>
                {/each}
              </div>
            </div>

            <!-- SECTION 3: Nominal Biaya, Nomor Nota & Keterangan -->
            <div
              class="space-y-4 border-t border-slate-100 pt-6 dark:border-slate-800"
            >
              <div class="flex items-center gap-2">
                <span
                  class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                >
                  3
                </span>
                <h4
                  class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
                >
                  Nominal Biaya, Nomor Nota &amp; Rincian Pengeluaran
                </h4>
              </div>

              <div class="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    for="e-amt"
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Jumlah Biaya (IDR)
                  </label>
                  <div class="relative">
                    <Wallet
                      class="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="e-amt"
                      type="number"
                      min="0"
                      step="5000"
                      bind:value={formAmountRp}
                      class="w-full rounded-xl border border-slate-200 bg-white py-3 pr-4 pl-11 text-base font-bold tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    for="e-rec"
                    class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                  >
                    Nomor Nota / Struk <span
                      class="font-normal text-slate-400 normal-case"
                    >
                      (Opsional)
                    </span>
                  </label>
                  <div class="relative">
                    <Hash
                      class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      id="e-rec"
                      type="text"
                      bind:value={formReceiptNo}
                      placeholder="Contoh: TOLL-88219 / KW-014"
                      class="w-full rounded-xl border border-slate-200 bg-white py-3.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  for="e-desc"
                  class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300"
                >
                  Keterangan Pengeluaran
                </label>
                <textarea
                  id="e-desc"
                  rows="3"
                  maxlength="255"
                  bind:value={formDescription}
                  placeholder="Tuliskan keterangan pengeluaran perjalanan secara jelas (maks. 255 karakter)..."
                  class="w-full rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                ></textarea>
                <div class="mt-2.5 flex flex-wrap gap-2">
                  {#each activeGroupMeta.quickTags as tag}
                    <button
                      type="button"
                      onclick={() => applyQuickTag(tag)}
                      class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      + {tag}
                    </button>
                  {/each}
                </div>
              </div>
            </div>

            <!-- SECTION 4: Lampiran Foto Nota / Struk (Full Width Dual-Layer WebP) -->
            <div
              class="space-y-3 border-t border-slate-100 pt-6 dark:border-slate-800"
            >
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span
                    class="flex size-5 items-center justify-center rounded-md bg-brand-50 font-mono text-[11px] font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300"
                  >
                    4
                  </span>
                  <h4
                    class="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
                  >
                    Lampiran Foto Struk / Nota Fisik
                  </h4>
                </div>
                <span class="text-[11px] font-medium text-slate-400">
                  Kompresi Otomatis WebP 1600px
                </span>
              </div>

              {#if activePreviewImg}
                <div
                  class="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <img
                    src={activePreviewImg}
                    alt="Preview Nota Biaya Perjalanan"
                    class="size-24 shrink-0 rounded-xl border border-slate-200 object-cover shadow-xs dark:border-slate-700"
                  />
                  <div class="min-w-0 flex-1 text-sm">
                    <p
                      class="truncate font-bold text-slate-800 dark:text-slate-100"
                    >
                      {compressedFile
                        ? compressedFile.name
                        : "Foto Struk Tersimpan"}
                    </p>
                    {#if compressionInfo}
                      <p
                        class="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                      >
                        Terkompresi: {compressionInfo.originalKB} KB → {compressionInfo.compressedKB}
                        KB WebP (hemat {compressionInfo.savings}%)
                      </p>
                    {:else}
                      <p class="mt-1 text-xs text-slate-400">
                        Klik tombol Perbesar (Zoom) untuk memeriksa detail angka
                        pada struk.
                      </p>
                    {/if}
                    <div class="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onclick={() =>
                          openLightbox(
                            activePreviewImg,
                            "Pratinjau Struk Biaya Perjalanan",
                          )}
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
                  for="e-photo"
                  class="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-400 hover:bg-brand-50/40 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-brand-500/50"
                >
                  {#if compressingPhoto}
                    <LoaderCircle
                      class="mb-2 size-8 animate-spin text-brand-500"
                    />
                    <span class="text-sm font-semibold text-brand-600">
                      Mengompres foto struk ke WebP 1600px...
                    </span>
                  {:else}
                    <UploadCloud class="mb-2 size-8 text-slate-400" />
                    <span
                      class="text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Klik di sini untuk mengunggah foto struk e-Toll, karcis
                      parkir, atau kuitansi
                    </span>
                    <span class="mt-1 text-xs text-slate-400">
                      Mendukung JPG, PNG, WebP (maks. 10 MB) — otomatis
                      dikompres hemat storage VPS
                    </span>
                  {/if}
                  <input
                    id="e-photo"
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
          <div
            class="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-9 dark:border-slate-800 dark:bg-slate-950/40"
          >
            <button
              type="button"
              onclick={() => (expenseModalOpen = false)}
              class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingExpense || compressingPhoto}
              class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
            >
              {#if savingExpense}
                <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
              {:else}
                <Save class="size-4" />
                {editingExpenseId === null
                  ? "Simpan Biaya Perjalanan"
                  : "Simpan Perubahan"}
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
