<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, fly, scale } from 'svelte/transition';
  import { auth } from '#lib/stores/auth.svelte';
  import BorderBeam from '#lib/components/ui/BorderBeam.svelte';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import {
    Users,
    Truck,
    Smartphone,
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
    Phone,
    Wallet,
    Hash,
    User,
    UserCheck,
    Sparkles,
    ArrowUpRight,
    Check,
    WandSparkles,
    AtSign,
    Lock,
    Eye,
    EyeOff,
    BadgeCheck,
    Route
  } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';

  type TabKey = 'drivers' | 'positions';
  type DriverPosition = 'DRIVER' | 'ASISTEN_DRIVER';

  interface LinkedUser {
    id: number;
    username: string;
    name: string;
    isActive: boolean;
    role: { id: number; code: string; name: string };
  }

  interface ActiveTrip {
    id: number;
    spjCode: string;
    destination: string;
  }

  interface DriverRow {
    id: number;
    nik: string;
    name: string;
    position: DriverPosition;
    baseSalary: number;
    phone: string | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    linkedUsers: LinkedUser[];
    activeTrip: ActiveTrip | null;
    totalTrips: number;
  }

  interface RoleOption {
    id: number;
    code: string;
    name: string;
  }

  // Active Tab
  let activeTab = $state<TabKey>('drivers');

  // Data States
  let drivers = $state<DriverRow[]>([]);
  let roles = $state<RoleOption[]>([]);
  let loading = $state(true);
  let error = $state('');

  // Toast Notification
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
  let positionFilter = $state<'ALL' | DriverPosition>('ALL');
  let statusFilter = $state<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // KPI Metrics
  const totalCrew = $derived(drivers.length);
  const primaryDriversCount = $derived(drivers.filter((d) => d.position === 'DRIVER').length);
  const assistantDriversCount = $derived(
    drivers.filter((d) => d.position === 'ASISTEN_DRIVER').length
  );
  const activeCrewCount = $derived(drivers.filter((d) => d.isActive).length);
  const linkedMobileCount = $derived(
    drivers.filter((d) => d.linkedUsers && d.linkedUsers.length > 0).length
  );

  const filteredDrivers = $derived(
    drivers.filter((d) => {
      const matchPos = positionFilter === 'ALL' || d.position === positionFilter;
      const matchStatus =
        statusFilter === 'ALL' || (statusFilter === 'ACTIVE' ? d.isActive : !d.isActive);
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        d.nik.toLowerCase().includes(q) ||
        d.name.toLowerCase().includes(q) ||
        (d.phone?.toLowerCase().includes(q) ?? false) ||
        d.linkedUsers.some((u) => u.username.toLowerCase().includes(q));
      return matchPos && matchStatus && matchQuery;
    })
  );

  // Modal Tambah / Edit Crew
  let crewModalOpen = $state(false);
  let editingDriverId = $state<number | null>(null);
  let formNik = $state('');
  let formName = $state('');
  let formPosition = $state<DriverPosition>('DRIVER');
  let formBaseSalary = $state<number>(0);
  let formPhone = $state('');
  let formIsActive = $state(true);
  let formError = $state('');
  let savingCrew = $state(false);
  let generatingNik = $state(false);

  // Modal Quick Buat Akun Mobile (Tab 2 / Shortcut)
  let mobileModalOpen = $state(false);
  let targetDriverForAccount = $state<DriverRow | null>(null);
  let accUsername = $state('');
  let accPassword = $state('');
  let showAccPassword = $state(false);
  let accError = $state('');
  let savingAccount = $state(false);

  // Modal Konfirmasi Hapus
  let deleteConfirm = $state<{
    id: number;
    title: string;
    subtitle: string;
  } | null>(null);
  let deleting = $state(false);

  const POSITION_INFO: Record<
    DriverPosition,
    {
      label: string;
      code: DriverPosition;
      badge: string;
      avatar: string;
      bar: string;
      description: string;
      mealAllowance: number;
      pocketMoney: number;
    }
  > = {
    DRIVER: {
      label: 'Driver Utama',
      code: 'DRIVER',
      badge:
        'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300',
      avatar: 'from-brand-500 to-sky-600',
      bar: 'from-brand-500 via-sky-500 to-cyan-400',
      description:
        'Bertanggung jawab atas kemudi armada utama, pemindaian foto OCR odometer keberangkatan & kedatangan, pelacakan GPS trip, serta pencatatan struk BBM & biaya perjalanan.',
      mealAllowance: 75000,
      pocketMoney: 50000
    },
    ASISTEN_DRIVER: {
      label: 'Asisten Driver',
      code: 'ASISTEN_DRIVER',
      badge:
        'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300',
      avatar: 'from-indigo-500 to-violet-600',
      bar: 'from-indigo-500 via-violet-500 to-fuchsia-500',
      description:
        'Mendampingi Driver Utama selama operasional perjalanan SPJ, pengawasan muatan, bongkar muat, serta berhak atas perhitungan uang makan & uang saku harian.',
      mealAllowance: 75000,
      pocketMoney: 50000
    }
  };

  const selectedFormPosStyle = $derived(POSITION_INFO[formPosition]);

  function getInitials(name: string) {
    return (
      name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0] ?? '')
        .join('')
        .toUpperCase() || 'CR'
    );
  }

  function formatRupiah(amount: number) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(Number.isFinite(amount) ? amount : 0);
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (deleteConfirm && !deleting) deleteConfirm = null;
    else if (crewModalOpen && !savingCrew) crewModalOpen = false;
    else if (mobileModalOpen && !savingAccount) mobileModalOpen = false;
  }

  async function loadAll() {
    loading = true;
    error = '';
    try {
      const headers = { Authorization: `Bearer ${auth.token}` };
      const [dRes, rRes] = await Promise.all([
        fetch(`${API_BASE}/drivers`, { headers }),
        fetch(`${API_BASE}/users/roles`, { headers })
      ]);

      if (!dRes.ok) {
        const body = await dRes.json().catch(() => ({}));
        throw new Error(body.message ?? `Gagal memuat data crew (${dRes.status})`);
      }

      drivers = await dRes.json();
      if (rRes.ok) roles = await rRes.json();
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal terhubung ke server API.';
    } finally {
      loading = false;
    }
  }

  async function fetchAutoNik() {
    generatingNik = true;
    try {
      const res = await fetch(`${API_BASE}/drivers/next-nik`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (res.ok) {
        const data: { nextNik: string } = await res.json();
        formNik = data.nextNik;
      }
    } catch {
      // fallback client-side
      const next = drivers.length + 1;
      formNik = `SJTK${String(next).padStart(4, '0')}`;
    } finally {
      generatingNik = false;
    }
  }

  async function openCreateCrew() {
    editingDriverId = null;
    formNik = '';
    formName = '';
    formPosition = 'DRIVER';
    formBaseSalary = 0;
    formPhone = '';
    formIsActive = true;
    formError = '';
    crewModalOpen = true;
    await fetchAutoNik();
  }

  function openEditCrew(d: DriverRow) {
    editingDriverId = d.id;
    formNik = d.nik;
    formName = d.name;
    formPosition = d.position;
    formBaseSalary = d.baseSalary;
    formPhone = d.phone ?? '';
    formIsActive = d.isActive;
    formError = '';
    crewModalOpen = true;
  }

  async function handleSaveCrew(e: SubmitEvent) {
    e.preventDefault();
    formError = '';

    if (!formNik.trim() || !formName.trim()) {
      formError = 'NIK dan nama lengkap crew wajib diisi.';
      return;
    }
    if (Number(formBaseSalary) < 0) {
      formError = 'Gaji pokok tidak boleh bernilai negatif.';
      return;
    }

    savingCrew = true;
    try {
      const payload = {
        nik: formNik.trim().toUpperCase(),
        name: formName.trim(),
        position: formPosition,
        baseSalary: Number(formBaseSalary) || 0,
        phone: formPhone.trim() || null,
        isActive: formIsActive
      };

      const url =
        editingDriverId === null ? `${API_BASE}/drivers` : `${API_BASE}/drivers/${editingDriverId}`;
      const method = editingDriverId === null ? 'POST' : 'PATCH';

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
        throw new Error(msg ?? 'Gagal menyimpan data crew.');
      }

      const isCreate = editingDriverId === null;
      crewModalOpen = false;
      await loadAll();
      showToast(
        isCreate ? 'Data crew baru berhasil ditambahkan.' : 'Data crew berhasil diperbarui.'
      );
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.';
    } finally {
      savingCrew = false;
    }
  }

  function openQuickMobileAccount(d: DriverRow) {
    targetDriverForAccount = d;
    accUsername = d.nik.toLowerCase();
    accPassword = '';
    showAccPassword = false;
    accError = '';
    mobileModalOpen = true;
  }

  async function handleCreateMobileAccount(e: SubmitEvent) {
    e.preventDefault();
    if (!targetDriverForAccount) return;
    accError = '';

    if (!accUsername.trim()) {
      accError = 'Username login wajib diisi.';
      return;
    }
    if (accPassword.trim().length < 3) {
      accError = 'Password minimal 3 karakter.';
      return;
    }

    const driverRole = roles.find((r) => r.code === 'DRIVER');
    if (!driverRole) {
      accError = 'Role DRIVER belum ditemukan di database.';
      return;
    }

    savingAccount = true;
    try {
      const res = await fetch(`${API_BASE}/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify({
          name: targetDriverForAccount.name,
          username: accUsername.trim(),
          password: accPassword.trim(),
          roleId: driverRole.id,
          driverId: targetDriverForAccount.id,
          isActive: true
        })
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = Array.isArray(body.message) ? body.message[0] : body.message;
        throw new Error(msg ?? 'Gagal membuat akun mobile driver.');
      }

      mobileModalOpen = false;
      await loadAll();
      showToast(`Akun mobile @${accUsername.trim()} berhasil dibuat & dihubungkan.`);
    } catch (err) {
      accError = err instanceof Error ? err.message : 'Gagal membuat akun mobile.';
    } finally {
      savingAccount = false;
    }
  }

  async function executeDelete() {
    if (!deleteConfirm) return;
    deleting = true;
    try {
      const res = await fetch(`${API_BASE}/drivers/${deleteConfirm.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${auth.token}` }
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Gagal menghapus data crew.');
      }

      deleteConfirm = null;
      await loadAll();
      showToast('Data crew berhasil dihapus.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus data crew.', 'error');
      deleteConfirm = null;
    } finally {
      deleting = false;
    }
  }

  onMount(loadAll);
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<svelte:head><title>Master Driver & Crew — isystem trans</title></svelte:head>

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
  <!-- Modern Hero Header + Segmented Pill Tabs (Seragam dengan Manajemen User & Role) -->
  <div class="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <BorderBeam size={180} duration={9} />
    <!-- Ambient Decorative Mesh -->
    <div class="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15"></div>
    <div class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/15"></div>

    <div class="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
      <div class="flex items-start gap-4">
        <div
          class="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-600 to-purple-600 text-white shadow-[0_8px_20px_-4px_rgba(139,92,246,0.5),inset_0_1px_1px_rgba(255,255,255,0.4)]"
        >
          <Users class="size-6" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Master Driver &amp; Crew
            </h2>
            <span class="hidden rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 sm:inline-flex dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
              Personel Armada SJT
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Kelola data induk Driver Utama, Asisten Driver, gaji pokok, serta integrasi akun aplikasi mobile.
          </p>
        </div>
      </div>

      <!-- Primary Actions -->
      <div class="flex flex-wrap items-center gap-2.5">
        <button
          onclick={loadAll}
          disabled={loading}
          title="Muat ulang data"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw class="size-4 {loading ? 'animate-spin' : ''}" />
          <span class="hidden sm:inline">Segarkan</span>
        </button>

        {#if auth.can('master_drivers', 'create')}
          <button
            onclick={openCreateCrew}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <Plus class="size-4" /> Tambah Crew
          </button>
        {/if}
      </div>
    </div>

    <!-- Segmented Tab Bar -->
    <div class="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800/80">
      <div
        role="tablist"
        aria-label="Tab Master Driver dan Posisi Crew"
        class="inline-flex rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'drivers'}
          onclick={() => (activeTab = 'drivers')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'drivers'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Users class="size-4" />
          <span>Data Driver &amp; Crew</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'drivers'
                ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {totalCrew}
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'positions'}
          onclick={() => (activeTab = 'positions')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'positions'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Smartphone class="size-4" />
          <span>Posisi &amp; Akun Mobile</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'positions'
                ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {linkedMobileCount}/{totalCrew}
          </span>
        </button>
      </div>

      <p class="hidden text-xs text-slate-400 md:block">
        {#if activeTab === 'drivers'}
          Menampilkan direktori lengkap Driver Utama dan Asisten Driver PT. Semesta Jaya Transport.
        {:else}
          Standar posisi crew serta status keterhubungan akun login aplikasi Android Driver.
        {/if}
      </p>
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
  <!-- TAB 1: DATA DRIVER & CREW                  -->
  <!-- ========================================== -->
  {#if activeTab === 'drivers'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      <!-- KPI Mini Bento Cards -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Crew Terdaftar</p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                <NumberTicker value={totalCrew} />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <Users class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Driver Utama</p>
              <p class="mt-1 text-2xl font-bold text-brand-600 dark:text-brand-400">
                <NumberTicker value={primaryDriversCount} />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <Truck class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Asisten Driver</p>
              <p class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400">
                <NumberTicker value={assistantDriversCount} />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
              <BadgeCheck class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Crew Aktif / Siap Jalan</p>
              <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                <NumberTicker value={activeCrewCount} />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <UserCheck class="size-5" />
            </div>
          </div>
        </div>
      </div>

      <!-- Crew Data Table Card -->
      <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <!-- Filter & Search Toolbar -->
        <div class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              onclick={() => (positionFilter = 'ALL')}
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                {positionFilter === 'ALL'
                  ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
            >
              Semua Posisi
            </button>
            <button
              onclick={() => (positionFilter = 'DRIVER')}
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                {positionFilter === 'DRIVER'
                  ? 'bg-brand-600 text-white shadow-xs shadow-brand-600/30'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
            >
              Driver Utama
            </button>
            <button
              onclick={() => (positionFilter = 'ASISTEN_DRIVER')}
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                {positionFilter === 'ASISTEN_DRIVER'
                  ? 'bg-violet-600 text-white shadow-xs shadow-violet-600/30'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
            >
              Asisten Driver
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select
              bind:value={statusFilter}
              aria-label="Filter status crew"
              class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-brand-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
            >
              <option value="ALL">Semua Status</option>
              <option value="ACTIVE">Hanya Aktif</option>
              <option value="INACTIVE">Nonaktif</option>
            </select>

            <div class="relative flex-1 sm:flex-initial">
              <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                bind:value={query}
                placeholder="Cari NIK, nama crew, no. HP..."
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

        <!-- Responsive Data Table -->
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th class="px-5 py-3.5">Personel Crew</th>
                <th class="px-4 py-3.5">Posisi</th>
                <th class="px-4 py-3.5">Kontak / No. HP</th>
                <th class="px-4 py-3.5">Gaji Pokok</th>
                <th class="px-4 py-3.5">Akun Mobile</th>
                <th class="px-4 py-3.5">Status</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr>
                  <td colspan="7" class="px-4 py-16 text-center text-slate-400">
                    <LoaderCircle class="mx-auto mb-2.5 size-7 animate-spin text-brand-500" />
                    <p class="text-sm font-medium">Memuat data driver &amp; crew...</p>
                  </td>
                </tr>
              {:else if filteredDrivers.length === 0}
                <tr>
                  <td colspan="7" class="px-4 py-16 text-center">
                    <div class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <Inbox class="size-6" />
                    </div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Tidak ada data crew yang ditemukan
                    </p>
                    <p class="mt-1 text-xs text-slate-400">
                      Coba ubah filter posisi atau tambahkan personel crew baru.
                    </p>
                  </td>
                </tr>
              {:else}
                {#each filteredDrivers as d (d.id)}
                  {@const pStyle = POSITION_INFO[d.position]}
                  {@const primaryAccount = d.linkedUsers[0] ?? null}
                  <tr class="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <!-- Avatar + Name + NIK -->
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-3.5">
                        <div
                          class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br {pStyle.avatar} text-xs font-bold text-white shadow-sm ring-1 ring-white/20"
                        >
                          {getInitials(d.name)}
                        </div>
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <p class="truncate font-semibold text-slate-900 dark:text-slate-100">{d.name}</p>
                            {#if d.totalTrips > 0}
                              <span class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {d.totalTrips} trip
                              </span>
                            {/if}
                          </div>
                          <p class="truncate font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {d.nik}
                          </p>
                        </div>
                      </div>
                    </td>

                    <!-- Position Badge -->
                    <td class="px-4 py-3.5">
                      <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold {pStyle.badge}">
                        <Truck class="size-3" />
                        {pStyle.label}
                      </span>
                    </td>

                    <!-- Phone -->
                    <td class="px-4 py-3.5">
                      {#if d.phone}
                        <span class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                          <Phone class="size-3.5 text-slate-400" />
                          {d.phone}
                        </span>
                      {:else}
                        <span class="text-xs text-slate-400">—</span>
                      {/if}
                    </td>

                    <!-- Base Salary -->
                    <td class="px-4 py-3.5 font-medium tabular-nums text-slate-800 dark:text-slate-200">
                      {formatRupiah(d.baseSalary)}
                    </td>

                    <!-- Mobile Account Status -->
                    <td class="px-4 py-3.5">
                      {#if primaryAccount}
                        <span class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          <Smartphone class="size-3.5 text-emerald-500" />
                          <span>@{primaryAccount.username}</span>
                        </span>
                      {:else if auth.user?.role === 'SUPER_ADMIN'}
                        <button
                          type="button"
                          onclick={() => openQuickMobileAccount(d)}
                          class="inline-flex items-center gap-1 rounded-xl border border-dashed border-brand-300 bg-brand-50/50 px-2.5 py-1 text-xs font-semibold text-brand-600 transition hover:bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-300"
                        >
                          <Plus class="size-3" /> Buat Akun
                        </button>
                      {:else}
                        <span class="text-xs text-slate-400">Belum ada</span>
                      {/if}
                    </td>

                    <!-- Status (Active / On Trip / Inactive) -->
                    <td class="px-4 py-3.5">
                      {#if d.activeTrip}
                        <span
                          title="Tujuan: {d.activeTrip.destination}"
                          class="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                        >
                          <span class="size-1.5 animate-pulse rounded-full bg-amber-500"></span>
                          On Trip ({d.activeTrip.spjCode})
                        </span>
                      {:else}
                        <span
                          class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold
                            {d.isActive
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}"
                        >
                          <span
                            class="size-1.5 rounded-full {d.isActive ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'}"
                          ></span>
                          {d.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      {/if}
                    </td>

                    <!-- Icon-only Actions -->
                    <td class="px-5 py-3.5 text-right">
                      <div class="inline-flex items-center justify-end gap-1.5">
                        {#if !primaryAccount && auth.user?.role === 'SUPER_ADMIN'}
                          <button
                            title="Buatkan akun login aplikasi mobile"
                            aria-label="Buatkan akun login aplikasi mobile"
                            onclick={() => openQuickMobileAccount(d)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-violet-500/40 dark:hover:bg-violet-500/15 dark:hover:text-violet-300"
                          >
                            <Smartphone class="size-4" />
                          </button>
                        {/if}

                        {#if auth.can('master_drivers', 'edit')}
                          <button
                            title="Edit data crew"
                            aria-label="Edit data crew"
                            onclick={() => openEditCrew(d)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                          >
                            <Pencil class="size-4" />
                          </button>
                        {/if}

                        {#if auth.can('master_drivers', 'delete')}
                          <button
                            title="Hapus data crew"
                            aria-label="Hapus data crew"
                            onclick={() =>
                              (deleteConfirm = {
                                id: d.id,
                                title: `Hapus crew "${d.name}" (${d.nik})?`,
                                subtitle:
                                  'Data crew yang belum memiliki histori perjalanan SPJ akan dihapus permanen dari sistem.'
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
          <span>Menampilkan <strong>{filteredDrivers.length}</strong> dari <strong>{totalCrew}</strong> personel crew</span>
          <span>Terhubung aplikasi mobile: <strong>{linkedMobileCount}</strong> crew</span>
        </div>
      </div>
    </div>
  {/if}

  <!-- ========================================== -->
  <!-- TAB 2: POSISI & AKUN MOBILE                -->
  <!-- ========================================== -->
  {#if activeTab === 'positions'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-6">
      <!-- Bento Grid Klasifikasi Posisi Crew -->
      <div>
        <div class="mb-3">
          <h3 class="text-base font-bold text-slate-900 dark:text-white">
            Klasifikasi Posisi &amp; Standar Uang Dinas
          </h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Struktur jabatan personel lapangan beserta parameter default perhitungan uang dinas per hari.
          </p>
        </div>

        <div class="grid gap-4 md:grid-cols-2">
          {#each ['DRIVER', 'ASISTEN_DRIVER'] as const as posKey (posKey)}
            {@const info = POSITION_INFO[posKey]}
            {@const posCount = drivers.filter((d) => d.position === posKey).length}
            {@const posActive = drivers.filter((d) => d.position === posKey && d.isActive).length}
            <div
              class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r {info.bar}"></div>

              <div>
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3.5">
                    <div
                      class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br {info.avatar} text-white shadow-sm"
                    >
                      <Truck class="size-5" />
                    </div>
                    <div>
                      <h4 class="text-base font-bold text-slate-900 dark:text-white">{info.label}</h4>
                      <code class="text-[11px] font-semibold text-slate-400">{info.code}</code>
                    </div>
                  </div>

                  <span class="rounded-full border px-3 py-1 text-xs font-bold {info.badge}">
                    {posCount} personel ({posActive} aktif)
                  </span>
                </div>

                <p class="mt-3.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {info.description}
                </p>

                <!-- Standar Uang Dinas Pills -->
                <div class="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Default Uang Makan
                    </p>
                    <p class="mt-0.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                      {formatRupiah(info.mealAllowance)} <span class="text-xs font-normal text-slate-400">/ hari</span>
                    </p>
                  </div>
                  <div>
                    <p class="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Default Uang Saku
                    </p>
                    <p class="mt-0.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                      {formatRupiah(info.pocketMoney)} <span class="text-xs font-normal text-slate-400">/ hari</span>
                    </p>
                  </div>
                </div>
              </div>

              <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <button
                  onclick={() => {
                    positionFilter = posKey;
                    activeTab = 'drivers';
                  }}
                  class="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
                >
                  <span>Filter daftar {info.label}</span>
                  <ArrowUpRight class="size-3.5" />
                </button>
                <span class="text-[11px] text-slate-400">Total default: {formatRupiah(info.mealAllowance + info.pocketMoney)}/hari</span>
              </div>
            </div>
          {/each}
        </div>
      </div>

      <!-- Keterhubungan Akun Aplikasi Mobile Driver -->
      <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center dark:border-slate-800">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white">
              Integrasi Akun Aplikasi Android (`isystem trans Driver`)
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Daftar keterhubungan data induk crew dengan akun login aplikasi mobile untuk pelaporan OCR odometer &amp; GPS.
            </p>
          </div>
          <span class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <Smartphone class="size-3.5" />
            {linkedMobileCount} dari {totalCrew} Crew Siap Login Mobile
          </span>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50/80 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th class="px-5 py-3">NIK &amp; Nama Crew</th>
                <th class="px-4 py-3">Posisi</th>
                <th class="px-4 py-3">Username Aplikasi Mobile</th>
                <th class="px-4 py-3">Status Akun</th>
                <th class="px-5 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
              {#each drivers as d (d.id)}
                {@const pStyle = POSITION_INFO[d.position]}
                {@const acc = d.linkedUsers[0] ?? null}
                <tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td class="px-5 py-3">
                    <p class="font-semibold text-slate-900 dark:text-white">{d.name}</p>
                    <p class="font-mono text-xs text-slate-400">{d.nik}</p>
                  </td>
                  <td class="px-4 py-3">
                    <span class="rounded-full border px-2.5 py-0.5 text-xs font-semibold {pStyle.badge}">
                      {pStyle.label}
                    </span>
                  </td>
                  <td class="px-4 py-3">
                    {#if acc}
                      <span class="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                        @{acc.username}
                      </span>
                    {:else}
                      <span class="text-xs text-slate-400">Belum memiliki akun login</span>
                    {/if}
                  </td>
                  <td class="px-4 py-3">
                    {#if acc}
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold
                          {acc.isActive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}"
                      >
                        {acc.isActive ? 'Siap Digunakan' : 'Akun Nonaktif'}
                      </span>
                    {:else}
                      <span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                        Perlu Dibuatkan Akun
                      </span>
                    {/if}
                  </td>
                  <td class="px-5 py-3 text-right">
                    {#if !acc && auth.user?.role === 'SUPER_ADMIN'}
                      <button
                        type="button"
                        onclick={() => openQuickMobileAccount(d)}
                        class="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-brand-700"
                      >
                        <Plus class="size-3.5" /> Buat Akun Mobile
                      </button>
                    {:else if acc}
                      <a
                        href="/settings/users"
                        class="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
                      >
                        Kelola di User <ArrowUpRight class="size-3.5" />
                      </a>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  {/if}
</div>

<!-- ========================================================= -->
<!-- MODAL: TAMBAH / EDIT CREW (WIDESCREEN SPLIT-PANEL 6XL)    -->
<!-- ========================================================= -->
{#if crewModalOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingCrew) crewModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] lg:grid-cols-[320px_1fr] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Left Showcase Panel: Live 3D Crew ID Card (Seragam dengan Modal User) -->
      <div class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-7 text-white lg:flex">
        <div
          class="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:28px_28px]"
        ></div>
        <div class="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-indigo-500/25 blur-3xl"></div>
        <div class="pointer-events-none absolute -right-16 -bottom-16 size-56 rounded-full bg-brand-500/20 blur-3xl"></div>

        <div class="relative">
          <span class="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-300">
            <Sparkles class="size-3 text-indigo-400" />
            Live Preview ID Crew
          </span>

          <!-- Floating 3D Glass Crew Identity Card -->
          <div class="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md">
            <div class="flex items-center justify-between">
              <div
                class="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br {selectedFormPosStyle.avatar} text-lg font-extrabold text-white shadow-[0_8px_20px_-4px_rgba(99,102,241,0.5),inset_0_1px_1px_rgba(255,255,255,0.4)] ring-1 ring-white/25 transition-all duration-300"
              >
                {formName.trim() ? getInitials(formName) : 'CR'}
              </div>
              <span class="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-cyan-300">
                {formNik.trim().toUpperCase() || 'SJTK0000'}
              </span>
            </div>

            <p class="mt-4 truncate text-base font-bold text-white">
              {formName.trim() || 'Nama Lengkap Crew'}
            </p>
            <p class="mt-0.5 truncate text-xs text-slate-400">
              {formPhone.trim() || 'No. HP belum diisi'}
            </p>

            <div class="mt-4 space-y-2 border-t border-white/10 pt-3.5 text-xs">
              <div class="flex items-center justify-between">
                <span class="text-slate-400">Gaji Pokok</span>
                <span class="font-bold text-white">{formatRupiah(Number(formBaseSalary) || 0)}</span>
              </div>
            </div>

            <div class="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3.5">
              <span class="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white">
                <Truck class="size-3 text-indigo-300" />
                {selectedFormPosStyle.label}
              </span>
              <span
                class="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold
                  {formIsActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700/60 text-slate-400'}"
              >
                <span class="size-1.5 rounded-full {formIsActive ? 'bg-emerald-400' : 'bg-slate-400'}"></span>
                {formIsActive ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
          </div>
        </div>

        <!-- Selected Position Summary Box -->
        <div class="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Tugas: {selectedFormPosStyle.label}
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-slate-300">
            {selectedFormPosStyle.description}
          </p>
        </div>
      </div>

      <!-- Right Main Form Panel -->
      <div class="flex max-h-[88vh] flex-col overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-8 dark:border-slate-800">
          <div>
            <h3 class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              {editingDriverId === null ? 'Tambah Personel Crew Baru' : 'Edit Data Personel Crew'}
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              Lengkapi identitas NIK, posisi jabatan armada, kontak, dan gaji pokok.
            </p>
          </div>
          <button
            type="button"
            onclick={() => (crewModalOpen = false)}
            class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Tutup"
          >
            <X class="size-5" />
          </button>
        </div>

        <!-- Form Body -->
        <form onsubmit={handleSaveCrew} class="flex flex-1 flex-col overflow-y-auto" novalidate>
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

            <!-- Row 1: NIK & Nama Lengkap -->
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="c-nik" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  NIK Personel
                </label>
                <div class="relative flex gap-2">
                  <div class="relative flex-1">
                    <Hash class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="c-nik"
                      type="text"
                      bind:value={formNik}
                      placeholder="SJTK0003"
                      class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 font-mono text-sm uppercase text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                    />
                  </div>
                  {#if editingDriverId === null}
                    <button
                      type="button"
                      disabled={generatingNik}
                      onclick={fetchAutoNik}
                      title="Generate NIK urut otomatis"
                      class="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <WandSparkles class="size-3.5 text-brand-500" />
                      Auto
                    </button>
                  {/if}
                </div>
              </div>

              <div>
                <label for="c-name" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Nama Lengkap Crew
                </label>
                <div class="relative">
                  <User class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="c-name"
                    type="text"
                    bind:value={formName}
                    placeholder="Contoh: Ahmad Supriyadi"
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <!-- Row 2: No. HP & Gaji Pokok -->
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="c-phone" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  No. HP / WhatsApp <span class="font-normal text-slate-400 normal-case">(Opsional)</span>
                </label>
                <div class="relative">
                  <Phone class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="c-phone"
                    type="tel"
                    bind:value={formPhone}
                    placeholder="Contoh: 081254001234"
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label for="c-salary" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Gaji Pokok Bulanan (IDR)
                </label>
                <div class="relative">
                  <Wallet class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="c-salary"
                    type="number"
                    min="0"
                    step="50000"
                    bind:value={formBaseSalary}
                    placeholder="0"
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm tabular-nums text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <!-- Row 3: Clean Uniform Position Selector Pills -->
            <div>
              <span class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                Posisi Jabatan Crew
              </span>
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {#each ['DRIVER', 'ASISTEN_DRIVER'] as const as posKey (posKey)}
                  {@const selected = formPosition === posKey}
                  {@const info = POSITION_INFO[posKey]}
                  <button
                    type="button"
                    onclick={() => (formPosition = posKey)}
                    class="flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all
                      {selected
                        ? 'border-brand-600 bg-brand-600 font-semibold text-white shadow-sm shadow-brand-600/25'
                        : 'border-slate-200 bg-slate-50/70 font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100/80 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'}"
                  >
                    <div class="flex items-center gap-2.5">
                      <Truck class="size-4 shrink-0" />
                      <div>
                        <p class="leading-none font-semibold">{info.label}</p>
                        <p class="mt-1 font-mono text-[11px] opacity-75">{info.code}</p>
                      </div>
                    </div>
                    {#if selected}
                      <Check class="size-4 shrink-0" />
                    {/if}
                  </button>
                {/each}
              </div>
            </div>

            <!-- Row 4: Clean Neutral Status Switch -->
            <div class="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div>
                <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">Status Crew Aktif</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Hanya crew berstatus aktif yang dapat ditugaskan pada penerbitan SPJ baru.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={formIsActive}
                aria-label="Status crew aktif"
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
              onclick={() => (crewModalOpen = false)}
              class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingCrew}
              class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
            >
              {#if savingCrew}
                <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
              {:else}
                <Save class="size-4" /> {editingDriverId === null ? 'Simpan Crew Baru' : 'Simpan Perubahan'}
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

<!-- ========================================================= -->
<!-- MODAL: QUICK BUAT AKUN MOBILE DRIVER (WIDESCREEN 4XL)     -->
<!-- ========================================================= -->
{#if mobileModalOpen && targetDriverForAccount}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingAccount) mobileModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <div class="flex items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-8 dark:border-slate-800">
        <div class="flex items-center gap-3.5">
          <div class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <Smartphone class="size-5" />
          </div>
          <div>
            <h3 class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              Buat Akun Aplikasi Mobile Driver
            </h3>
            <p class="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              Hubungkan <strong>{targetDriverForAccount.name}</strong> ({targetDriverForAccount.nik}) ke aplikasi Android <code>isystem trans Driver</code>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onclick={() => (mobileModalOpen = false)}
          class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          aria-label="Tutup"
        >
          <X class="size-5" />
        </button>
      </div>

      <form onsubmit={handleCreateMobileAccount} novalidate>
        <div class="space-y-5 px-7 py-6 sm:px-8">
          {#if accError}
            <div class="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              <TriangleAlert class="size-4 shrink-0" />
              <span>{accError}</span>
            </div>
          {/if}

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="m-username" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                Username Login Mobile
              </label>
              <div class="relative">
                <AtSign class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="m-username"
                  type="text"
                  bind:value={accUsername}
                  placeholder="Contoh: sjtk0001"
                  class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label for="m-password" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                Password Login Mobile
              </label>
              <div class="relative">
                <Lock class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="m-password"
                  type={showAccPassword ? 'text' : 'password'}
                  bind:value={accPassword}
                  placeholder="Minimal 3 karakter"
                  class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                />
                <button
                  type="button"
                  onclick={() => (showAccPassword = !showAccPassword)}
                  class="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Tampilkan password"
                >
                  {#if showAccPassword}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-950/40">
          <button
            type="button"
            onclick={() => (mobileModalOpen = false)}
            class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={savingAccount}
            class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
          >
            {#if savingAccount}
              <LoaderCircle class="size-4 animate-spin" /> Membuat Akun...
            {:else}
              <Save class="size-4" /> Buat &amp; Hubungkan Akun
            {/if}
          </button>
        </div>
      </form>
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
