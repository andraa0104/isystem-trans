import 'dotenv/config';
import { PrismaClient, DriverPosition } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting isystem trans database seeder...');

  // 1. Roles
  const rolesData = [
    {
      code: 'SUPER_ADMIN',
      name: 'Super Admin',
      description: 'Full unrestricted system access, user/menu management, Gemini AI & OTA settings.',
    },
    {
      code: 'ADMIN_OPS',
      name: 'Admin Operasional',
      description: 'Operational SPJ, fuel, and live GPS monitoring.',
    },
    {
      code: 'ACCOUNTING',
      name: 'Accounting',
      description: 'Expense verification, allowance calculation, Form Dinas settlement.',
    },
    {
      code: 'DRIVER',
      name: 'Driver / Asisten',
      description: 'Mobile app trip execution, Gemini OCR odometer capture, fuel/expense receipt uploads, GPS tracking.',
    },
    {
      code: 'MANAGER',
      name: 'Manager',
      description: 'Read-only analytics, reports, and final approval.',
    },
    {
      code: 'MANAGER_OPS',
      name: 'Manager Operasional',
      description: 'Operational oversight, SPJ approval, service requests, and fleet monitoring.',
    },
  ];

  for (const role of rolesData) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, description: role.description },
      create: role,
    });
  }
  console.log('✅ Roles seeded (5 roles)');

  // 2. Menus (12 Core Routes + Request Jasa)
  const menusData = [
    { code: 'dashboard', name: 'Dashboard', route: '/dashboard', icon: 'LayoutDashboard', sortOrder: 1, isMobileVisible: true },
    { code: 'spj_list', name: 'Daftar SPJ', route: '/spj', icon: 'FileText', sortOrder: 2, isMobileVisible: true },
    { code: 'fuel_logs', name: 'Log BBM', route: '/fuel', icon: 'Fuel', sortOrder: 3, isMobileVisible: true },
    { code: 'allowance_calc', name: 'Uang Dinas', route: '/allowances', icon: 'Wallet', sortOrder: 4, isMobileVisible: false },
    { code: 'trip_expenses', name: 'Biaya Perjalanan', route: '/expenses', icon: 'Receipt', sortOrder: 5, isMobileVisible: true },
    { code: 'service_history', name: 'Riwayat Service', route: '/services', icon: 'Wrench', sortOrder: 6, isMobileVisible: false },
    { code: 'form_dinas', name: 'Form Dinas & Settlement', route: '/settlements', icon: 'Calculator', sortOrder: 7, isMobileVisible: false },
    { code: 'master_vehicles', name: 'Master Kendaraan', route: '/master/vehicles', icon: 'Truck', sortOrder: 8, isMobileVisible: false },
    { code: 'master_drivers', name: 'Master Driver & Crew', route: '/master/drivers', icon: 'Users', sortOrder: 9, isMobileVisible: false },
    { code: 'user_management', name: 'Manajemen User', route: '/settings/users', icon: 'ShieldCheck', sortOrder: 10, isMobileVisible: false },
    { code: 'ai_settings', name: 'Pengaturan AI Vision', route: '/settings/ai', icon: 'Sparkles', sortOrder: 11, isMobileVisible: false },
    { code: 'ota_releases', name: 'Mobile OTA Updates', route: '/settings/ota', icon: 'Smartphone', sortOrder: 12, isMobileVisible: false },
    { code: 'service_requests', name: 'Request Jasa', route: '/service-requests', icon: 'FileSpreadsheet', sortOrder: 13, isMobileVisible: false },
  ];

  for (const menu of menusData) {
    await prisma.menu.upsert({
      where: { code: menu.code },
      update: {
        name: menu.name,
        route: menu.route,
        icon: menu.icon,
        sortOrder: menu.sortOrder,
        isMobileVisible: menu.isMobileVisible,
      },
      create: menu,
    });
  }
  console.log('✅ Menus seeded (13 routes)');

  // 3. Default Super Admin Account
  const superAdminRole = await prisma.role.findUniqueOrThrow({
    where: { code: 'SUPER_ADMIN' },
  });

  const passwordHash = await bcrypt.hash('123', 10);

  const superAdmin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: { passwordHash, isActive: true },
    create: {
      roleId: superAdminRole.id,
      name: 'Super Admin SJT',
      username: 'admin',
      email: 'admin@sjt-trans.co.id',
      passwordHash,
      isActive: true,
    },
  });
  console.log('✅ Super Admin seeded (username: admin, password: 123)');

  // 4. Default AI Config
  const existingAiConfig = await prisma.aiConfig.findFirst({
    where: { provider: 'GOOGLE_GEMINI' },
  });

  if (!existingAiConfig) {
    await prisma.aiConfig.create({
      data: {
        provider: 'GOOGLE_GEMINI',
        activeModel: 'gemini-2.5-flash',
        isOcrEnabled: true,
        minConfidenceThreshold: 0.75,
        updatedBy: superAdmin.id,
      },
    });
  }
  console.log('✅ AI Config seeded (gemini-2.5-flash)');

  // 5. Initial SJT Vehicles
  const vehiclesData = [
    { vehicleCode: 'SJTV0001', plateNumber: 'DA 8700 JE', vehicleType: 'TRUCK' },
    { vehicleCode: 'SJTV0002', plateNumber: 'DA 8701 JE', vehicleType: 'TRUCK' },
    { vehicleCode: 'SJTV0003', plateNumber: 'KT 8234 BK', vehicleType: 'PICK UP GRANDMAX' },
  ];

  for (const vehicle of vehiclesData) {
    await prisma.vehicle.upsert({
      where: { vehicleCode: vehicle.vehicleCode },
      update: { plateNumber: vehicle.plateNumber, vehicleType: vehicle.vehicleType },
      create: vehicle,
    });
  }
  console.log('✅ Initial SJT Vehicles seeded (3 vehicles)');

  // 6. Sample SJT Drivers
  const driversData = [
    { nik: 'SJTK0001', name: 'Driver SJT 1', position: DriverPosition.DRIVER, baseSalary: 0 },
    { nik: 'SJTK0002', name: 'Asisten Driver SJT 1', position: DriverPosition.ASISTEN_DRIVER, baseSalary: 0 },
  ];

  for (const driver of driversData) {
    await prisma.driver.upsert({
      where: { nik: driver.nik },
      update: { name: driver.name, position: driver.position },
      create: driver,
    });
  }
  console.log('✅ Sample SJT Drivers seeded (2 crew)');

  console.log('🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
