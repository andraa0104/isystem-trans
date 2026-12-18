-- ==========================================================
-- isystem trans (PT. Semesta Jaya Transport - SJT)
-- MySQL 8.0+ / MariaDB 10.11+ Database Schema (InnoDB)
-- ==========================================================

CREATE DATABASE IF NOT EXISTS db_sjt
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE db_sjt;

-- ==========================================================
-- 1. ROLES, MENUS, USERS, DYNAMIC PERMISSIONS, AI & OTA CONFIGS
-- ==========================================================

CREATE TABLE IF NOT EXISTS roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE, -- 'SUPER_ADMIN', 'ADMIN_OPS', 'ACCOUNTING', 'DRIVER', 'MANAGER'
    name VARCHAR(100) NOT NULL,
    description VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS menus (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    route VARCHAR(150) NOT NULL,
    icon VARCHAR(50) NULL,
    parent_id INT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_mobile_visible BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (parent_id) REFERENCES menus(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_code VARCHAR(30) NOT NULL UNIQUE, -- e.g. SJTV0001
    plate_number VARCHAR(25) NOT NULL UNIQUE, -- e.g. DA 8700 JE
    vehicle_type VARCHAR(50) NOT NULL,        -- TRUCK, PICK UP GRANDMAX
    acquisition_year YEAR NULL,
    current_km INT NOT NULL DEFAULT 0,
    current_fuel_stock DECIMAL(10, 4) NOT NULL DEFAULT 0.0000,
    current_fuel_avg_price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    last_lat DECIMAL(10, 7) NULL,
    last_lng DECIMAL(10, 7) NULL,
    last_speed DECIMAL(6, 2) NULL,
    last_tracked_at TIMESTAMP NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS drivers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nik VARCHAR(30) NOT NULL UNIQUE,          -- e.g. SJTK0001
    name VARCHAR(120) NOT NULL,
    position ENUM('DRIVER', 'ASISTEN_DRIVER') NOT NULL,
    base_salary DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    phone VARCHAR(30) NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role_id INT NOT NULL,
    driver_id INT NULL,
    name VARCHAR(120) NOT NULL,
    username VARCHAR(60) NOT NULL UNIQUE,
    email VARCHAR(120) NULL UNIQUE,
    phone VARCHAR(30) NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    last_login_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id),
    FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_menu_permissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    menu_id INT NOT NULL,
    can_view BOOLEAN NOT NULL DEFAULT FALSE,
    can_create BOOLEAN NOT NULL DEFAULT FALSE,
    can_edit BOOLEAN NOT NULL DEFAULT FALSE,
    can_delete BOOLEAN NOT NULL DEFAULT FALSE,
    can_approve BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE KEY uq_user_menu (user_id, menu_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (menu_id) REFERENCES menus(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Super Admin Gemini Vision Configuration
CREATE TABLE IF NOT EXISTS ai_configs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    provider VARCHAR(50) NOT NULL DEFAULT 'GOOGLE_GEMINI',
    api_key_encrypted TEXT NULL,
    active_model VARCHAR(100) NOT NULL DEFAULT 'gemini-2.5-flash',
    is_ocr_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    min_confidence_threshold DECIMAL(4, 2) NOT NULL DEFAULT 0.75,
    updated_by INT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Super Admin Mobile OTA Release Manager
CREATE TABLE IF NOT EXISTS mobile_ota_releases (
    id INT AUTO_INCREMENT PRIMARY KEY,
    version VARCHAR(50) NOT NULL UNIQUE,
    bundle_url VARCHAR(255) NOT NULL,
    checksum_sha256 VARCHAR(64) NULL,
    changelog TEXT NULL,
    is_mandatory BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    uploaded_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ==========================================================
-- 2. CORE SPJ ORDERS (WITH GEMINI VISION OCR AUDIT FIELDS)
-- ==========================================================

CREATE TABLE IF NOT EXISTS spj_orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    spj_number INT NOT NULL UNIQUE,
    spj_code VARCHAR(50) NOT NULL UNIQUE,     -- Format: SPJ/SJT - 382
    spj_date DATE NOT NULL,
    customer_name VARCHAR(150) NOT NULL,
    destination VARCHAR(255) NOT NULL,
    vehicle_id INT NOT NULL,
    driver_id INT NOT NULL,
    assistant_driver_id INT NULL,

    -- Departure Data & AI OCR Audit
    km_initial INT NOT NULL,
    km_depart INT NOT NULL,
    depart_ai_detected_km INT NULL,
    depart_ai_confidence DECIMAL(4, 2) NULL,
    depart_is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
    depart_odometer_photo_url VARCHAR(255) NULL,

    fuel_stock_initial DECIMAL(10, 4) NOT NULL DEFAULT 0.0000,
    fuel_price_initial DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    fuel_stock_depart DECIMAL(10, 4) NOT NULL DEFAULT 0.0000,
    fuel_avg_price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    fuel_total_rp_depart DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    depart_date DATE NOT NULL,
    depart_time TIME NOT NULL,
    est_distance_km INT NOT NULL DEFAULT 0,
    est_days INT NOT NULL DEFAULT 1,
    cash_advance_rp DECIMAL(15, 2) NOT NULL DEFAULT 0.00,

    -- Arrival, Actuals & AI OCR Audit
    arrival_date DATE NULL,
    arrival_time TIME NULL,
    actual_days INT NOT NULL DEFAULT 0,
    km_arrival INT NULL,
    arrival_ai_detected_km INT NULL,
    arrival_ai_confidence DECIMAL(4, 2) NULL,
    arrival_is_manual_override BOOLEAN NOT NULL DEFAULT FALSE,
    arrival_odometer_photo_url VARCHAR(255) NULL,

    actual_distance_km INT NOT NULL DEFAULT 0,
    fuel_stock_remaining DECIMAL(10, 4) NULL,
    fuel_used_liter DECIMAL(10, 4) NOT NULL DEFAULT 0.0000,
    km_per_liter DECIMAL(8, 4) NOT NULL DEFAULT 0.0000,

    -- Aggregated Cost & Settlement (Form Dinas)
    total_fuel_rp DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    total_allowance_rp DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    total_other_expense_rp DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    total_service_rp DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    balance_difference_rp DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    settlement_date DATE NULL,

    status ENUM('DRAFT', 'ON_TRIP', 'ARRIVED', 'VERIFIED_ACCOUNTING', 'CLOSED') NOT NULL DEFAULT 'DRAFT',
    notes TEXT NULL,
    created_by INT NOT NULL,
    verified_by INT NULL,
    approved_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (driver_id) REFERENCES drivers(id),
    FOREIGN KEY (assistant_driver_id) REFERENCES drivers(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    FOREIGN KEY (verified_by) REFERENCES users(id),
    FOREIGN KEY (approved_by) REFERENCES users(id),
    INDEX idx_spj_date (spj_date),
    INDEX idx_spj_status (status),
    INDEX idx_spj_vehicle (vehicle_id)
) ENGINE=InnoDB;

-- ==========================================================
-- 3. FUEL LOGS (ISI BBM)
-- ==========================================================

CREATE TABLE IF NOT EXISTS fuel_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    spj_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    driver_id INT NOT NULL,
    refill_date DATE NOT NULL,
    fuel_type VARCHAR(50) NOT NULL,           -- DEXLITE, SOLAR, PERTAMINA DEX, PERTALITE
    liters DECIMAL(10, 4) NOT NULL,
    price_per_liter DECIMAL(12, 2) NOT NULL,
    total_rp DECIMAL(15, 2) NOT NULL,
    category ENUM('HOME', 'GO') NOT NULL,
    receipt_photo_url VARCHAR(255) NULL,
    lat DECIMAL(10, 7) NULL,
    lng DECIMAL(10, 7) NULL,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (spj_id) REFERENCES spj_orders(id) ON DELETE CASCADE,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (driver_id) REFERENCES drivers(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

-- ==========================================================
-- 4. ALLOWANCE LOGS (UANG DINAS)
-- ==========================================================

CREATE TABLE IF NOT EXISTS allowance_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    spj_id INT NOT NULL,
    driver_id INT NOT NULL,
    role_type ENUM('DRIVER', 'ASISTEN_DRIVER') NOT NULL,
    days_data INT NOT NULL DEFAULT 1,
    days_actual INT NOT NULL DEFAULT 1,
    meal_allowance_per_day DECIMAL(12, 2) NOT NULL DEFAULT 75000.00,
    total_meal_rp DECIMAL(15, 2) NOT NULL,
    pocket_money_per_day DECIMAL(12, 2) NOT NULL DEFAULT 50000.00,
    total_pocket_money_rp DECIMAL(15, 2) NOT NULL,
    total_allowance_rp DECIMAL(15, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (spj_id) REFERENCES spj_orders(id) ON DELETE CASCADE,
    FOREIGN KEY (driver_id) REFERENCES drivers(id)
) ENGINE=InnoDB;

-- ==========================================================
-- 5. TRIP EXPENSES & FORM DINAS ITEMS
-- ==========================================================

CREATE TABLE IF NOT EXISTS trip_expenses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    spj_id INT NOT NULL,
    expense_date DATE NOT NULL,
    expense_group ENUM('TRANSPORTASI', 'HOTEL', 'MAKAN', 'LAIN_LAIN', 'UANG_SAKU') NOT NULL DEFAULT 'LAIN_LAIN',
    description VARCHAR(255) NOT NULL,
    receipt_number VARCHAR(100) NULL,
    amount_rp DECIMAL(15, 2) NOT NULL,
    receipt_photo_url VARCHAR(255) NULL,
    lat DECIMAL(10, 7) NULL,
    lng DECIMAL(10, 7) NULL,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (spj_id) REFERENCES spj_orders(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

-- ==========================================================
-- 6. VEHICLE SERVICES (RIWAYAT SERVICE)
-- ==========================================================

CREATE TABLE IF NOT EXISTS vehicle_services (
    id INT AUTO_INCREMENT PRIMARY KEY,
    spj_id INT NULL,
    vehicle_id INT NOT NULL,
    driver_id INT NULL,
    service_date DATE NOT NULL,
    odometer_km INT NULL,
    description TEXT NOT NULL,
    workshop_name VARCHAR(150) NULL,
    invoice_number VARCHAR(100) NULL,
    amount_rp DECIMAL(15, 2) NOT NULL,
    invoice_photo_url VARCHAR(255) NULL,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (spj_id) REFERENCES spj_orders(id) ON DELETE SET NULL,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (driver_id) REFERENCES drivers(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB;

-- ==========================================================
-- 7. PWA GPS TELEMETRY LOGS
-- ==========================================================

CREATE TABLE IF NOT EXISTS gps_tracks (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    spj_id INT NOT NULL,
    vehicle_id INT NOT NULL,
    driver_id INT NOT NULL,
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    speed_kmh DECIMAL(6, 2) NOT NULL DEFAULT 0.00,
    accuracy_meters DECIMAL(6, 2) NULL,
    event_type ENUM('INTERVAL', 'DEPART', 'FUEL_GO', 'EXPENSE', 'ARRIVE') NOT NULL DEFAULT 'INTERVAL',
    recorded_at DATETIME NOT NULL,
    synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_gps_spj_time (spj_id, recorded_at),
    INDEX idx_gps_vehicle_time (vehicle_id, recorded_at),
    FOREIGN KEY (spj_id) REFERENCES spj_orders(id) ON DELETE CASCADE,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (driver_id) REFERENCES drivers(id)
) ENGINE=InnoDB;
