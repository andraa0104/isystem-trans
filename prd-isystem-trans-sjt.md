# PRODUCT REQUIREMENTS DOCUMENT (PRD) & TECHNICAL BLUEPRINT

## Project Name: **isystem trans** (Fleet, SPJ, Trip Accounting & Mobile GPS Tracking)

**Client:** PT. Semesta Jaya Transport (SJT) — Samarinda, Kalimantan Timur

---

## 1. AI Execution Instructions (System Context)

> **CRITICAL RULES FOR AI CODE GENERATION:**
>
> 1. **Split Monorepo Architecture (2 Frontends, 1 Backend):**
>    * **`apps/web-admin` (Web Desktop):** Exclusively for `SUPER_ADMIN`, `ADMIN_OPS`, `ACCOUNTING`, and `MANAGER`. Built with **Svelte 5 (`^5.60.2` Runes)** + **SvelteKit 3 (`^3.5.2`)** + **Tailwind CSS v4** + **Svelte Animations (Magic UI & Aceternity UI Port)**.
>    * **`apps/mobile-driver` (Android Mobile App via Capacitor 9 + OTA):** Exclusively for `DRIVER` and `ASISTEN_DRIVER`. Built with **Svelte 5 (`^5.60.2` Runes)** + **SvelteKit 3 (`^3.5.2`, `adapter-static`)** + **Tailwind CSS v4** + **Noph UI**. Packaged into an Android `.apk` using **Capacitor 9 (`^9.2.0`)** so desktop admin updates **never** force updates on driver phones.
>    * **`apps/api` (Backend):** Single **NestJS 12 (`^12.6.3`)** API targeting **Node.js v22.12+ LTS** with **MySQL 8.0+** (`InnoDB`).
> 2. **Svelte 5 Strict Syntax:** Use **Runes ONLY** (`$state`, `$derived`, `$effect`, `$props`, `$bindable`). **DO NOT** use legacy Svelte 4 syntax (`export let`, `$:`, `createEventDispatcher`).
> 3. **Capacitor 9 Plain HTTP & Self-Hosted OTA:** Bundle `apps/mobile-driver/build` locally inside the `.apk` (`webDir: 'build'`, `androidScheme: 'http'`, `CapacitorHttp.enabled: true`) so drivers connect directly to a **plain HTTP VPS IP (`http://<VPS_IP>:3000/api/v1`)** with native **Android Background GPS Tracking** AND receive interactive **Over-The-Air (OTA) UI Update notifications** via **`@capgo/capacitor-updater`** (`autoUpdate: false`) without reinstalling the `.apk`.
> 4. **AI Vision & Media Pipeline:** Use official **`@google/genai`** SDK for Gemini Vision Odometer OCR (configurable model by Super Admin) and dual-layer image compression (**`browser-image-compression`** on client + **`sharp`** WebP `1600px` on server).
> 5. **Data Integrity:** All financial/odometer/fuel stock state transitions during SPJ creation and closing MUST run inside atomic database transactions (`$transaction`) with row-level locking (`FOR UPDATE`).

---

## 2. System Overview & Business Workflow

**isystem trans** digitizes end-to-end fleet and trip operations for **Semesta Jaya Transport (SJT)** based on operational spreadsheets (`SPJ TRANSPORT` and `FORM DINAS`):

1. **Master Data Management (`web-admin`):** Vehicles (`DA 8700 JE`, `DA 8701 JE`, etc.) with chained odometer & remaining fuel stock, plus crew (`DRIVER` and `ASISTEN_DRIVER`).
2. **SPJ Issuance & Departure (`web-admin`):**
   * Auto-generates SPJ number (`SPJ/SJT - [Number]`).
   * Auto-populates `km_initial`, `fuel_stock_initial`, and `fuel_price_initial` from the vehicle's latest `CLOSED` / `ARRIVED` SPJ.
   * Calculates **Weighted Average Fuel Cost** combining initial tank stock and `HOME` fuel refills.
   * Records cash advance (`cash_advance_rp` / Uang Muka Jalan).
3. **Real-Time Trip Execution, Gemini Vision OCR & Mobile App (`mobile-driver`):**
   * Drivers & Assistant Drivers use the lightweight **Noph UI + Capacitor 9 Android `.apk`**, connecting directly to `http://<VPS_IP>:3000/api/v1` (editable from Login screen's Server IP modal).
   * **Self-Hosted OTA Live Update:** Whenever `mobile-driver` UI updates are uploaded by Super Admin via `web-admin`, driver phones show an interactive **"Pembaruan Aplikasi Tersedia — Klik untuk Update"** modal that downloads the `.zip` bundle from the VPS and reloads immediately without reinstalling `.apk`.
   * **Gemini Vision Odometer OCR:** Compresses odometer photos (`1600px` WebP) and sends them to the active **Gemini Vision** model to auto-fill `km_depart` or `km_arrival` (allowing manual correction with audit logging).
   * Tracks GPS coordinates continuously in the background via Android Foreground Service (with **Dexie.js** IndexedDB offline queueing for Kalimantan blank-spot routes) and syncs in batches.
   * Logs on-road fuel refills (`GO`), e-Toll, ferry crossings, tire repairs, truck wash, and loading/unloading labor with compressed receipt photos.
4. **Arrival at Destination, Return to Head Office, Allowance & Service History (`web-admin`):**
   * Records arrival at customer destination (`ARRIVED`: `arrival_date`, `arrival_time`, `km_arrival`, `outbound_distance_km`).
   * Records departure back to Head Office (`RETURNING_TO_HO`: `return_depart_date`, `return_depart_time`, `km_return_depart`) while continuing GPS tracking and on-road `GO` fuel / expense logging.
   * Records arrival back at Head Office (`RETURNED_TO_HO`: `return_arrival_date`, `return_arrival_time`, `km_return_arrival`, `return_distance_km`, total round-trip `actual_distance_km = km_return_arrival - km_depart`, final tank sounding `fuel_stock_remaining`, fuel consumption, and efficiency `km_per_liter`).
   * Calculates daily meal allowance (`Uang Makan`) and pocket money (`Uang Saku`) per crew member based on actual round-trip days (`depart_date` to `return_arrival_date`).
5. **Accounting Settlement (`FORM DINAS` on `web-admin`):**
   * Categorizes all round-trip expenses into 5 standard accounting columns: **Transportasi**, **Hotel**, **Makan**, **Lain-lain**, and **Uang Saku**.
   * Calculates `balance_difference_rp` = `cash_advance_rp` - `total_expenses` (Sisa Lebih/Kurang Uang Muka).
   * Accounting verifies (`VERIFIED_ACCOUNTING`) and approves the settlement, locking the SPJ (`CLOSED`) and updating the vehicle's master `current_km = km_return_arrival`, `current_fuel_stock`, and `current_fuel_avg_price` for the next trip.

---

## 3. UI Separation Summary

| App | Users | UI Framework | Delivery |
| :--- | :--- | :--- | :--- |
| **`apps/web-admin`** | `SUPER_ADMIN`, `ADMIN_OPS`, `ACCOUNTING`, `MANAGER` | **Svelte Animations (Magic UI & Aceternity UI Port)** + Tailwind v4 (+ static tables for dense data grids) | Web Desktop Deployment on VPS |
| **`apps/mobile-driver`** | `DRIVER`, `ASISTEN_DRIVER` | **Noph UI** + Tailwind v4 (lightweight, touch-friendly) | **Capacitor 9 Android `.apk`** + **Self-Hosted OTA (`.zip`)** |

---

## 4. Dual-Layer Image Compression Standard (High-Zoom Legibility, Low VPS Storage)

All uploaded images (odometer photos, fuel receipts, expense bills, service invoices) pass through:

1. **Client-Side Pre-Compression (`browser-image-compression`):** Resizes longest edge to `maxWidthOrHeight: 1600` px (`image/webp`, `initialQuality: 0.80`, \~180–250 KB).
2. **Server-Side Optimization (`sharp` in NestJS):** Strips EXIF bloat, enforces max `1600px`, encodes to WebP (`quality: 80`, `effort: 4`) before saving to `/uploads/{category}/{year}/{month}/`.

---

## 5. Authentication, Dynamic RBAC, Gemini AI & OTA Settings (Super Admin)

* **Super Admin (`SUPER_ADMIN`)** has unrestricted access to:
  * **User Management (`/settings/users`):** Create/edit accounts, reset passwords, toggle `is_active`, link optional `driver_id`.
  * **Granular Menu Permission Matrix:** Per-user `can_view`, `can_create`, `can_edit`, `can_delete`, `can_approve` across all system menus.
  * **Gemini Vision AI Configuration (`/settings/ai`):** Encrypted `GEMINI_API_KEY`, live Vision model selector (`models.list()`), OCR toggle, confidence threshold, and live model test.
  * **Mobile OTA Release Manager (`/settings/ota`):** Upload `apps/mobile-driver/build` `.zip` bundles, set version & changelog, toggle mandatory updates, and manage rollbacks.

---

## 6. Split Documentation Index (`/docs`)

Refer to the dedicated specification files inside `docs/` for modular AI execution:

* `docs/01-business-flow.md` — Trip states, Gemini OCR workflow, and exact accounting formulas.
* `docs/02-database-schema.md` — MySQL 8.0+ DDL, AI config tables, OTA release table, and seed data.
* `docs/03-backend-spec.md` — NestJS 12 (`^12.6.3`), `@google/genai` OCR service, `sharp` WebP compression pipeline, self-hosted OTA release API, RBAC, and SSE GPS endpoints.
* `docs/04-frontend-pwa-spec.md` — Split **`apps/web-admin`** (Svelte Animations: Magic UI & Aceternity UI Port) and **`apps/mobile-driver`** (Noph UI + Capacitor 9.2.0 Android `.apk` + Self-Hosted OTA).