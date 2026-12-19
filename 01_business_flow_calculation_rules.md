# 01 — BUSINESS FLOW & CALCULATION RULES
## Project: **isystem trans** (PT. Semesta Jaya Transport - SJT)

> **AI Context Usage:** Attach this document whenever generating business logic services, financial calculations, SPJ workflows, or frontend reactive form calculators.

---

## 1. End-to-End Operational Lifecycle

The system digitizes SJT's fleet operations from `SPJ TRANSPORT.xlsx` and `FORM DINAS.xlsx` through **7 sequential states** (`spj_orders.status`) covering full round-trip operations (Head Office → Destination → Head Office):

1. **`DRAFT` (Penerbitan SPJ):**
   * Admin Ops selects Vehicle (`vehicle_id`), Primary Driver (`driver_id`), optional Assistant Driver (`assistant_driver_id`), Customer, and Destination.
   * System auto-generates `spj_number` (sequential integer) and `spj_code` (format: `SPJ/SJT - [spj_number]`).
   * System fetches the vehicle's current state (`current_km`, `current_fuel_stock`, `current_fuel_avg_price`) to populate `km_initial`, `fuel_stock_initial`, and `fuel_price_initial`.
   * Admin records initial `HOME` fuel refills (if any), `km_depart`, departure timestamp, estimated distance/days, and initial cash advance (`cash_advance_rp` / Uang Muka Jalan).
2. **`ON_TRIP` (Dalam Perjalanan Menuju Tujuan — Active PWA Tracking & Gemini Vision OCR):**
   * Triggered when Admin releases the SPJ or Driver taps **"Mulai Perjalanan (Berangkat)"** on the mobile PWA.
   * **Odometer OCR Flow:** Driver captures a photo of the dashboard odometer. The compressed image (`1600px` WebP) is sent to the active **Gemini Vision** model (selected by Super Admin). Gemini extracts the numeric odometer reading (`depart_ai_detected_km`) and confidence score. The input field is auto-populated; if the driver edits the number manually, `depart_is_manual_override` is flagged `true` for audit visibility.
   * PWA begins recording GPS telemetry (`gps_tracks`) and queues points + compressed photos offline in IndexedDB during cellular dead zones.
   * Driver logs on-road fuel refills (`category = 'GO'`), e-Toll, ferry crossings, tire repairs, truck wash, and loading/unloading labor with compressed receipt photos.
3. **`ARRIVED` (Tiba di Tujuan / Lokasi Customer):**
   * Triggered when Driver taps **"Tiba di Tujuan"** on PWA (with destination odometer photo scanned via Gemini Vision) or Admin inputs arrival details.
   * Records `arrival_date`, `arrival_time`, `km_arrival`, and computes outbound distance `outbound_distance_km = km_arrival - km_depart`.
4. **`RETURNING_TO_HO` (Perjalanan Kembali ke Head Office):**
   * Triggered when the unit finishes unloading/delivery at the destination and departs back to Head Office (Pool Samarinda).
   * Records `return_depart_date`, `return_depart_time`, `km_return_depart` (defaults to `km_arrival`), and logs a `RETURN_DEPART` GPS point.
   * Vehicle remains active on road; Driver continues logging GPS telemetry, return-leg `GO` fuel refills, and road expenses.
5. **`RETURNED_TO_HO` (Tiba Kembali di Head Office / Pool):**
   * Triggered when the unit arrives back at Head Office.
   * Records `return_arrival_date`, `return_arrival_time`, `km_return_arrival` (with optional Gemini Vision OCR odometer photo), and final fuel tank sounding (`fuel_stock_remaining`).
   * System computes `return_distance_km = km_return_arrival - km_return_depart`, total round-trip `actual_distance_km = km_return_arrival - km_depart`, total `actual_days` (`depart_date` to `return_arrival_date`), `fuel_used_liter`, and fuel efficiency (`km_per_liter`), and auto-calculates Crew Allowances (`Uang Dinas`).
6. **`VERIFIED_ACCOUNTING` (Pertanggungjawaban / Form Dinas):**
   * Accounting reviews all `fuel_logs`, `allowance_logs`, `trip_expenses`, and `vehicle_services` linked to the round-trip SPJ, using the **Zoomable Receipt Lightbox** to verify compressed receipts and odometer photos.
   * System groups expenses into the 5 official **Form Dinas** columns (`Transportasi`, `Hotel`, `Makan`, `Lain-lain`, `Uang Saku`) and computes `balance_difference_rp` (Sisa Lebih/Kurang Uang Muka).
7. **`CLOSED` (Selesai & Kunci Data):**
   * Approved by Manager/Accounting (`settlement_date` recorded).
   * SPJ becomes **immutable** (cannot be edited or deleted).
   * Atomically updates `vehicles.current_km = spj.km_return_arrival` (fallback `spj.km_arrival`), `vehicles.current_fuel_stock = spj.fuel_stock_remaining`, and `vehicles.current_fuel_avg_price = spj.fuel_avg_price` for the next trip.

---

## 2. Exact Mathematical & Financial Formulas

### 2.1 Chained Odometer & Departure Fuel Stock
* **Initial State (from Vehicle Master):**
  $$\text{km\_initial} = \text{vehicle.current\_km}$$
  $$\text{fuel\_stock\_initial} = \text{vehicle.current\_fuel\_stock}$$
  $$\text{fuel\_price\_initial} = \text{vehicle.current\_fuel\_avg\_price}$$
* **Departure Fuel Stock (`HOME` Refills):**
  $$\text{fuel\_stock\_depart} = \text{fuel\_stock\_initial} + \sum \text{liters}_{\text{HOME}}$$
* **Weighted Average Fuel Price (`fuel_avg_price`):**
  Includes both `HOME` and `GO` refills associated with the SPJ:
  $$\text{fuel\_avg\_price} = \frac{(\text{fuel\_stock\_initial} \times \text{fuel\_price\_initial}) + \sum (\text{liters}_{\text{HOME/GO}} \times \text{price\_per\_liter})}{\text{fuel\_stock\_initial} + \sum \text{liters}_{\text{HOME/GO}}}$$
  *(Guard against division by zero: if total liters $= 0$, `fuel_avg_price = 0`).*
* **Departure Fuel Value:**
  $$\text{fuel\_total\_rp\_depart} = \text{fuel\_stock\_depart} \times \text{fuel\_avg\_price}$$

### 2.2 Destination Arrival, Return to Head Office & Fuel Efficiency
* **Outbound Distance (HO → Tujuan):**
  $$\text{outbound\_distance\_km} = \text{km\_arrival} - \text{km\_depart}$$
* **Return Distance (Tujuan → HO):**
  $$\text{return\_distance\_km} = \text{km\_return\_arrival} - \text{km\_return\_depart}$$
* **Total Actual Round-Trip Distance:**
  $$\text{actual\_distance\_km} = \text{km\_return\_arrival} - \text{km\_depart}$$
  *(Before `RETURNED_TO_HO`, `actual_distance_km` reflects `outbound_distance_km`).*
* **Actual Trip Days (Round-Trip):**
  $$\text{actual\_days} = \max\left(1, \text{DATEDIFF}(\text{return\_arrival\_date}, \text{depart\_date}) + 1\right)$$
  *(Can be manually overridden by Admin/Accounting if half-day rules apply).*
* **Fuel Consumed & Ratio:**
  $$\text{fuel\_used\_liter} = \left(\text{fuel\_stock\_depart} + \sum \text{liters}_{\text{GO}}\right) - \text{fuel\_stock\_remaining}$$
  $$\text{km\_per\_liter} = \frac{\text{actual\_distance\_km}}{\text{fuel\_used\_liter}}$$

### 2.3 Crew Allowance (`UANG DINAS`)
Calculated separately for `DRIVER` and `ASISTEN_DRIVER` (if assigned):
* **Meal Allowance (`Uang Makan`):**
  $$\text{total\_meal\_rp} = \text{days\_actual} \times \text{meal\_allowance\_per\_day}$$
  *(Default `meal_allowance_per_day` = `75000.00` IDR).*
* **Pocket Money (`Uang Saku`):**
  $$\text{total\_pocket\_money\_rp} = \text{days\_actual} \times \text{pocket\_money\_per\_day}$$
  *(Default `pocket_money_per_day` = `50000.00` IDR).*
* **Total Crew Allowance:**
  $$\text{total\_allowance\_rp} = \text{total\_meal\_rp} + \text{total\_pocket\_money\_rp}$$

### 2.4 Form Dinas Categorization & Cash Advance Settlement
All trip costs are aggregated into 5 accounting buckets:
1. **`TRANSPORTASI`:** $\sum \text{fuel\_logs.total\_rp}$ (or consumed fuel value per accounting policy) + `trip_expenses` grouped as `TRANSPORTASI`.
2. **`HOTEL`:** $\sum \text{trip\_expenses.amount\_rp}$ where `expense_group = 'HOTEL'`.
3. **`MAKAN`:** $\sum \text{allowance\_logs.total\_meal\_rp}$ + `trip_expenses` where `expense_group = 'MAKAN'`.
4. **`LAIN_LAIN`:** $\sum \text{trip\_expenses.amount\_rp}$ where `expense_group = 'LAIN_LAIN'` (e-Toll, ferry, parking, tire repair, truck wash, loading labor) + in-trip `vehicle_services.amount_rp`.
5. **`UANG_SAKU`:** $\sum \text{allowance\_logs.total\_pocket\_money\_rp}$ + `trip_expenses` where `expense_group = 'UANG_SAKU'`.

* **Total Trip Expenses:**
  $$\text{total\_expenses} = \text{TRANSPORTASI} + \text{HOTEL} + \text{MAKAN} + \text{LAIN\_LAIN} + \text{UANG\_SAKU}$$
* **Cash Advance Balance (`Sisa Lebih / Kurang`):**
  $$\text{balance\_difference\_rp} = \text{cash\_advance\_rp} - \text{total\_expenses}$$
  * If `balance_difference_rp > 0`: Driver returns excess cash to Accounting.
  * If `balance_difference_rp < 0`: Accounting reimburses shortfall to Driver.

---

## 3. Image Compression & Storage Optimization Policy
* All uploaded photos (odometer, fuel receipts, toll/repair bills, service invoices) are compressed to **WebP format (`max 1600px` longest side, `quality: 0.80`)**.
* **Rationale:** Preserves high-DPI sharpness for small thermal-printer receipt text and 6-digit odometer clusters when zoomed in at 200%, while reducing file size from ~5 MB to ~150–250 KB (>90% VPS disk savings).