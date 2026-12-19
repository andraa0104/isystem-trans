# 03 — BACKEND SPECIFICATION (NESTJS 12, GEMINI VISION & SHARP)
## Project: **isystem trans** (PT. Semesta Jaya Transport - SJT)

> **AI Context Usage:** Attach this document along with `01-business-flow.md` and `02-database-schema.md` when generating NestJS backend modules, Gemini Vision OCR service, image compression pipeline, guards, and controllers.

---

## 1. Runtime & Package Versions
* **Framework:** NestJS `^12.6.3` (`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`)
* **Node.js Target:** `v22.12+ LTS`
* **ORM:** Prisma ORM (`@prisma/client` with MySQL connector)
* **AI SDK:** `@google/genai` (official Google Gen AI SDK for Gemini Vision & model discovery)
* **Image Processing:** `sharp` (server-side WebP conversion & high-legibility resizing)
* **Auth & Validation:** `@nestjs/jwt`, `passport-jwt`, `bcrypt`, `class-validator`, `class-transformer`
* **API Prefix:** `/api/v1`

---

## 2. Server-Side Image Compression Pipeline (`MediaStorageService`)

To save VPS disk space (>90% reduction) while keeping small receipt numbers and odometer digits crystal clear when zoomed in:
1. Receive uploaded files via `Multer` `memoryStorage()` (max raw upload limit: `10MB`, allowed MIME: `image/jpeg`, `image/png`, `image/webp`).
2. Process buffer with **`sharp`**:
   ```typescript
   const optimizedBuffer = await sharp(file.buffer)
     .rotate() // Auto-orient based on EXIF
     .resize({
       width: 1600,
       height: 1600,
       fit: 'inside',
       withoutEnlargement: true,
     })
     .webp({ quality: 80, effort: 4 })
     .toBuffer();
   ```
3. Save file to `/uploads/{category}/{YYYY}/{MM}/{uuid}.webp` and return the relative URL (served statically via `ServeStaticModule`).
4. Target output size: **~120 KB – 250 KB** per image, remaining crisp at 200%+ zoom.

---

## 3. Gemini Vision Odometer OCR & Super Admin AI Settings

### 3.1 Super Admin AI Settings Endpoints (`/api/v1/settings/ai`)
Protected by `@Roles('SUPER_ADMIN')`:
* `GET /settings/ai` — Returns current `ai_configs` (`activeModel`, `isOcrEnabled`, `minConfidenceThreshold`, `hasApiKey: boolean`, masked API key preview `AIza...xxxx`).
* `PUT /settings/ai` — Updates `activeModel`, `isOcrEnabled`, `minConfidenceThreshold`, and optionally updates `apiKey` (encrypted with AES-256-GCM using `APP_ENCRYPTION_KEY` before saving to `ai_configs.api_key_encrypted`).
* `GET /settings/ai/models` — Instantiates `GoogleGenAI({ apiKey })` and calls `ai.models.list()` to retrieve available Gemini models (filtering models supporting `generateContent` / vision, e.g., `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash`, etc.) so Super Admin can pick a ready model from a live dropdown.
* `POST /settings/ai/test` — Runs a quick diagnostic `generateContent` ping against the selected `activeModel` and returns `{ success: true, model, latencyMs }`.

### 3.2 Odometer OCR Endpoint (`/api/v1/ai/read-odometer`)
* Accepts `multipart/form-data` (`photo`: image file, `previousKm`: optional reference integer for sanity checking).
* **Execution Flow:**
  1. Checks `ai_configs.is_ocr_enabled`. If `false`, returns `{ enabled: false, detectedKm: null }`.
  2. Compresses uploaded photo via `MediaStorageService` (`1600px` WebP) and saves it to `/uploads/odometer/{YYYY}/{MM}/{uuid}.webp` so the driver doesn't upload twice.
  3. Sends the WebP buffer (`inlineData` base64) to `ai.models.generateContent` using `config.active_model` with **Structured JSON Schema output**:
     * Prompt: *"Read the main digital or analog odometer mileage (in kilometers) shown on this vehicle dashboard. Ignore trip meters (Trip A/B) if main ODO is visible. Return JSON with integer `odometerKm`, float `confidence` (0.0 to 1.0), and brief `notes` (e.g. glare, blurry, clear)."*
  4. Returns:
     ```json
     {
       "photoUrl": "/uploads/odometer/2026/12/a1b2c3d4.webp",
       "detectedKm": 184250,
       "confidence": 0.96,
       "isLowConfidence": false,
       "notes": "Clear digital odometer reading"
     }
     ```

---

## 4. Dynamic RBAC & Super Admin User Management

### 4.1 Authentication (`/api/v1/auth`)
* `POST /login` — Validates `username` + `password` + `is_active = true`. Returns `{ accessToken, refreshToken, user, allowedMenus }`.
* `GET /me` — Returns authenticated user profile, role code, linked `driver_id`, and resolved `allowedMenus`.

### 4.2 Permission Guard (`MenuPermissionGuard`)
Decorator `@RequireMenu(menuCode: string, action: 'view' | 'create' | 'edit' | 'delete' | 'approve')`:
* If `user.role.code === 'SUPER_ADMIN'`, immediately grants access (`true`).
* Otherwise verifies the user's flag in `user_menu_permissions` for `menuCode`.

### 4.3 Super Admin User & Menu Matrix (`/api/v1/users`)
Protected by `@Roles('SUPER_ADMIN')`:
* `GET /users`, `POST /users`, `PATCH /users/:id`, `PATCH /users/:id/reset-password`.
* `GET /users/:id/permissions` & `PUT /users/:id/permissions` — Manages per-user `can_view`, `can_create`, `can_edit`, `can_delete`, `can_approve` across all 11 system menus.

---

## 5. Core Domain API Endpoints

1. **Vehicles & Drivers (`/api/v1/vehicles`, `/api/v1/drivers`):**
   * Standard CRUD + `GET /vehicles/:id/next-spj-defaults` returning `{ kmInitial, fuelStockInitial, fuelPriceInitial }`.
2. **SPJ Orders (`/api/v1/spj`):**
   * `GET /spj`, `GET /spj/:id`, `POST /spj`
   * `POST /spj/:id/depart` — Saves `km_depart`, `depart_ai_detected_km`, `depart_ai_confidence`, `depart_is_manual_override`, `depart_odometer_photo_url`, transitions `status -> ON_TRIP`, logs `DEPART` GPS point.
   * `POST /spj/:id/arrive` — Saves destination arrival (`arrival_date`, `arrival_time`, `km_arrival`, `arrival_ai_*`, `arrival_odometer_photo_url`), computes `outbound_distance_km`, transitions `status -> ARRIVED`, logs `ARRIVE` GPS point.
   * `POST /spj/:id/return-depart` — Saves return departure from destination to Head Office (`return_depart_date`, `return_depart_time`, `km_return_depart`), transitions `status -> RETURNING_TO_HO`, logs `RETURN_DEPART` GPS point.
   * `POST /spj/:id/return-arrive` — Saves arrival back at Head Office (`return_arrival_date`, `return_arrival_time`, `km_return_arrival`, `return_arrival_ai_*`, `return_arrival_odometer_photo_url`, final `fuel_stock_remaining`), calculates `return_distance_km`, round-trip `actual_distance_km`, `actual_days`, `fuel_used_liter`, `km_per_liter`, auto-generates crew `AllowanceLog`, transitions `status -> RETURNED_TO_HO`, logs `RETURN_ARRIVE` GPS point.
3. **Fuel, Allowances, Expenses & Services:**
   * `POST /api/v1/fuel`, `POST /api/v1/allowances/generate/:spjId`, `POST /api/v1/expenses`, `POST /api/v1/services` (all image uploads run through `MediaStorageService` WebP compression).
4. **Form Dinas Settlement (`/api/v1/settlements`):**
   * `GET /api/v1/settlements/:spjId` — 5-column breakdown (`Transportasi`, `Hotel`, `Makan`, `Lain-lain`, `Uang Saku`) + cash advance difference.
   * `POST /api/v1/settlements/:spjId/approve` — Atomic Prisma `$transaction` with `FOR UPDATE` row lock on `vehicles` updating `current_km`, `current_fuel_stock`, `current_fuel_avg_price`, and locking SPJ as `CLOSED`.
5. **Real-Time GPS Tracking (`/api/v1/tracking`):**
   * `POST /api/v1/tracking/batch` — Ingests offline-queued GPS points from Driver PWA, updates `vehicles.last_lat/lng`, broadcasts via RxJS `Subject`.
   * `GET /api/v1/tracking/stream` (`@Sse()`) — Live fleet coordinates stream for Admin Dashboard.
   * `GET /api/v1/tracking/spj/:spjId/route` — Historical route coordinates for playback.