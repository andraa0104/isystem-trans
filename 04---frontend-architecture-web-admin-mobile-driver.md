# 04 — FRONTEND ARCHITECTURE SPECIFICATION (SPLIT WEB ADMIN & MOBILE DRIVER)

## Project: **isystem trans** (PT. Semesta Jaya Transport - SJT)

> **AI Context Usage:** Attach this document along with `01-business-flow.md` and `03-backend-spec.md` when generating either **`apps/web-admin`** (Desktop Web) or **`apps/mobile-driver`** (Capacitor 9 Android App + OTA).

---

## 1. Strict Monorepo & Split-Frontend Architecture

To minimize updates on Driver/Assistant Driver smartphones and maximize UI focus per device, the frontend is split into **two dedicated SvelteKit 3 + Svelte 5 apps** sharing one NestJS 12 backend (`apps/api`):

```text
isystem-trans/
├── apps/
│   ├── api/                 # Backend NestJS 12 + MySQL 8.0+ (single API for both apps)
│   ├── web-admin/           # Web Desktop (SUPER_ADMIN, ADMIN_OPS, ACCOUNTING, MANAGER)
│   └── mobile-driver/       # Mobile SPA -> Capacitor 9 Android .apk + Self-Hosted OTA (DRIVER, ASISTEN_DRIVER)
```

### Version Mandates (Both Apps)

* **Svelte:** `^5.60.2` (**Runes ONLY**: `$state`, `$derived`, `$effect`, `$props`, `$bindable`. **NO** legacy Svelte 4 `export let`, `$:`, or `createEventDispatcher`).
* **SvelteKit:** `^3.5.2` with TypeScript `^7.1.0`.
* **Tailwind CSS:** `v4` (`@import "tailwindcss";`).

---

## 2. `apps/web-admin` — Web Desktop Specification

### 2.1 Target Users & Access Rule

* **Allowed Roles:** `SUPER_ADMIN`, `ADMIN_OPS`, `ACCOUNTING`, `MANAGER`.
* **Blocked Roles:** `DRIVER` and `ASISTEN_DRIVER` are denied login on `web-admin` (redirected to download/use the Android app) unless explicitly permitted by Super Admin.

### 2.2 UI Component System: Svelte Animations (Magic UI & Aceternity UI Port)

* **Primary Visual Components:** **Svelte Animations** (Magic UI & Aceternity UI ports for Svelte 5) styled with Tailwind CSS v4.
  * **Login Page:** Spotlight / Beam background animation with clean glassmorphism login card.
  * **Dashboard KPIs:** *Bento Grid* layout, *Number Ticker* for animated monetary/distance totals, and subtle *Border Beam* highlights on active `ON_TRIP` fleet cards.
  * **Navigation & Transitions:** Smooth layout transitions on collapsible sidebar and modal/drawer overlays.
* **Performance Rule for Heavy Data Tables:** Reserve Magic UI / Aceternity animations for headers, KPI cards, login, and empty states. For dense operational tables (SPJ lists, Fuel logs, Form Dinas accounting grid with hundreds of rows), use clean, lightweight static tables (`TanStack Table` / simple Tailwind tables) so scrolling, filtering, and data entry stay snappy for Accounting staff.

### 2.3 Key Desktop Modules & Routes

1. **Login (`/login`):** Animated login page connecting to `POST /api/v1/auth/login`.
2. **Dashboard & Live Fleet Map (`/dashboard`):**
   * Animated KPI Bento Grid (`Active Trips`, `Monthly Fuel Spend`, `Fleet Ready`, `Pending Settlement`).
   * Interactive **Leaflet** map connected to `GET /api/v1/tracking/stream` (SSE) updating truck markers (`DA 8700 JE`, `DA 8701 JE`, etc.) in real time.
3. **SPJ Management (`/spj` & `/spj/[id]`):**
   * Full 7-stage round-trip lifecycle: `DRAFT` → `ON_TRIP` → `ARRIVED` (Tujuan) → `RETURNING_TO_HO` (Kembali ke HO) → `RETURNED_TO_HO` (Tiba di HO) → `VERIFIED_ACCOUNTING` → `CLOSED`.
   * Auto-fills `km_initial` and `fuel_stock_initial` from `/api/v1/vehicles/:id/next-spj-defaults`.
   * Live Svelte 5 `$derived` preview for weighted average fuel cost (`fuel_avg_price`) and round-trip distance/fuel efficiency.
   * Tabs for Fuel (`HOME`/`GO`), Crew Allowance, Road Expenses, GPS Route Playback, OCR Audit Badges, and A4 `@media print` SPJ sheet.
4. **Form Dinas Settlement (`/settlements/[spjId]`):**
   * Mirrors `FORM DINAS.xlsx` 5-column accounting table (`Transportasi`, `Hotel`, `Makan`, `Lain-lain`, `Uang Saku`) + `Sisa Lebih / Kurang` + **Zoomable Receipt Lightbox (`ReceiptZoomModal.svelte`)** (`1x / 2x / 3x` zoom & pan) + **"Verifikasi & Tutup SPJ"** (`canApprove`).
5. **Super Admin User & Dynamic Menu Matrix (`/settings/users`):**
   * Create/edit users, reset passwords, toggle `is_active`, link optional `driver_id`.
   * Per-user permission matrix checkboxes (`View`, `Create`, `Edit`, `Delete`, `Approve`) across all system menus.
6. **Super Admin Gemini Vision AI Settings (`/settings/ai`):**
   * Configure encrypted `GEMINI_API_KEY`, select active Vision model from live `models.list()` dropdown, toggle `is_ocr_enabled`, set `min_confidence_threshold`, and run **"Test Model Ready"**.
7. **Super Admin Mobile OTA Release Manager (`/settings/ota`):**
   * Upload zipped **`apps/mobile-driver/build`** archive (`dist-{version}.zip`), set semantic `version` (e.g., `1.0.2`), write `changelog`, toggle `isMandatory`, and manage rollbacks for Over-The-Air delivery to driver Android phones.

---

## 3. `apps/mobile-driver` — Android App Specification (Noph UI + Capacitor 9 + OTA)

### 3.1 Target Users & Zero-Unnecessary-Update Benefit

* **Allowed Roles:** `DRIVER`, `ASISTEN_DRIVER`.
* Because this app is completely isolated from `web-admin`, **any updates to desktop admin tables, accounting reports, or Super Admin settings NEVER trigger updates on Driver/Assistant Driver phones.**

### 3.2 UI Component System: Noph UI

* **Primary Component Library:** **Noph UI** (lightweight, minimal, mobile-first component library).
* **Design Goals:**
  * Large, touch-friendly buttons (`min-h-12`) and high-contrast typography for cab use in bright daylight or night driving.
  * Minimal bundle footprint so Self-Hosted OTA `.zip` downloads remain tiny and fast over cellular networks in Kalimantan.
* **Shell Layout:**
  * Compact **Top App Bar** (Driver name, Online/Offline badge via `@capacitor/network`, pending IndexedDB sync count, and manual **"Cek Update"** button).
  * Fixed **Bottom Navigation Bar** with 4 tabs: `Tugas Aktif`, `Isi BBM`, `Biaya Jalan`, `Riwayat`.

### 3.3 Capacitor 9 & Plain HTTP VPS IP Configuration

* **Adapter:** `@sveltejs/adapter-static` (`fallback: 'index.html'`, `ssr: false`).
* **Capacitor 9 Packages:**
  * `@capacitor/core`: `^9.2.0`, `@capacitor/cli`: `^9.2.0`, `@capacitor/android`: `^9.2.0`.
  * Official Plugins (`^9.x`): `@capacitor/camera`, `@capacitor/geolocation`, `@capacitor/preferences`, `@capacitor/network`.
  * Self-Hosted OTA Plugin: `@capgo/capacitor-updater` (`^9.x`, `autoUpdate: false`).
  * Background GPS Plugin: `@capgo/background-geolocation` (or `@capacitor-community/background-geolocation` compatible with Capacitor 9 / Gradle 8+).
* **CRITICAL CAPACITOR 9 RULE:** Keep `webDir: 'build'` bundled locally inside the `.apk`. Do **NOT** set `server.url` to an external `http://<VPS_IP>` address. Use `server.androidScheme: 'http'` and `plugins.CapacitorHttp.enabled: true` so native plugins work 100% while calling plain HTTP endpoints (`http://<VPS_IP>:3000/api/v1`).

#### `capacitor.config.ts`

```typescript
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.co.semestajayatransport.isystemdriver',
  appName: 'isystem trans Driver',
  webDir: 'build',
  server: {
    androidScheme: 'http',
    cleartext: true,
  },
  plugins: {
    CapacitorHttp: {
      enabled: true, // Native HTTP stack bypasses CORS & mixed-content for http://<VPS_IP>
    },
    CapacitorUpdater: {
      autoUpdate: false, // Shows interactive "Klik untuk Update" modal to Driver
    },
  },
};

export default config;
```

#### Android Cleartext Config (`android/app/src/main/res/xml/network_security_config.xml`)

```xml
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="true">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
</network-security-config>
```

And in `AndroidManifest.xml`: add `android:usesCleartextTraffic="true"`, `android:networkSecurityConfig="@xml/network_security_config"`, and permissions `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION`, `CAMERA`.

### 3.4 Self-Hosted OTA Live Update Flow (`OtaUpdateModal.svelte`)

1. On startup (`onMount` in `+layout.svelte`), call `CapacitorUpdater.notifyAppReady()`.
2. Check `GET http://<VPS_IP>:3000/api/v1/ota/latest`.
3. If `server.version !== currentVersion` (and running on native Android):
   * Display a Noph UI modal notification: **"Pembaruan Aplikasi Tersedia (v{latestVersion})"** showing the `changelog` and button **"Klik untuk Update Sekarang"** (hide dismiss button if `isMandatory === true`).
   * On tap: download `http://<VPS_IP>:3000${latestRelease.zipUrl}` via `CapacitorUpdater.download(...)` with progress bar, then call `CapacitorUpdater.set(bundle)` to reload the WebView immediately **without reinstalling the `.apk`**.

### 3.5 Client Image Compression, Gemini Vision OCR & Offline GPS

* **Smart Photo Uploader (`SmartPhotoUploader.svelte`):**
  * Captures photo via `@capacitor/camera` and compresses client-side with **`browser-image-compression`** (`maxSizeMB: 0.25`, `maxWidthOrHeight: 1600`, `fileType: 'image/webp'`, `initialQuality: 0.80`) so receipt text & odometer digits stay sharp when zoomed at 200% on `web-admin`.
* **Gemini Vision Odometer OCR:**
  * Departure/Arrival odometer photos are sent to `POST http://<VPS_IP>:3000/api/v1/ai/read-odometer`.
  * Auto-fills `kmDepart` / `kmArrival` with AI confidence badge (green / amber) and allows manual override (flagged for audit).
  * *Offline Fallback:* If offline, queues compressed WebP blob + manual KM in **Dexie.js** (`offlineActionQueue`) and syncs once connected.
* **Native Background GPS (`gps-tracker.svelte.ts`):**
  * Runs Android Foreground Service notification (*"isystem trans — Pelacakan SPJ Aktif..."*, `distanceFilter: 25` m) during `ON_TRIP`.
  * Queues coordinates in Dexie.js (`offlineGpsQueue`) during cellular dead zones and flushes batches to `POST http://<VPS_IP>:3000/api/v1/tracking/batch`.