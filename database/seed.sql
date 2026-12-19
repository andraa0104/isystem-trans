USE db_sjt;

-- 1. Roles
INSERT INTO roles (code, name, description) VALUES
('SUPER_ADMIN', 'Super Admin', 'Full unrestricted system access, user/menu management, Gemini AI & OTA settings.'),
('ADMIN_OPS', 'Admin Operasional', 'Operational SPJ, fuel, and live GPS monitoring.'),
('ACCOUNTING', 'Accounting', 'Expense verification, allowance calculation, Form Dinas settlement.'),
('DRIVER', 'Driver / Asisten', 'Mobile app trip execution, Gemini OCR odometer capture, fuel/expense receipt uploads, GPS tracking.'),
('MANAGER', 'Manager', 'Read-only analytics, reports, and final approval.')
ON DUPLICATE KEY UPDATE name = VALUES(name), description = VALUES(description);

-- 2. Menus (13 Routes)
INSERT INTO menus (code, name, route, icon, sort_order, is_mobile_visible) VALUES
('dashboard', 'Dashboard', '/dashboard', 'LayoutDashboard', 1, TRUE),
('spj_list', 'Daftar SPJ', '/spj', 'FileText', 2, TRUE),
('fuel_logs', 'Log BBM', '/fuel', 'Fuel', 3, TRUE),
('allowance_calc', 'Uang Dinas', '/allowances', 'Wallet', 4, FALSE),
('trip_expenses', 'Biaya Perjalanan', '/expenses', 'Receipt', 5, TRUE),
('service_history', 'Riwayat Service', '/services', 'Wrench', 6, FALSE),
('form_dinas', 'Form Dinas & Settlement', '/settlements', 'Calculator', 7, FALSE),
('master_vehicles', 'Master Kendaraan', '/master/vehicles', 'Truck', 8, FALSE),
('master_drivers', 'Master Driver & Crew', '/master/drivers', 'Users', 9, FALSE),
('user_management', 'Manajemen User', '/settings/users', 'ShieldCheck', 10, FALSE),
('ai_settings', 'Pengaturan AI Vision', '/settings/ai', 'Sparkles', 11, FALSE),
('ota_releases', 'Mobile OTA Updates', '/settings/ota', 'Smartphone', 12, FALSE),
('service_requests', 'Request Jasa', '/service-requests', 'FileSpreadsheet', 13, FALSE)
ON DUPLICATE KEY UPDATE name = VALUES(name), route = VALUES(route), icon = VALUES(icon), sort_order = VALUES(sort_order), is_mobile_visible = VALUES(is_mobile_visible);

-- 3. Default Super Admin (username: admin, password: 123)
INSERT INTO users (role_id, name, username, email, password_hash, is_active)
SELECT id, 'Super Admin SJT', 'admin', 'admin@sjt-trans.co.id', '$2b$10$tCqVrsZldKIuZoNC5MsRlu2HgZ2p7rYdSSHFFXc3A5Syric9V0Tgy', TRUE
FROM roles WHERE code = 'SUPER_ADMIN'
ON DUPLICATE KEY UPDATE
  password_hash = VALUES(password_hash),
  is_active = TRUE;

-- 4. Default AI Config
INSERT INTO ai_configs (provider, active_model, is_ocr_enabled, min_confidence_threshold, updated_by)
SELECT 'GOOGLE_GEMINI', 'gemini-2.5-flash', TRUE, 0.75, u.id
FROM users u
WHERE u.username = 'admin'
  AND NOT EXISTS (SELECT 1 FROM ai_configs WHERE provider = 'GOOGLE_GEMINI');

-- 5. Initial SJT Vehicles
INSERT INTO vehicles (vehicle_code, plate_number, vehicle_type) VALUES
('SJTV0001', 'DA 8700 JE', 'TRUCK'),
('SJTV0002', 'DA 8701 JE', 'TRUCK'),
('SJTV0003', 'KT 8234 BK', 'PICK UP GRANDMAX')
ON DUPLICATE KEY UPDATE plate_number = VALUES(plate_number), vehicle_type = VALUES(vehicle_type);

-- 6. Sample SJT Drivers
INSERT INTO drivers (nik, name, position, base_salary) VALUES
('SJTK0001', 'Driver SJT 1', 'DRIVER', 0.00),
('SJTK0002', 'Asisten Driver SJT 1', 'ASISTEN_DRIVER', 0.00)
ON DUPLICATE KEY UPDATE name = VALUES(name), position = VALUES(position);
