<script lang="ts">
  import { onMount } from 'svelte';
  import { fade, fly, scale } from 'svelte/transition';
  import { auth } from '#lib/stores/auth.svelte';
  import { GROUP_ORDER, MENUS, type MenuAction } from '#lib/config/menus';
  import NumberTicker from '#lib/components/ui/NumberTicker.svelte';
  import {
    ShieldCheck,
    Users,
    KeyRound,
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
    Eye,
    EyeOff,
    Truck,
    Lock,
    Sparkles,
    UserCheck,
    Shield,
    ArrowUpRight,
    CheckSquare,
    RotateCcw,
    User,
    AtSign,
    Hash,
    FileText,
    Check
  } from '@lucide/svelte';

  const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
  const CORE_SYSTEM_ROLES = ['SUPER_ADMIN', 'ADMIN_OPS', 'ACCOUNTING', 'MANAGER', 'DRIVER'];

  type TabKey = 'users' | 'roles';

  interface RoleRow {
    id: number;
    code: string;
    name: string;
    description: string | null;
    createdAt?: string;
    _count?: { users: number };
  }

  interface DriverOption {
    id: number;
    nik: string;
    name: string;
    position: string;
  }

  interface UserRow {
    id: number;
    name: string;
    username: string;
    isActive: boolean;
    isOnline?: boolean;
    lastSeenAt?: string | null;
    lastLoginAt: string | null;
    createdAt?: string;
    role: { id: number; code: string; name: string };
    driver: { id: number; nik: string; name: string; position?: string } | null;
  }

  interface MenuPermState {
    canView: boolean;
    canCreate: boolean;
    canEdit: boolean;
    canDelete: boolean;
    canApprove: boolean;
  }

  // Active Tab
  let activeTab = $state<TabKey>('users');

  // Data States
  let users = $state<UserRow[]>([]);
  let roles = $state<RoleRow[]>([]);
  let drivers = $state<DriverOption[]>([]);
  let loading = $state(true);
  let error = $state('');

  // Toast Feedback
  let toast = $state<{ type: 'success' | 'error'; message: string } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  function showToast(message: string, type: 'success' | 'error' = 'success') {
    toast = { type, message };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast = null;
    }, 3500);
  }

  // Filter & Search States (Tab Data User)
  let query = $state('');
  let roleFilter = $state('Semua');
  let statusFilter = $state<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // KPI Metrics
  const totalUsers = $derived(users.length);
  const activeUsersCount = $derived(users.filter((u) => u.isActive).length);
  const linkedDriversCount = $derived(users.filter((u) => u.driver !== null).length);
  const totalRolesCount = $derived(roles.length);

  const filteredUsers = $derived(
    users.filter((u) => {
      const matchRole = roleFilter === 'Semua' || u.role.code === roleFilter;
      const matchStatus =
        statusFilter === 'ALL' || (statusFilter === 'ACTIVE' ? u.isActive : !u.isActive);
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.role.name.toLowerCase().includes(q) ||
        (u.driver?.name.toLowerCase().includes(q) ?? false);
      return matchRole && matchStatus && matchQuery;
    })
  );

  // Modal Tambah / Edit User
  let userModalOpen = $state(false);
  let editingUserId = $state<number | null>(null);
  let formName = $state('');
  let formUsername = $state('');
  let formPassword = $state('');
  let showFormPassword = $state(false);
  let formRoleId = $state<number>(1);
  let formDriverId = $state<string>('');
  let formIsActive = $state(true);
  let formError = $state('');
  let savingUser = $state(false);

  const selectedFormRole = $derived(roles.find((r) => r.id === Number(formRoleId)) ?? roles[0] ?? null);
  const selectedFormRoleStyle = $derived(getRoleStyle(selectedFormRole?.code ?? 'ADMIN_OPS'));

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (deleteConfirm && !deleting) deleteConfirm = null;
    else if (userModalOpen && !savingUser) userModalOpen = false;
    else if (roleModalOpen && !savingRole) roleModalOpen = false;
  }

  // Modal Tambah / Edit Role
  let roleModalOpen = $state(false);
  let editingRoleId = $state<number | null>(null);
  let roleCode = $state('');
  let roleName = $state('');
  let roleDesc = $state('');
  let roleFormError = $state('');
  let savingRole = $state(false);

  // Modal Konfirmasi Hapus (User / Role)
  let deleteConfirm = $state<{
    kind: 'user' | 'role';
    id: number;
    title: string;
    subtitle: string;
  } | null>(null);
  let deleting = $state(false);

  // Permission Matrix State (Tab Data Role & Hak Akses)
  let selectedPermUserId = $state<number | null>(null);
  let permMap = $state<Record<string, MenuPermState>>({});
  let loadingPerms = $state(false);
  let savingPerms = $state(false);
  let permDirty = $state(false);

  const selectedPermUser = $derived(users.find((u) => u.id === selectedPermUserId) ?? null);
  const isSelectedSuperAdmin = $derived(selectedPermUser?.role.code === 'SUPER_ADMIN');

  const groupedMenus = $derived(
    GROUP_ORDER.map((group) => ({
      group,
      items: MENUS.filter((m) => m.group === group)
    })).filter((g) => g.items.length > 0)
  );

  const permColumns: Array<{ key: keyof MenuPermState; label: string; short: MenuAction }> = [
    { key: 'canView', label: 'Lihat', short: 'view' },
    { key: 'canCreate', label: 'Tambah', short: 'create' },
    { key: 'canEdit', label: 'Ubah', short: 'edit' },
    { key: 'canDelete', label: 'Hapus', short: 'delete' },
    { key: 'canApprove', label: 'Approve', short: 'approve' }
  ];

  function createEmptyPermMap(): Record<string, MenuPermState> {
    return Object.fromEntries(
      MENUS.map((m) => [
        m.code,
        {
          canView: false,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canApprove: false
        }
      ])
    );
  }

  function getRoleStyle(code: string) {
    switch (code) {
      case 'SUPER_ADMIN':
        return {
          badge:
            'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300',
          avatar: 'from-violet-500 to-fuchsia-600',
          bar: 'from-violet-500 via-fuchsia-500 to-brand-500'
        };
      case 'ADMIN_OPS':
        return {
          badge:
            'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300',
          avatar: 'from-brand-500 to-sky-600',
          bar: 'from-brand-500 to-sky-400'
        };
      case 'ACCOUNTING':
        return {
          badge:
            'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300',
          avatar: 'from-emerald-500 to-teal-600',
          bar: 'from-emerald-500 to-teal-400'
        };
      case 'MANAGER':
        return {
          badge:
            'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
          avatar: 'from-amber-500 to-orange-600',
          bar: 'from-amber-500 to-orange-400'
        };
      case 'DRIVER':
        return {
          badge:
            'border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300',
          avatar: 'from-cyan-500 to-blue-600',
          bar: 'from-cyan-500 to-blue-400'
        };
      default:
        return {
          badge:
            'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
          avatar: 'from-slate-500 to-slate-700',
          bar: 'from-slate-400 to-slate-600'
        };
    }
  }

  function getInitials(name: string) {
    return (
      name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0] ?? '')
        .join('')
        .toUpperCase() || '?'
    );
  }

  async function loadAll() {
    loading = true;
    error = '';
    try {
      const headers = { Authorization: `Bearer ${auth.token}` };
      const [uRes, rRes, dRes] = await Promise.all([
        fetch(`${API_BASE}/users`, { headers }),
        fetch(`${API_BASE}/users/roles`, { headers }),
        fetch(`${API_BASE}/users/drivers`, { headers })
      ]);

      if (!uRes.ok) {
        const body = await uRes.json().catch(() => ({}));
        throw new Error(body.message ?? `Gagal memuat data user (${uRes.status})`);
      }

      users = await uRes.json();
      if (rRes.ok) roles = await rRes.json();
      if (dRes.ok) drivers = await dRes.json();

      if (users.length > 0) {
        const nonSuper = users.find((u) => u.role.code !== 'SUPER_ADMIN');
        if (!selectedPermUserId || !users.some((u) => u.id === selectedPermUserId)) {
          selectedPermUserId = (nonSuper ?? users[0]).id;
          await loadUserPermissions(selectedPermUserId);
        }
      }
    } catch (err) {
      error = err instanceof Error ? err.message : 'Gagal terhubung ke server API.';
    } finally {
      loading = false;
    }
  }

  async function loadUserPermissions(userId: number) {
    loadingPerms = true;
    permDirty = false;
    const base = createEmptyPermMap();
    const target = users.find((u) => u.id === userId);

    if (target?.role.code === 'SUPER_ADMIN') {
      for (const code of Object.keys(base)) {
        base[code] = {
          canView: true,
          canCreate: true,
          canEdit: true,
          canDelete: true,
          canApprove: true
        };
      }
      permMap = base;
      loadingPerms = false;
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/users/${userId}/permissions`, {
        headers: { Authorization: `Bearer ${auth.token}` }
      });
      if (res.ok) {
        const rows: Array<{
          canView: boolean;
          canCreate: boolean;
          canEdit: boolean;
          canDelete: boolean;
          canApprove: boolean;
          menu: { code: string };
        }> = await res.json();
        for (const r of rows) {
          if (base[r.menu.code]) {
            base[r.menu.code] = {
              canView: r.canView,
              canCreate: r.canCreate,
              canEdit: r.canEdit,
              canDelete: r.canDelete,
              canApprove: r.canApprove
            };
          }
        }
      }
      permMap = base;
    } catch {
      permMap = base;
    } finally {
      loadingPerms = false;
    }
  }

  async function selectUserForPermissions(user: UserRow) {
    activeTab = 'roles';
    selectedPermUserId = user.id;
    await loadUserPermissions(user.id);
  }

  function togglePerm(menuCode: string, key: keyof MenuPermState) {
    if (isSelectedSuperAdmin) return;
    const current = permMap[menuCode];
    if (!current) return;
    const nextVal = !current[key];
    current[key] = nextVal;
    // UX helper: enabling any write/approve action automatically enables View
    if (nextVal && key !== 'canView') {
      current.canView = true;
    }
    // UX helper: disabling View clears dependent actions on that menu
    if (!nextVal && key === 'canView') {
      current.canCreate = false;
      current.canEdit = false;
      current.canDelete = false;
      current.canApprove = false;
    }
    permDirty = true;
  }

  function toggleMenuRowAll(menuCode: string) {
    if (isSelectedSuperAdmin) return;
    const row = permMap[menuCode];
    if (!row) return;
    const allChecked =
      row.canView && row.canCreate && row.canEdit && row.canDelete && row.canApprove;
    const next = !allChecked;
    permMap[menuCode] = {
      canView: next,
      canCreate: next,
      canEdit: next,
      canDelete: next,
      canApprove: next
    };
    permDirty = true;
  }

  function applyPreset(preset: 'FULL' | 'VIEW_ONLY' | 'CLEAR') {
    if (isSelectedSuperAdmin) return;
    const next: Record<string, MenuPermState> = {};
    for (const m of MENUS) {
      next[m.code] = {
        canView: preset !== 'CLEAR',
        canCreate: preset === 'FULL',
        canEdit: preset === 'FULL',
        canDelete: preset === 'FULL',
        canApprove: preset === 'FULL'
      };
    }
    permMap = next;
    permDirty = true;
  }

  async function savePermissions() {
    if (!selectedPermUserId || isSelectedSuperAdmin) return;
    savingPerms = true;
    try {
      const permissions = MENUS.map((m) => ({
        menuCode: m.code,
        ...(permMap[m.code] ?? {
          canView: false,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canApprove: false
        })
      }));

      const res = await fetch(`${API_BASE}/users/${selectedPermUserId}/permissions`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${auth.token}`
        },
        body: JSON.stringify({ permissions })
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Gagal menyimpan hak akses.');
      }

      permDirty = false;
      showToast(`Hak akses untuk ${selectedPermUser?.name ?? 'user'} berhasil disimpan.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan hak akses.', 'error');
    } finally {
      savingPerms = false;
    }
  }

  // User CRUD Handlers
  function openCreateUser() {
    editingUserId = null;
    formName = '';
    formUsername = '';
    formPassword = '';
    showFormPassword = false;
    formRoleId = roles[0]?.id ?? 1;
    formDriverId = '';
    formIsActive = true;
    formError = '';
    userModalOpen = true;
  }

  function openEditUser(u: UserRow) {
    editingUserId = u.id;
    formName = u.name;
    formUsername = u.username;
    formPassword = '';
    showFormPassword = false;
    formRoleId = u.role.id;
    formDriverId = u.driver ? String(u.driver.id) : '';
    formIsActive = u.isActive;
    formError = '';
    userModalOpen = true;
  }

  async function handleSaveUser(e: SubmitEvent) {
    e.preventDefault();
    formError = '';

    if (!formName.trim() || !formUsername.trim()) {
      formError = 'Nama lengkap dan username wajib diisi.';
      return;
    }
    if (editingUserId === null && formPassword.trim().length < 3) {
      formError = 'Password minimal 3 karakter untuk user baru.';
      return;
    }
    if (editingUserId !== null && formPassword.trim() && formPassword.trim().length < 3) {
      formError = 'Password baru minimal 3 karakter.';
      return;
    }

    savingUser = true;
    try {
      const payload: Record<string, unknown> = {
        name: formName.trim(),
        username: formUsername.trim(),
        roleId: Number(formRoleId),
        driverId: formDriverId ? Number(formDriverId) : null,
        isActive: formIsActive
      };
      if (formPassword.trim()) {
        payload.password = formPassword.trim();
      }

      const url =
        editingUserId === null ? `${API_BASE}/users` : `${API_BASE}/users/${editingUserId}`;
      const method = editingUserId === null ? 'POST' : 'PATCH';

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
        throw new Error(body.message ?? 'Gagal menyimpan data user.');
      }

      const isCreate = editingUserId === null;
      userModalOpen = false;
      await loadAll();
      showToast(isCreate ? 'Akun user baru berhasil ditambahkan.' : 'Data user berhasil diperbarui.');
    } catch (err) {
      formError = err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan.';
    } finally {
      savingUser = false;
    }
  }

  // Role CRUD Handlers
  function openCreateRole() {
    editingRoleId = null;
    roleCode = '';
    roleName = '';
    roleDesc = '';
    roleFormError = '';
    roleModalOpen = true;
  }

  function openEditRole(r: RoleRow) {
    editingRoleId = r.id;
    roleCode = r.code;
    roleName = r.name;
    roleDesc = r.description ?? '';
    roleFormError = '';
    roleModalOpen = true;
  }

  async function handleSaveRole(e: SubmitEvent) {
    e.preventDefault();
    roleFormError = '';

    const normalizedCode = roleCode.trim().toUpperCase().replace(/\s+/g, '_');
    if (editingRoleId === null && !normalizedCode) {
      roleFormError = 'Kode role wajib diisi.';
      return;
    }
    if (!roleName.trim()) {
      roleFormError = 'Nama role wajib diisi.';
      return;
    }

    savingRole = true;
    try {
      const url =
        editingRoleId === null
          ? `${API_BASE}/users/roles`
          : `${API_BASE}/users/roles/${editingRoleId}`;
      const method = editingRoleId === null ? 'POST' : 'PATCH';
      const payload =
        editingRoleId === null
          ? { code: normalizedCode, name: roleName.trim(), description: roleDesc.trim() }
          : { name: roleName.trim(), description: roleDesc.trim() };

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
        throw new Error(msg ?? 'Gagal menyimpan role.');
      }

      const isCreate = editingRoleId === null;
      roleModalOpen = false;
      await loadAll();
      showToast(isCreate ? 'Role baru berhasil ditambahkan.' : 'Data role berhasil diperbarui.');
    } catch (err) {
      roleFormError = err instanceof Error ? err.message : 'Gagal menyimpan role.';
    } finally {
      savingRole = false;
    }
  }

  // Delete Confirmation Handler
  async function executeDelete() {
    if (!deleteConfirm) return;
    deleting = true;
    try {
      const targetUrl =
        deleteConfirm.kind === 'user'
          ? `${API_BASE}/users/${deleteConfirm.id}`
          : `${API_BASE}/users/roles/${deleteConfirm.id}`;

      const res = await fetch(targetUrl, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${auth.token}` }
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Gagal menghapus data.');
      }

      const label = deleteConfirm.kind === 'user' ? 'Akun user' : 'Role';
      deleteConfirm = null;
      await loadAll();
      showToast(`${label} berhasil dihapus.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
      deleteConfirm = null;
    } finally {
      deleting = false;
    }
  }

  onMount(() => {
    void loadAll();
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE}/users`, {
          headers: { Authorization: `Bearer ${auth.token}` }
        });
        if (res.ok) {
          const fresh = (await res.json()) as typeof users;
          if (Array.isArray(fresh)) users = fresh;
        }
      } catch {
        // Abaikan error polling presence
      }
    }, 15_000);
    return () => clearInterval(timer);
  });
</script>

<svelte:window onkeydown={handleWindowKeydown} />
<svelte:head><title>Manajemen User & Role — isystem trans</title></svelte:head>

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
    <button onclick={() => (toast = null)} class="ml-1 rounded-lg p-1 opacity-60 hover:opacity-100" aria-label="Tutup notifikasi">
      <X class="size-3.5" />
    </button>
  </div>
{/if}

<div class="space-y-6">
  <!-- Modern Hero Header + Segmented Pill Tabs -->
  <div class="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
    <!-- Ambient Decorative Mesh -->
    <div class="pointer-events-none absolute -top-24 -right-20 size-72 rounded-full bg-brand-500/10 blur-3xl dark:bg-brand-500/15"></div>
    <div class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-violet-500/10 blur-3xl dark:bg-violet-500/15"></div>

    <div class="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
      <div class="flex items-start gap-4">
        <div
          class="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 via-brand-600 to-violet-600 text-white shadow-[0_8px_20px_-4px_rgba(37,99,235,0.5),inset_0_1px_1px_rgba(255,255,255,0.4)]"
        >
          <ShieldCheck class="size-6" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h2 class="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              Manajemen User &amp; Role
            </h2>
            <span class="hidden rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700 sm:inline-flex dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300">
              RBAC Dinamis
            </span>
          </div>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Kelola akun pengguna, struktur role organisasi, serta hak akses menu aplikasi secara terpusat.
          </p>
        </div>
      </div>

      <!-- Adaptive Primary Actions -->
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

        {#if activeTab === 'users' && auth.can('user_management', 'create')}
          <button
            onclick={openCreateUser}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <Plus class="size-4" /> Tambah User
          </button>
        {:else if activeTab === 'roles' && auth.can('user_management', 'create')}
          <button
            onclick={openCreateRole}
            class="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
          >
            <Plus class="size-4" /> Tambah Role
          </button>
        {/if}
      </div>
    </div>

    <!-- Segmented Tab Bar -->
    <div class="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5 dark:border-slate-800/80">
      <div
        role="tablist"
        aria-label="Tab Manajemen User dan Role"
        class="inline-flex rounded-2xl border border-slate-200/80 bg-slate-100/80 p-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70"
      >
        <button
          role="tab"
          aria-selected={activeTab === 'users'}
          onclick={() => (activeTab = 'users')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'users'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <Users class="size-4" />
          <span>Data User</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'users'
                ? 'bg-brand-50 text-brand-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {totalUsers}
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'roles'}
          onclick={() => (activeTab = 'roles')}
          class="flex items-center gap-2.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200
            {activeTab === 'roles'
              ? 'bg-white text-slate-900 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.12)] dark:bg-gradient-to-r dark:from-brand-600/90 dark:to-violet-600/80 dark:text-white dark:shadow-[0_6px_16px_-4px_rgba(37,99,235,0.55)]'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'}"
        >
          <KeyRound class="size-4" />
          <span>Data Role &amp; Hak Akses</span>
          <span
            class="rounded-full px-2 py-0.5 text-xs font-bold
              {activeTab === 'roles'
                ? 'bg-violet-50 text-violet-700 dark:bg-white/20 dark:text-white'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}"
          >
            {totalRolesCount}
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
      <button onclick={loadAll} class="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700">
        Coba lagi
      </button>
    </div>
  {/if}

  <!-- ========================================== -->
  <!-- TAB 1: DATA USER                           -->
  <!-- ========================================== -->
  {#if activeTab === 'users'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-5">
      <!-- KPI Mini Bento Cards -->
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Total Akun User</p>
              <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                <NumberTicker value={totalUsers} />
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
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Akun Aktif</p>
              <p class="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                <NumberTicker value={activeUsersCount} />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <UserCheck class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Jenis Role</p>
              <p class="mt-1 text-2xl font-bold text-violet-600 dark:text-violet-400">
                <NumberTicker value={totalRolesCount} />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
              <Shield class="size-5" />
            </div>
          </div>
        </div>

        <div class="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Terhubung Crew / Driver</p>
              <p class="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                <NumberTicker value={linkedDriversCount} />
              </p>
            </div>
            <div class="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <Truck class="size-5" />
            </div>
          </div>
        </div>
      </div>

      <!-- User Table Card -->
      <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <!-- Filter & Search Toolbar -->
        <div class="flex flex-col justify-between gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              onclick={() => (roleFilter = 'Semua')}
              class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                {roleFilter === 'Semua'
                  ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
            >
              Semua Role
            </button>
            {#each roles as r (r.id)}
              <button
                onclick={() => (roleFilter = r.code)}
                class="rounded-xl px-3 py-1.5 text-xs font-semibold transition
                  {roleFilter === r.code
                    ? 'bg-brand-600 text-white shadow-xs shadow-brand-600/30'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'}"
              >
                {r.name}
              </button>
            {/each}
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <select
              bind:value={statusFilter}
              aria-label="Filter status akun"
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
                placeholder="Cari nama, username, driver..."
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
                <th class="px-5 py-3.5">Pengguna</th>
                <th class="px-4 py-3.5">Role</th>
                <th class="px-4 py-3.5">Crew / Driver</th>
                <th class="px-4 py-3.5">Login Terakhir</th>
                <th class="px-4 py-3.5">Status</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              {#if loading}
                <tr>
                  <td colspan="6" class="px-4 py-16 text-center text-slate-400">
                    <LoaderCircle class="mx-auto mb-2.5 size-7 animate-spin text-brand-500" />
                    <p class="text-sm font-medium">Memuat data user...</p>
                  </td>
                </tr>
              {:else if filteredUsers.length === 0}
                <tr>
                  <td colspan="6" class="px-4 py-16 text-center">
                    <div class="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <Inbox class="size-6" />
                    </div>
                    <p class="text-sm font-semibold text-slate-700 dark:text-slate-200">Tidak ada user yang cocok</p>
                    <p class="mt-1 text-xs text-slate-400">Coba ubah filter role atau kata kunci pencarian.</p>
                  </td>
                </tr>
              {:else}
                {#each filteredUsers as u (u.id)}
                  {@const style = getRoleStyle(u.role.code)}
                  <tr class="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <!-- Avatar + Name + Username -->
                    <td class="px-5 py-3.5">
                      <div class="flex items-center gap-3.5">
                        <div
                          class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br {style.avatar} text-xs font-bold text-white shadow-sm ring-1 ring-white/20"
                        >
                          {getInitials(u.name)}
                        </div>
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <p class="truncate font-semibold text-slate-900 dark:text-slate-100">{u.name}</p>
                            {#if u.id === auth.user?.id}
                              <span class="rounded-md bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-600 dark:bg-brand-500/20 dark:text-brand-300">
                                Anda
                              </span>
                            {/if}
                          </div>
                          <p class="truncate text-xs text-slate-500 dark:text-slate-400">@{u.username}</p>
                        </div>
                      </div>
                    </td>

                    <!-- Role Badge -->
                    <td class="px-4 py-3.5">
                      <span class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold {style.badge}">
                        <Shield class="size-3" />
                        {u.role.name}
                      </span>
                    </td>

                    <!-- Linked Driver -->
                    <td class="px-4 py-3.5">
                      {#if u.driver}
                        <span class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <Truck class="size-3.5 text-slate-400" />
                          <span>{u.driver.nik} — {u.driver.name}</span>
                        </span>
                      {:else}
                        <span class="text-xs text-slate-400">—</span>
                      {/if}
                    </td>

                    <!-- Last Login -->
                    <td class="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {u.lastLoginAt
                        ? new Date(u.lastLoginAt).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })
                        : 'Belum pernah login'}
                    </td>

                    <!-- Status with Pulsing Dot -->
                    <td class="px-4 py-3.5">
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold
                          {u.isActive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}"
                      >
                        <span
                          class="size-1.5 rounded-full {u.isActive ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'}"
                        ></span>
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                      <div class="mt-1">
                        <span
                          class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold
                            {u.isOnline
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}"
                        >
                          <span class="size-1.5 rounded-full {u.isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}"></span>
                          {u.isOnline ? 'Online' : 'Offline'}
                        </span>
                      </div>
                    </td>

                    <!-- Icon-only Actions -->
                    <td class="px-5 py-3.5 text-right">
                      <div class="inline-flex items-center justify-end gap-1.5">
                        <button
                          title="Atur hak akses menu"
                          aria-label="Atur hak akses menu"
                          onclick={() => selectUserForPermissions(u)}
                          class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-violet-500/40 dark:hover:bg-violet-500/15 dark:hover:text-violet-300"
                        >
                          <KeyRound class="size-4" />
                        </button>

                        {#if auth.can('user_management', 'edit')}
                          <button
                            title="Edit akun user"
                            aria-label="Edit akun user"
                            onclick={() => openEditUser(u)}
                            class="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                          >
                            <Pencil class="size-4" />
                          </button>
                        {/if}

                        {#if auth.can('user_management', 'delete')}
                          <button
                            disabled={u.id === auth.user?.id}
                            title={u.id === auth.user?.id
                              ? 'Tidak dapat menghapus akun yang sedang login'
                              : 'Hapus akun user'}
                            aria-label="Hapus akun user"
                            onclick={() =>
                              (deleteConfirm = {
                                kind: 'user',
                                id: u.id,
                                title: `Hapus akun "${u.name}"?`,
                                subtitle: `Username @${u.username} beserta seluruh konfigurasi izin menunya akan dihapus permanen.`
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
          <span>Menampilkan <strong>{filteredUsers.length}</strong> dari <strong>{totalUsers}</strong> akun user</span>
          <span>Klik ikon kunci pada baris user untuk mengatur izin menu</span>
        </div>
      </div>
    </div>
  {/if}

  <!-- ========================================== -->
  <!-- TAB 2: DATA ROLE & HAK AKSES               -->
  <!-- ========================================== -->
  {#if activeTab === 'roles'}
    <div in:fly={{ y: 10, duration: 220 }} class="space-y-6">
      <!-- Bento Grid Daftar Role -->
      <div>
        <div class="mb-3 flex items-center justify-between">
          <div>
            <h3 class="text-base font-bold text-slate-900 dark:text-white">Daftar Role Organisasi</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Kelompok jabatan pengguna di sistem isystem trans.
            </p>
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {#each roles as r (r.id)}
            {@const style = getRoleStyle(r.code)}
            {@const isCore = CORE_SYSTEM_ROLES.includes(r.code)}
            {@const userCount = r._count?.users ?? users.filter((u) => u.role.id === r.id).length}
            <div
              class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <!-- Top Gradient Accent Bar -->
              <div class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r {style.bar}"></div>

              <div>
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3">
                    <div
                      class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br {style.avatar} text-white shadow-sm"
                    >
                      <Shield class="size-5" />
                    </div>
                    <div>
                      <h4 class="font-bold text-slate-900 dark:text-white">{r.name}</h4>
                      <code class="text-[11px] font-semibold text-slate-400">{r.code}</code>
                    </div>
                  </div>

                  <span class="rounded-full border px-2.5 py-0.5 text-xs font-bold {style.badge}">
                    {userCount} akun
                  </span>
                </div>

                <p class="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {r.description || 'Tidak ada deskripsi tambahan untuk role ini.'}
                </p>
              </div>

              <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <button
                  onclick={() => {
                    roleFilter = r.code;
                    activeTab = 'users';
                  }}
                  class="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
                >
                  <span>Lihat user</span>
                  <ArrowUpRight class="size-3.5" />
                </button>

                <div class="inline-flex items-center gap-1.5">
                  {#if isCore}
                    <span
                      title="Role bawaan sistem"
                      class="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    >
                      <Lock class="size-3" /> Sistem
                    </span>
                  {/if}

                  {#if auth.can('user_management', 'edit')}
                    <button
                      title="Edit nama & deskripsi role"
                      aria-label="Edit role"
                      onclick={() => openEditRole(r)}
                      class="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-brand-500/15 dark:hover:text-brand-300"
                    >
                      <Pencil class="size-3.5" />
                    </button>
                  {/if}

                  {#if !isCore && auth.can('user_management', 'delete')}
                    <button
                      title="Hapus role kustom"
                      aria-label="Hapus role"
                      onclick={() =>
                        (deleteConfirm = {
                          kind: 'role',
                          id: r.id,
                          title: `Hapus role "${r.name}" (${r.code})?`,
                          subtitle: 'Role hanya dapat dihapus jika tidak ada akun user yang sedang menggunakannya.'
                        })}
                      class="rounded-lg border border-red-200 p-1.5 text-red-500 transition hover:bg-red-50 dark:border-red-500/30 dark:hover:bg-red-500/15"
                    >
                      <Trash2 class="size-3.5" />
                    </button>
                  {/if}
                </div>
              </div>
            </div>
          {/each}
        </div>
      </div>

      <!-- Interactive Menu Permission Matrix -->
      <div class="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div class="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center dark:border-slate-800">
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-base font-bold text-slate-900 dark:text-white">Matriks Hak Akses Menu per User</h3>
              {#if permDirty}
                <span class="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                  Belum disimpan
                </span>
              {/if}
            </div>
            <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pilih akun pengguna untuk menyesuaikan izin Lihat, Tambah, Ubah, Hapus, dan Approve di setiap modul.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <!-- User Picker -->
            <select
              value={selectedPermUserId ?? ''}
              onchange={(e) => {
                const id = Number((e.currentTarget as HTMLSelectElement).value);
                selectedPermUserId = id;
                loadUserPermissions(id);
              }}
              aria-label="Pilih user untuk diatur hak aksesnya"
              class="min-w-60 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-800 focus:border-brand-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {#each users as u (u.id)}
                <option value={u.id}>{u.name} (@{u.username}) — {u.role.code}</option>
              {/each}
            </select>

            {#if !isSelectedSuperAdmin}
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  onclick={() => applyPreset('FULL')}
                  class="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <CheckSquare class="size-3.5" /> Semua
                </button>
                <button
                  type="button"
                  onclick={() => applyPreset('VIEW_ONLY')}
                  class="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Eye class="size-3.5" /> Hanya Lihat
                </button>
                <button
                  type="button"
                  onclick={() => applyPreset('CLEAR')}
                  class="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <RotateCcw class="size-3.5" /> Reset
                </button>
              </div>

              <button
                type="button"
                onclick={savePermissions}
                disabled={savingPerms || loadingPerms}
                class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-50"
              >
                {#if savingPerms}
                  <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
                {:else}
                  <Save class="size-4" /> Simpan Akses
                {/if}
              </button>
            {/if}
          </div>
        </div>

        {#if isSelectedSuperAdmin}
          <div class="mx-5 mt-4 flex items-center gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 px-4 py-3 text-xs font-medium text-violet-800 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200">
            <Sparkles class="size-4 shrink-0 text-violet-600 dark:text-violet-300" />
            <span>
              Akun dengan role <strong>SUPER_ADMIN</strong> otomatis memiliki akses penuh ke seluruh menu &amp; fitur tanpa dibatasi matriks.
            </span>
          </div>
        {/if}

        <div class="overflow-x-auto p-1">
          {#if loadingPerms}
            <div class="py-14 text-center text-slate-400">
              <LoaderCircle class="mx-auto mb-2 size-6 animate-spin text-brand-500" />
              <p class="text-xs">Memuat izin menu...</p>
            </div>
          {:else}
            <table class="w-full text-sm">
              <thead class="bg-slate-50/80 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:bg-slate-800/40 dark:text-slate-400">
                <tr>
                  <th class="px-5 py-3 text-left">Modul / Menu</th>
                  {#each permColumns as col}
                    <th class="px-4 py-3 text-center">{col.label}</th>
                  {/each}
                  <th class="px-4 py-3 text-center">Baris</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
                {#each groupedMenus as g (g.group)}
                  <tr class="bg-slate-50/50 dark:bg-slate-950/40">
                    <td colspan="7" class="px-5 py-2 text-[11px] font-bold tracking-widest text-slate-400 uppercase">
                      {g.group}
                    </td>
                  </tr>
                  {#each g.items as m (m.code)}
                    {@const row = permMap[m.code] ?? {
                      canView: false,
                      canCreate: false,
                      canEdit: false,
                      canDelete: false,
                      canApprove: false
                    }}
                    {@const rowFull =
                      row.canView && row.canCreate && row.canEdit && row.canDelete && row.canApprove}
                    <tr class="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td class="px-5 py-3">
                        <div class="flex items-center gap-3">
                          <div class="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            <m.icon class="size-4" />
                          </div>
                          <div>
                            <p class="font-medium text-slate-800 dark:text-slate-100">{m.name}</p>
                            <p class="text-[11px] text-slate-400">{m.route}</p>
                          </div>
                        </div>
                      </td>

                      {#each permColumns as col}
                        <td class="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelectedSuperAdmin ? true : row[col.key]}
                            disabled={isSelectedSuperAdmin}
                            onchange={() => togglePerm(m.code, col.key)}
                            aria-label="{m.name} {col.label}"
                            class="size-4 cursor-pointer rounded border-slate-300 accent-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
                          />
                        </td>
                      {/each}

                      <td class="px-4 py-3 text-center">
                        <button
                          type="button"
                          disabled={isSelectedSuperAdmin}
                          onclick={() => toggleMenuRowAll(m.code)}
                          class="rounded-lg px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-40
                            {rowFull
                              ? 'bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/20 dark:text-brand-300'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'}"
                        >
                          {rowFull ? 'Penuh' : 'Semua'}
                        </button>
                      </td>
                    </tr>
                  {/each}
                {/each}
              </tbody>
            </table>
          {/if}
        </div>
      </div>
    </div>
  {/if}
</div>

<!-- ========================================== -->
<!-- MODAL: TAMBAH / EDIT USER (WIDESCREEN PRO) -->
<!-- ========================================== -->
{#if userModalOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingUser) userModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] lg:grid-cols-[320px_1fr] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Left Showcase Panel: Live 3D Identity Card (Matches Sidebar Aesthetic) -->
      <div class="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 p-7 text-white lg:flex">
        <!-- Subtle Grid Texture -->
        <div
          class="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(to_right,#334155_1px,transparent_1px),linear-gradient(to_bottom,#334155_1px,transparent_1px)] [background-size:28px_28px]"
        ></div>
        <div class="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-brand-500/25 blur-3xl"></div>
        <div class="pointer-events-none absolute -right-16 -bottom-16 size-56 rounded-full bg-violet-500/20 blur-3xl"></div>

        <div class="relative">
          <span class="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-300">
            <Sparkles class="size-3 text-brand-400" />
            Live Preview Akun
          </span>

          <!-- Floating 3D Glass Profile Card -->
          <div class="mt-6 rounded-2xl border border-white/10 bg-white/[0.05] p-5 shadow-[0_12px_30px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md">
            <div
              class="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br {selectedFormRoleStyle.avatar} text-lg font-extrabold text-white shadow-[0_8px_20px_-4px_rgba(59,130,246,0.5),inset_0_1px_1px_rgba(255,255,255,0.4)] ring-1 ring-white/25 transition-all duration-300"
            >
              {formName.trim() ? getInitials(formName) : 'U'}
            </div>

            <p class="mt-4 truncate text-base font-bold text-white">
              {formName.trim() || 'Nama Pengguna'}
            </p>
            <p class="truncate text-xs text-slate-400">
              @{formUsername.trim() || 'username'}
            </p>

            <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3.5">
              {#if selectedFormRole}
                <span class="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white">
                  <Shield class="size-3 text-brand-300" />
                  {selectedFormRole.name}
                </span>
              {/if}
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

        <!-- Selected Role Info Box -->
        <div class="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
            Info Role: {selectedFormRole?.code ?? '-'}
          </p>
          <p class="mt-1.5 text-xs leading-relaxed text-slate-300">
            {selectedFormRole?.description || 'Hak akses menu spesifik dapat disesuaikan melalui tab Data Role & Hak Akses.'}
          </p>
        </div>
      </div>

      <!-- Right Main Form Panel -->
      <div class="flex max-h-[88vh] flex-col overflow-hidden">
        <!-- Header -->
        <div class="flex items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-8 dark:border-slate-800">
          <div>
            <h3 class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              {editingUserId === null ? 'Tambah Akun User Baru' : 'Edit Akun User'}
            </h3>
            <p class="mt-0.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              {editingUserId === null
                ? 'Isi kredensial login dan pilih role akses pengguna.'
                : 'Perbarui profil, role organisasi, atau reset password.'}
            </p>
          </div>
          <button
            type="button"
            onclick={() => (userModalOpen = false)}
            class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Tutup"
          >
            <X class="size-5" />
          </button>
        </div>

        <!-- Form Body -->
        <form onsubmit={handleSaveUser} class="flex flex-1 flex-col overflow-y-auto" novalidate>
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

            <!-- Row 1: Nama Lengkap & Username -->
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="f-name" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Nama Lengkap
                </label>
                <div class="relative">
                  <User class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="f-name"
                    type="text"
                    bind:value={formName}
                    placeholder="Contoh: Budi Santoso"
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label for="f-username" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Username Login
                </label>
                <div class="relative">
                  <AtSign class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="f-username"
                    type="text"
                    bind:value={formUsername}
                    placeholder="Contoh: budi.ops"
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <!-- Row 2: Password & Driver Link -->
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label for="f-password" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  {editingUserId === null ? 'Password' : 'Reset Password (Opsional)'}
                </label>
                <div class="relative">
                  <Lock class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="f-password"
                    type={showFormPassword ? 'text' : 'password'}
                    bind:value={formPassword}
                    placeholder={editingUserId === null ? 'Minimal 3 karakter' : 'Kosongkan jika tetap'}
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  />
                  <button
                    type="button"
                    onclick={() => (showFormPassword = !showFormPassword)}
                    class="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label="Tampilkan password"
                  >
                    {#if showFormPassword}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
                  </button>
                </div>
              </div>

              <div>
                <label for="f-driver" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                  Crew / Driver <span class="font-normal text-slate-400 normal-case">(Opsional)</span>
                </label>
                <div class="relative">
                  <Truck class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                  <select
                    id="f-driver"
                    bind:value={formDriverId}
                    class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                  >
                    <option value="">— Tidak dihubungkan —</option>
                    {#each drivers as d}
                      <option value={String(d.id)}>{d.nik} — {d.name}</option>
                    {/each}
                  </select>
                </div>
              </div>
            </div>

            <!-- Row 3: Clean Uniform Role Pills -->
            <div>
              <span class="mb-2 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                Role Pengguna
              </span>
              <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {#each roles as r (r.id)}
                  {@const selected = Number(formRoleId) === r.id}
                  <button
                    type="button"
                    onclick={() => (formRoleId = r.id)}
                    class="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all
                      {selected
                        ? 'border-brand-600 bg-brand-600 font-semibold text-white shadow-sm shadow-brand-600/25'
                        : 'border-slate-200 bg-slate-50/70 font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100/80 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800'}"
                  >
                    <span class="truncate">{r.name}</span>
                    {#if selected}
                      <Check class="size-4 shrink-0" />
                    {/if}
                  </button>
                {/each}
              </div>
            </div>

            <!-- Row 4: Clean Neutral Status Switch Row -->
            <div class="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div>
                <p class="text-sm font-semibold text-slate-800 dark:text-slate-100">Aktifkan Akun Pengguna</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Matikan opsi ini jika ingin menangguhkan akses login user sementara.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={formIsActive}
                aria-label="Status akun aktif"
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
              onclick={() => (userModalOpen = false)}
              class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingUser}
              class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
            >
              {#if savingUser}
                <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
              {:else}
                <Save class="size-4" /> {editingUserId === null ? 'Simpan User Baru' : 'Simpan Perubahan'}
              {/if}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
{/if}

<!-- ========================================== -->
<!-- MODAL: TAMBAH / EDIT ROLE (CRISP MODERN)   -->
<!-- ========================================== -->
{#if roleModalOpen}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    transition:fade={{ duration: 160 }}
    onclick={(e) => {
      if (e.target === e.currentTarget && !savingRole) roleModalOpen = false;
    }}
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm sm:p-6"
  >
    <div
      transition:scale={{ duration: 200, start: 0.96 }}
      class="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_28px_80px_-12px_rgba(0,0,0,0.85)]"
    >
      <!-- Header -->
      <div class="flex items-center justify-between border-b border-slate-100 px-7 py-5 sm:px-8 dark:border-slate-800">
        <div class="flex items-center gap-3.5">
          <div class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <Shield class="size-5" />
          </div>
          <div>
            <h3 class="text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              {editingRoleId === null ? 'Tambah Role Baru' : 'Edit Data Role'}
            </h3>
            <p class="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              Atur kode identitas jabatan dan ruang lingkup tanggung jawabnya.
            </p>
          </div>
        </div>

        <button
          type="button"
          onclick={() => (roleModalOpen = false)}
          class="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          aria-label="Tutup"
        >
          <X class="size-5" />
        </button>
      </div>

      <form onsubmit={handleSaveRole} novalidate>
        <div class="space-y-5 px-7 py-6 sm:px-8">
          {#if roleFormError}
            <div class="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              <TriangleAlert class="size-4 shrink-0" />
              <span>{roleFormError}</span>
            </div>
          {/if}

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="r-code" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                Kode Role
              </label>
              <div class="relative">
                <Hash class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="r-code"
                  type="text"
                  bind:value={roleCode}
                  disabled={editingRoleId !== null}
                  placeholder="ADMIN_GUDANG"
                  class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 font-mono text-sm uppercase text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label for="r-name" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
                Nama Role
              </label>
              <div class="relative">
                <Shield class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="r-name"
                  type="text"
                  bind:value={roleName}
                  placeholder="Contoh: Admin Gudang"
                  class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div>
            <label for="r-desc" class="mb-1.5 block text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-300">
              Deskripsi Role
            </label>
            <div class="relative">
              <FileText class="pointer-events-none absolute top-3 left-3.5 size-4 text-slate-400" />
              <textarea
                id="r-desc"
                rows="3"
                bind:value={roleDesc}
                placeholder="Jelaskan tanggung jawab dan modul yang diakses oleh role ini..."
                class="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-brand-500 focus:ring-3 focus:ring-brand-500/15 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
              ></textarea>
            </div>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-7 py-4 sm:px-8 dark:border-slate-800 dark:bg-slate-950/40">
          <button
            type="button"
            onclick={() => (roleModalOpen = false)}
            class="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={savingRole}
            class="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition hover:bg-brand-700 disabled:opacity-60"
          >
            {#if savingRole}
              <LoaderCircle class="size-4 animate-spin" /> Menyimpan...
            {:else}
              <Save class="size-4" /> {editingRoleId === null ? 'Simpan Role' : 'Simpan Perubahan'}
            {/if}
          </button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- ========================================== -->
<!-- MODAL: KONFIRMASI HAPUS (CLEAN DIALOG)     -->
<!-- ========================================== -->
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
