import { MENUS, WEB_ADMIN_ROLES, type MenuAction, type RoleCode } from '#lib/config/menus';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
const USE_MOCK = (import.meta.env.VITE_USE_MOCK_AUTH ?? 'true') === 'true';
const STORAGE_KEY = 'isystem_auth';

export interface AuthUser {
  id: number;
  name: string;
  username: string;
  role: RoleCode;
}

export type PermissionMap = Record<string, Partial<Record<MenuAction, boolean>>>;

interface Session {
  accessToken: string;
  user: AuthUser;
  permissions: PermissionMap;
}

function fullAccess(codes: string[], actions: MenuAction[]): PermissionMap {
  return Object.fromEntries(codes.map((c) => [c, Object.fromEntries(actions.map((a) => [a, true]))]));
}

const ALL = MENUS.map((m) => m.code);
const ALL_ACTIONS: MenuAction[] = ['view', 'create', 'edit', 'delete', 'approve'];

/** Akun demo — hanya aktif jika VITE_USE_MOCK_AUTH=true */
const MOCK_USERS: Record<string, { password: string; user: AuthUser; permissions: PermissionMap }> = {
  admin: {
    password: '123',
    user: { id: 1, name: 'Super Admin SJT', username: 'admin', role: 'SUPER_ADMIN' },
    permissions: fullAccess(ALL, ALL_ACTIONS)
  },
  superadmin: {
    password: 'AdminSJT@2026',
    user: { id: 1, name: 'Super Admin SJT', username: 'superadmin', role: 'SUPER_ADMIN' },
    permissions: fullAccess(ALL, ALL_ACTIONS)
  },
  adminops: {
    password: 'demo1234',
    user: { id: 2, name: 'Admin Operasional', username: 'adminops', role: 'ADMIN_OPS' },
    permissions: fullAccess(
      ['dashboard', 'spj_list', 'fuel_logs', 'allowance_calc', 'trip_expenses', 'service_history', 'master_vehicles', 'master_drivers'],
      ['view', 'create', 'edit']
    )
  },
  accounting: {
    password: 'demo1234',
    user: { id: 3, name: 'Staff Accounting', username: 'accounting', role: 'ACCOUNTING' },
    permissions: fullAccess(
      ['dashboard', 'spj_list', 'fuel_logs', 'allowance_calc', 'trip_expenses', 'service_history', 'form_dinas'],
      ['view', 'create', 'edit', 'approve']
    )
  },
  manager: {
    password: 'demo1234',
    user: { id: 4, name: 'Manager SJT', username: 'manager', role: 'MANAGER' },
    permissions: fullAccess(
      ['dashboard', 'spj_list', 'fuel_logs', 'allowance_calc', 'trip_expenses', 'service_history', 'form_dinas'],
      ['view', 'approve']
    )
  },
  driver: {
    password: 'demo1234',
    user: { id: 5, name: 'Driver SJT 1', username: 'driver', role: 'DRIVER' },
    permissions: fullAccess(['spj_list'], ['view'])
  }
};

class AuthStore {
  user = $state<AuthUser | null>(null);
  token = $state<string | null>(null);
  permissions = $state<PermissionMap>({});
  ready = $state(false);

  isAuthenticated = $derived(this.user !== null && this.token !== null);

  restore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s: Session = JSON.parse(raw);
        if (!USE_MOCK && s.accessToken === 'mock-token') {
          localStorage.removeItem(STORAGE_KEY);
        } else {
          this.user = s.user;
          this.token = s.accessToken;
          this.permissions = s.permissions;
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    this.ready = true;
  }

  can(menuCode: string, action: MenuAction = 'view'): boolean {
    if (this.user?.role === 'SUPER_ADMIN') return true;
    return !!this.permissions[menuCode]?.[action];
  }

  async login(username: string, password: string): Promise<void> {
    let session: Session;

    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 600));
      const found = MOCK_USERS[username.trim().toLowerCase()];
      if (!found || found.password !== password) throw new Error('Username atau password salah.');
      session = { accessToken: 'mock-token', user: found.user, permissions: found.permissions };
    } else {
      let res: Response;
      try {
        res = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
      } catch {
        throw new Error('Tidak dapat terhubung ke server. Periksa koneksi / alamat API.');
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? 'Username atau password salah.');
      }
      const data = await res.json();
      const perms: PermissionMap = {};
      for (const m of data.allowedMenus ?? []) {
        perms[m.code] = {
          view: m.canView,
          create: m.canCreate,
          edit: m.canEdit,
          delete: m.canDelete,
          approve: m.canApprove
        };
      }
      session = {
        accessToken: data.accessToken,
        user: {
          id: data.user.id,
          name: data.user.name,
          username: data.user.username,
          role: data.user.role?.code ?? data.user.role
        },
        permissions: perms
      };
    }

    if (['DRIVER', 'ASISTEN_DRIVER'].includes(String(session.user.role))) {
      throw new Error('Akun Driver / Asisten Driver tidak dapat login di web admin. Gunakan aplikasi Android isystem trans Driver.');
    }

    this.user = session.user;
    this.token = session.accessToken;
    this.permissions = session.permissions;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  async updateProfile(data: { name: string; username: string; password?: string }): Promise<void> {
    if (!this.user || !this.token) throw new Error('Sesi tidak valid.');

    const cleanName = data.name.trim();
    const cleanUsername = data.username.trim();
    const cleanPassword = data.password?.trim() || undefined;

    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 350));
      const updatedUser: AuthUser = {
        ...this.user,
        name: cleanName,
        username: cleanUsername
      };
      this.user = updatedUser;
      const session: Session = {
        accessToken: this.token,
        user: updatedUser,
        permissions: this.permissions
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      return;
    }

    let res: Response;
    try {
      res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`
        },
        body: JSON.stringify({
          name: cleanName,
          username: cleanUsername,
          ...(cleanPassword ? { password: cleanPassword } : {})
        })
      });
    } catch {
      throw new Error('Tidak dapat terhubung ke server.');
    }

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.message ?? 'Gagal memperbarui profil.');
    }

    const resData = await res.json();
    const updatedUser: AuthUser = {
      id: resData.user.id,
      name: resData.user.name,
      username: resData.user.username,
      role: resData.user.role?.code ?? resData.user.role ?? this.user.role
    };
    this.user = updatedUser;
    const session: Session = {
      accessToken: this.token,
      user: updatedUser,
      permissions: this.permissions
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  logout() {
    this.user = null;
    this.token = null;
    this.permissions = {};
    localStorage.removeItem(STORAGE_KEY);
  }
}

export const auth = new AuthStore();
