import type { Component } from 'svelte';
import {
  LayoutDashboard,
  FileText,
  Fuel,
  Wallet,
  Receipt,
  Wrench,
  Calculator,
  Truck,
  Users,
  ShieldCheck,
  Sparkles,
  Smartphone,
  FileSpreadsheet
} from '@lucide/svelte';

export type RoleCode = 'SUPER_ADMIN' | 'ADMIN_OPS' | 'ACCOUNTING' | 'MANAGER' | 'MANAGER_OPS' | 'DRIVER';

export type MenuAction = 'view' | 'create' | 'edit' | 'delete' | 'approve';

export interface MenuItem {
  code: string;
  name: string;
  route: string;
  icon: Component<any>;
  group: string;
}

/** Sinkron dengan seeder menus (apps/api/prisma/seed.ts) */
export const MENUS: MenuItem[] = [
  { code: 'dashboard', name: 'Dashboard', route: '/dashboard', icon: LayoutDashboard, group: 'Utama' },
  { code: 'spj_list', name: 'Daftar SPJ', route: '/spj', icon: FileText, group: 'Operasional' },
  { code: 'service_requests', name: 'Request Jasa', route: '/service-requests', icon: FileSpreadsheet, group: 'Operasional' },
  { code: 'fuel_logs', name: 'Log BBM', route: '/fuel', icon: Fuel, group: 'Operasional' },
  { code: 'allowance_calc', name: 'Uang Dinas', route: '/allowances', icon: Wallet, group: 'Operasional' },
  { code: 'trip_expenses', name: 'Biaya Perjalanan', route: '/expenses', icon: Receipt, group: 'Operasional' },
  { code: 'service_history', name: 'Riwayat Service', route: '/services', icon: Wrench, group: 'Operasional' },
  { code: 'form_dinas', name: 'Form Dinas', route: '/settlements', icon: Calculator, group: 'Akuntansi' },
  { code: 'master_vehicles', name: 'Master Kendaraan', route: '/master/vehicles', icon: Truck, group: 'Master Data' },
  { code: 'master_drivers', name: 'Master Driver & Crew', route: '/master/drivers', icon: Users, group: 'Master Data' },
  { code: 'user_management', name: 'Manajemen User', route: '/settings/users', icon: ShieldCheck, group: 'Pengaturan' },
  { code: 'ai_settings', name: 'Gemini Vision AI', route: '/settings/ai', icon: Sparkles, group: 'Pengaturan' },
  { code: 'ota_releases', name: 'Mobile OTA Update', route: '/settings/ota', icon: Smartphone, group: 'Pengaturan' }
];

export const GROUP_ORDER = ['Utama', 'Operasional', 'Akuntansi', 'Master Data', 'Pengaturan'];

export const ROLE_LABEL: Record<RoleCode, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN_OPS: 'Admin Operasional',
  ACCOUNTING: 'Accounting',
  MANAGER: 'Manager',
  MANAGER_OPS: 'Manager Operasional',
  DRIVER: 'Driver'
};

/** Role yang boleh login di web-admin (PRD 2.1) */
export const WEB_ADMIN_ROLES: RoleCode[] = ['SUPER_ADMIN', 'ADMIN_OPS', 'ACCOUNTING', 'MANAGER', 'MANAGER_OPS'];
