"""
Hybrid Predictive Maintenance AI Engine
Methods combined:
  1. OEM Brand & Model Knowledge Graph + Euro 4 / Engine / Class Differentiation
  2. TF-IDF + Character N-Gram Semantic Matching on Historical Service Records
  3. 2-Parameter Weibull Competing-Risks Reliability & Hazard Modeling (Mileage + Calendar Time)
  4. Adaptive Bayesian Interval Updating (learns unit-specific wear rates from service history)
  5. Weighted Daily Usage Velocity Estimator (SPJ trips + service odometer delta) -> Exact RUL & Predicted Service Date
  6. Cost & Recurrence Anomaly Detection (Z-Score + Repeat Failure Pattern)
"""

from __future__ import annotations
import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from oem_knowledge import (
    VEHICLE_CLASS_LABELS,
    ComponentRule,
    build_rules_for_vehicle,
    classify_vehicle_class,
)
from nlp_matcher import match_oem_spec, score_service_against_rule


def parse_iso_date(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    s = str(value).strip()
    try:
        if "T" in s:
            dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
            return dt.replace(tzinfo=None)
        return datetime.strptime(s[:10], "%Y-%m-%d")
    except Exception:
        return None


def compute_age_degradation_factor(
    mechanical_age_years: Optional[float],
) -> float:
    """
    Older commercial vehicles experience accelerated wear on rubber seals,
    suspension, cooling, and braking components based on exact mechanical age
    from production_date (or fallback acquisition_date/year).
    Returns multiplier in [0.80, 1.00] applied to characteristic life eta.
    """
    if mechanical_age_years is None or mechanical_age_years <= 3.0:
        return 1.0
    # Smooth decay: -2% per year after year 3, floored at 0.80
    return max(0.80, round(1.0 - (mechanical_age_years - 3.0) * 0.02, 3))


def estimate_daily_km_velocity(
    vehicle: dict,
    unit_services: List[dict],
    unit_spjs: List[dict],
    now: datetime,
    vehicle_class: str,
    acq_dt: Optional[datetime],
    prod_dt: Optional[datetime],
) -> Tuple[float, str]:
    """
    Estimates actual km/day utilization using:
      1. Recent SPJ trip mileage logs (last 180 days) — highest fidelity
      2. Historical service odometer progression (consecutive odometer readings)
      3. Lifetime odometer / ownership days (when acquired new near production date)
      4. Class-based commercial fleet prior fallback
    Returns (km_per_day, source_label).
    """
    # 1. From recent SPJ logs (within last 180 days)
    recent_spj_km = 0.0
    spj_dates: List[datetime] = []
    for spj in unit_spjs:
        dt = parse_iso_date(spj.get("spjDate"))
        dist = float(spj.get("actualDistanceKm") or 0)
        if dt and dist > 0 and (now - dt).days <= 180:
            recent_spj_km += dist
            spj_dates.append(dt)

    if recent_spj_km >= 300 and len(spj_dates) >= 2:
        span_days = max(14, (now - min(spj_dates)).days)
        velocity = recent_spj_km / span_days
        velocity = max(15.0, min(650.0, velocity))
        return round(velocity, 1), f"SPJ ({len(spj_dates)} trip / {span_days} hr)"

    # 2. From consecutive service odometer records
    odo_points: List[Tuple[datetime, int]] = []
    for s in unit_services:
        dt = parse_iso_date(s.get("serviceDate"))
        odo = s.get("odometerKm")
        if dt and isinstance(odo, (int, float)) and odo > 0:
            odo_points.append((dt, int(odo)))

    current_km = int(vehicle.get("currentKm") or 0)
    if odo_points and current_km > 0:
        odo_points.sort(key=lambda x: x[0])
        earliest_dt, earliest_km = odo_points[0]
        delta_days = (now - earliest_dt).days
        delta_km = current_km - earliest_km
        if delta_days >= 14 and delta_km >= 200:
            velocity = max(15.0, min(650.0, delta_km / delta_days))
            return round(velocity, 1), "Histori Odometer Service"

    # 3. From production/acquisition date & current odometer (if bought new or prod_dt available)
    ref_start = prod_dt or acq_dt
    if ref_start and current_km >= 1000:
        total_days = (now - ref_start).days
        if total_days >= 30:
            velocity = max(15.0, min(650.0, current_km / total_days))
            label = "Odometer sejak Produksi" if prod_dt else "Odometer sejak Perolehan"
            return round(velocity, 1), label

    # 4. Fleet class prior fallback
    class_defaults = {
        "PICK_UP": 85.0,
        "TRUCK_KECIL": 110.0,
        "TRUCK_SEDANG": 135.0,
        "TRUCK_BESAR": 180.0,
        "WINGBOX": 175.0,
    }
    return class_defaults.get(vehicle_class, 120.0), "Estimasi Kelas Armada"


def bayesian_update_interval(
    oem_interval_km: int,
    matched_logs: List[Tuple[dict, float, str]],
) -> Tuple[int, Optional[str]]:
    """
    Adaptive Bayesian shrinkage updating of component life interval:
    If a specific vehicle historically replaces/repairs a component at shorter
    or longer intervals than OEM baseline, adaptively shift the expected interval.
    """
    # Collect valid odometer points sorted chronologically (oldest -> newest)
    points: List[Tuple[datetime, int, str]] = []
    for log, _conf, action in matched_logs:
        dt = parse_iso_date(log.get("serviceDate"))
        odo = log.get("odometerKm")
        if dt and isinstance(odo, (int, float)) and odo > 0:
            points.append((dt, int(odo), action))

    points.sort(key=lambda x: x[0])
    empirical_deltas: List[float] = []
    for i in range(1, len(points)):
        d_km = points[i][1] - points[i - 1][1]
        # Ignore duplicate same-day or obviously noisy odometer readings
        if d_km >= oem_interval_km * 0.25 and d_km <= oem_interval_km * 2.2:
            empirical_deltas.append(float(d_km))

    if not empirical_deltas:
        return oem_interval_km, None

    # Conjugate normal-normal shrinkage with prior weight w0 = 2.5
    w0 = 2.5
    n = len(empirical_deltas)
    mean_emp = sum(empirical_deltas) / n
    posterior = (w0 * oem_interval_km + sum(empirical_deltas)) / (w0 + n)

    # Guardrail bounds: [65%, 120%] of OEM spec so AI never recommends dangerously long intervals
    adapted_km = int(round(max(oem_interval_km * 0.65, min(oem_interval_km * 1.20, posterior)) / 100.0) * 100)

    if abs(adapted_km - oem_interval_km) >= 500:
        direction = "lebih cepat" if adapted_km < oem_interval_km else "lebih awet"
        note = (
            f"Bayesian AI menyesuaikan interval ke {adapted_km:,} km "
            f"(pola unit {direction}: rata-rata historis {int(mean_emp):,} km vs standar OEM {oem_interval_km:,} km)."
        ).replace(",", ".")
        return adapted_km, note

    return oem_interval_km, None


def weibull_failure_probability(usage: float, eta: float, beta: float) -> float:
    """
    2-Parameter Weibull CDF: F(t) = 1 - exp(-(t / eta)^beta)
    Calibrated so at t = eta (100% of recommended interval), F(eta) = 1 - e^-1 ≈ 63.2%.
    We rescale eta_eff = eta * 1.12 so:
      - 50% interval -> low risk (~10-15%)
      - 80% interval -> moderate/SOON risk (~35-45%)
      - 100% interval -> high/URGENT risk (~65-75%)
      - 130%+ interval -> critical risk (~85-98%)
    """
    if usage <= 0 or eta <= 0:
        return 0.0
    ratio = usage / (eta * 1.14)
    # Prevent overflow on extreme overdue mileage
    exponent = min(20.0, ratio ** beta)
    return 1.0 - math.exp(-exponent)


def analyze_vehicle(
    vehicle: dict,
    unit_services: List[dict],
    unit_spjs: List[dict],
    fleet_avg_cost: float,
    now: datetime,
) -> dict:
    v_type = str(vehicle.get("vehicleType") or "TRUCK SEDANG")
    brand = vehicle.get("brand")
    model = vehicle.get("model")
    engine_type = "GASOLINE" if str(vehicle.get("engineType") or "DIESEL").upper() == "GASOLINE" else "DIESEL"
    acq_year = vehicle.get("acquisitionYear")
    acq_date_str = vehicle.get("acquisitionDate")
    prod_date_str = vehicle.get("productionDate")
    acq_dt = parse_iso_date(acq_date_str)
    prod_dt = parse_iso_date(prod_date_str)
    current_km = int(vehicle.get("currentKm") or 0)

    # Derive exact mechanical age (from productionDate, fallback acquisitionDate -> acquisitionYear)
    effective_prod_year: Optional[int] = (
        prod_dt.year
        if prod_dt
        else (acq_dt.year if acq_dt else (int(acq_year) if acq_year else None))
    )
    effective_prod_month: Optional[int] = (
        prod_dt.month if prod_dt else (acq_dt.month if acq_dt else None)
    )

    mechanical_age_years: Optional[float] = None
    if prod_dt and prod_dt <= now:
        mechanical_age_years = round((now - prod_dt).days / 365.25, 1)
    elif acq_dt and acq_dt <= now:
        mechanical_age_years = round((now - acq_dt).days / 365.25, 1)
    elif acq_year and int(acq_year) <= now.year:
        mechanical_age_years = float(now.year - int(acq_year))

    ownership_days: Optional[int] = (
        max(0, (now - acq_dt).days) if (acq_dt and acq_dt <= now) else None
    )
    ownership_years: Optional[float] = (
        round(ownership_days / 365.25, 1) if ownership_days is not None else None
    )

    # 1. Identify OEM Brand + Model & Vehicle Class
    oem_spec, oem_confidence = match_oem_spec(brand, model, v_type, engine_type)
    vehicle_class = classify_vehicle_class(v_type)
    rules, is_euro4 = build_rules_for_vehicle(
        vehicle_class=vehicle_class,
        engine_type=engine_type,
        production_year=effective_prod_year,
        production_month=effective_prod_month,
        model_text=f"{brand or ''} {model or ''} {v_type}",
        oem_spec=oem_spec,
    )

    age_factor = compute_age_degradation_factor(mechanical_age_years)
    km_per_day, velocity_source = estimate_daily_km_velocity(
        vehicle=vehicle,
        unit_services=unit_services,
        unit_spjs=unit_spjs,
        now=now,
        vehicle_class=vehicle_class,
        acq_dt=acq_dt,
        prod_dt=prod_dt,
    )

    # Sort services newest first
    sorted_services = sorted(
        unit_services,
        key=lambda s: (str(s.get("serviceDate") or ""), int(s.get("id") or 0)),
        reverse=True,
    )

    # 2. Evaluate every tailored component rule
    evaluated_items: List[dict] = []
    weighted_reliability_sum = 0.0
    total_weight = 0.0
    anomalies: List[str] = []

    for rule in rules:
        matched_logs: List[Tuple[dict, float, str]] = []
        for s in sorted_services:
            conf, action = score_service_against_rule(s, rule)
            if conf >= 0.45:
                matched_logs.append((s, conf, action))

        # Apply age degradation to OEM baseline, then Bayesian learning from unit history
        base_km = int(round((rule.interval_km * age_factor) / 100.0) * 100)
        base_days = max(30, int(round(rule.interval_days * age_factor)))
        effective_km, bayesian_note = bayesian_update_interval(base_km, matched_logs)

        latest_match = matched_logs[0] if matched_logs else None
        latest_log = latest_match[0] if latest_match else None
        latest_conf = latest_match[1] if latest_match else 0.0
        latest_action = latest_match[2] if latest_match else "NONE"

        last_date_str = latest_log.get("serviceDate") if latest_log else None
        last_dt = parse_iso_date(last_date_str)
        last_km = latest_log.get("odometerKm") if latest_log else None
        last_km_int = int(last_km) if isinstance(last_km, (int, float)) else None

        # If last action was PERBAIKI (repair rather than full replacement), effective life is 60%
        if latest_action == "PERBAIKI":
            effective_km = int(round((effective_km * 0.60) / 100.0) * 100)
            base_days = max(30, int(round(base_days * 0.60)))

        km_since: Optional[int] = max(0, current_km - last_km_int) if last_km_int is not None else None
        days_since: Optional[int] = max(0, (now - last_dt).days) if last_dt is not None else None

        # Competing risks Weibull reliability (Mileage vs Calendar Time)
        if latest_log is None:
            # Never logged in system: evaluate against current odometer AND ownership calendar age
            km_usage = float(current_km)
            day_usage = float(ownership_days) if ownership_days is not None else 0.0
            km_ratio = km_usage / effective_km if effective_km > 0 else 0.0
            day_ratio = day_usage / base_days if (base_days > 0 and day_usage > 0) else 0.0
        else:
            km_usage = float(km_since) if km_since is not None else 0.0
            day_usage = float(days_since) if days_since is not None else 0.0
            km_ratio = km_usage / effective_km if effective_km > 0 else 0.0
            day_ratio = day_usage / base_days if base_days > 0 else 0.0

        p_fail_km = weibull_failure_probability(km_usage, float(effective_km), rule.weibull_beta)
        p_fail_day = weibull_failure_probability(day_usage, float(base_days), max(1.6, rule.weibull_beta - 0.4))
        # Competing risks: R_total = (1 - P_km) * (1 - P_day)
        reliability = (1.0 - p_fail_km) * (1.0 - p_fail_day)
        failure_risk_pct = round(min(99.0, max(1.0, (1.0 - reliability) * 100.0)), 1)

        progress_ratio = max(km_ratio, day_ratio)
        progress_percent = min(100, int(round(progress_ratio * 100)))

        # Remaining Useful Life (RUL) & Predicted Next Service Date
        remaining_km = max(0, int(round(effective_km - km_usage)))
        days_until_km_due = int(round(remaining_km / km_per_day)) if km_per_day > 0 else base_days
        days_until_cal_due = (
            max(0, int(round(base_days - day_usage)))
            if (latest_log is not None or ownership_days is not None)
            else days_until_km_due
        )
        predicted_days_left = min(days_until_km_due, days_until_cal_due)
        predicted_date = (now + timedelta(days=predicted_days_left)).strftime("%Y-%m-%d")

        # Priority Classification (Weibull Risk + Ratio Threshold)
        if latest_log is None:
            if km_ratio >= 1.0 or day_ratio >= 1.0 or failure_risk_pct >= 65.0:
                priority = "URGENT"
                if km_ratio >= day_ratio:
                    reason = (
                        f"Belum pernah tercatat di sistem; odometer unit sudah {current_km:,} km "
                        f"(melebihi interval {effective_km:,} km — risiko Weibull {failure_risk_pct:.0f}%)."
                    ).replace(",", ".")
                else:
                    reason = (
                        f"Belum pernah tercatat sejak dimiliki ({ownership_days} hari, batas kalender {base_days} hari — risiko Weibull {failure_risk_pct:.0f}%)."
                    )
            elif km_ratio >= 0.70 or day_ratio >= 0.75 or failure_risk_pct >= 35.0:
                priority = "SOON"
                reason = (
                    f"Belum ada catatan service; mendekati batas perawatan "
                    f"(est. {predicted_days_left} hari lagi pada laju {km_per_day:.0f} km/hr)."
                ).replace(",", ".")
            else:
                priority = "OK"
                reason = (
                    f"Belum tercatat; odometer {current_km:,} km masih dalam batas aman interval {effective_km:,} km."
                ).replace(",", ".")
        elif km_ratio >= 1.0 or day_ratio >= 1.0 or failure_risk_pct >= 68.0:
            priority = "URGENT"
            if km_ratio >= 1.0 and km_ratio >= day_ratio and km_since is not None:
                over_km = max(0, km_since - effective_km)
                reason = (
                    f"Melewati batas +{over_km:,} km sejak {('perbaikan' if latest_action == 'PERBAIKI' else 'penggantian')} terakhir "
                    f"(risiko kegagalan Weibull {failure_risk_pct:.0f}%). Segera jadwalkan."
                ).replace(",", ".")
            elif day_ratio >= 1.0 and days_since is not None:
                reason = (
                    f"Sudah {days_since} hari sejak perawatan terakhir (batas {base_days} hari, risiko Weibull {failure_risk_pct:.0f}%). Segera jadwalkan."
                )
            else:
                reason = (
                    f"Risiko gabungan jarak ({km_since:,} km) & usia pakai ({days_since} hari) mencapai {failure_risk_pct:.0f}% "
                    f"(tersisa ±{remaining_km:,} km / ~{predicted_days_left} hari). Segera jadwalkan."
                ).replace(",", ".")
        elif km_ratio >= 0.78 or day_ratio >= 0.78 or failure_risk_pct >= 36.0 or predicted_days_left <= 14:
            priority = "SOON"
            reason = (
                f"Tersisa ±{remaining_km:,} km (~{predicted_days_left} hari lagi, est. {predicted_date}) "
                f"pada pemakaian {km_per_day:.0f} km/hari."
            ).replace(",", ".")
        else:
            priority = "OK"
            reason = (
                f"Kondisi sehat — terpakai {km_since:,} / {effective_km:,} km "
                f"(RUL ±{remaining_km:,} km / ~{predicted_days_left} hari)."
                if km_since is not None
                else f"Kondisi sehat — estimasi jadwal berikutnya sekitar {predicted_date}."
            ).replace(",", ".")

        # Detect Repeat Failure Anomaly (same component repaired >= 2x within 60 days)
        if len(matched_logs) >= 2:
            d0 = parse_iso_date(matched_logs[0][0].get("serviceDate"))
            d1 = parse_iso_date(matched_logs[1][0].get("serviceDate"))
            if d0 and d1 and abs((d0 - d1).days) <= 60:
                anomalies.append(
                    f"Pola kerusakan berulang terdeteksi pada '{rule.label}' (2x dalam {abs((d0 - d1).days)} hari) — sarankan inspeksi akar masalah."
                )

        # Estimate cost from historical matches if available
        matched_costs = [float(m[0].get("amountRp") or 0) for m in matched_logs if float(m[0].get("amountRp") or 0) > 0]
        est_cost_rp = int(round(sum(matched_costs) / len(matched_costs))) if matched_costs else None

        weighted_reliability_sum += reliability * rule.criticality_weight
        total_weight += rule.criticality_weight

        evaluated_items.append(
            {
                "rule": {
                    "id": rule.id,
                    "label": rule.label,
                    "partSuggestion": rule.part_suggestion,
                    "category": rule.category,
                    "intervalKm": effective_km,
                    "oemBaseKm": rule.interval_km,
                    "intervalDays": base_days,
                    "impactNote": rule.impact_note,
                    "oemSpecNote": rule.oem_spec_note,
                },
                "priority": priority,
                "reason": reason,
                "bayesianNote": bayesian_note,
                "lastDate": last_date_str,
                "lastKm": last_km_int,
                "lastAction": latest_action,
                "matchConfidence": round(latest_conf, 2),
                "kmSince": km_since,
                "daysSince": days_since,
                "remainingKm": remaining_km,
                "predictedDaysLeft": predicted_days_left,
                "predictedServiceDate": predicted_date,
                "failureRiskPercent": failure_risk_pct,
                "progressPercent": progress_percent,
                "estimatedCostRp": est_cost_rp,
                "historyCount": len(matched_logs),
            }
        )

    # Sort components: URGENT -> SOON -> OK, then highest failure risk first
    rank_map = {"URGENT": 0, "SOON": 1, "OK": 2}
    evaluated_items.sort(
        key=lambda x: (rank_map[x["priority"]], -x["failureRiskPercent"], -x["progressPercent"])
    )

    # 3. Cost anomaly detection (Z-score on recent service cost)
    unit_costs = [float(s.get("amountRp") or 0) for s in sorted_services if float(s.get("amountRp") or 0) > 0]
    if len(unit_costs) >= 3:
        mean_c = sum(unit_costs) / len(unit_costs)
        var_c = sum((c - mean_c) ** 2 for c in unit_costs) / len(unit_costs)
        std_c = math.sqrt(var_c)
        if std_c > 0 and unit_costs[0] > mean_c + 2.0 * std_c:
            anomalies.append(
                f"Lonjakan biaya service terakhir (Rp {int(unit_costs[0]):,}) jauh di atas rata-rata unit (Rp {int(mean_c):,}).".replace(",", ".")
            )

    health_score = int(round((weighted_reliability_sum / total_weight) * 100)) if total_weight > 0 else 100
    urgent_count = sum(1 for i in evaluated_items if i["priority"] == "URGENT")
    soon_count = sum(1 for i in evaluated_items if i["priority"] == "SOON")
    overall_status = "URGENT" if urgent_count > 0 else ("SOON" if soon_count > 0 else "OK")

    # Build human-readable AI Advisor Summary
    oem_label = f"{oem_spec.brand} {oem_spec.model_name}" if oem_spec else f"{brand or ''} {model or ''}".strip() or VEHICLE_CLASS_LABELS[vehicle_class]
    engine_label = "Mesin Bensin" if engine_type == "GASOLINE" else ("Mesin Diesel Euro 4 (Common Rail)" if is_euro4 else "Mesin Diesel")
    profile_summary = f"{oem_label} • {VEHICLE_CLASS_LABELS[vehicle_class]} • {engine_label}"

    top_urgent = [i["rule"]["label"] for i in evaluated_items if i["priority"] == "URGENT"][:2]
    top_soon = [i["rule"]["label"] for i in evaluated_items if i["priority"] == "SOON"][:2]

    if urgent_count > 0:
        ai_summary = (
            f"Skor kesehatan {health_score}/100. Prioritaskan segera: {', '.join(top_urgent)}. "
            f"Laju operasional terdeteksi ±{km_per_day:.0f} km/hari ({velocity_source})."
        )
    elif soon_count > 0:
        ai_summary = (
            f"Skor kesehatan {health_score}/100. Jadwalkan dalam waktu dekat: {', '.join(top_soon)} "
            f"berdasarkan proyeksi ±{km_per_day:.0f} km/hari."
        )
    else:
        ai_summary = (
            f"Skor kesehatan prima ({health_score}/100). Seluruh {len(evaluated_items)} komponen sesuai standar {oem_label} berada pada zona reliabilitas aman."
        )

    return {
        "vehicle": {
            "id": vehicle.get("id"),
            "vehicleCode": vehicle.get("vehicleCode"),
            "plateNumber": vehicle.get("plateNumber"),
            "vehicleType": v_type,
            "brand": brand,
            "model": model,
            "engineType": engine_type,
            "acquisitionYear": acq_year,
            "acquisitionDate": acq_date_str,
            "productionDate": prod_date_str,
            "currentKm": current_km,
            "isActive": bool(vehicle.get("isActive", True)),
        },
        "profile": {
            "vehicleClass": vehicle_class,
            "vehicleClassLabel": VEHICLE_CLASS_LABELS[vehicle_class],
            "engineType": engine_type,
            "engineLabel": engine_label,
            "isEuro4CommonRail": is_euro4,
            "matchedOemId": oem_spec.id if oem_spec else None,
            "matchedOemName": oem_label,
            "oemMatchConfidence": oem_confidence,
            "oemSummaryNote": oem_spec.summary_note if oem_spec else "Menggunakan profil generik kelas armada & jenis mesin.",
            "profileSummary": profile_summary,
            "mechanicalAgeYears": mechanical_age_years,
            "ownershipYears": ownership_years,
            "ageDegradationFactor": age_factor,
            "avgKmPerDay": km_per_day,
            "velocitySource": velocity_source,
        },
        "healthScore": health_score,
        "overallStatus": overall_status,
        "urgentCount": urgent_count,
        "soonCount": soon_count,
        "totalServiceCount": len(sorted_services),
        "aiSummary": ai_summary,
        "anomalies": anomalies,
        "items": evaluated_items,
    }


def run_fleet_analysis(payload: Dict[str, Any]) -> Dict[str, Any]:
    now = parse_iso_date(payload.get("referenceDate")) or datetime.now(timezone.utc).replace(tzinfo=None)
    vehicles = [v for v in (payload.get("vehicles") or []) if v.get("isActive", True)]
    all_services = payload.get("services") or []
    all_spjs = payload.get("spjOrders") or []

    # Group services & SPJs by vehicleId
    services_by_v: Dict[int, List[dict]] = {}
    all_costs: List[float] = []
    for s in all_services:
        vid = s.get("vehicleId")
        if vid is not None:
            services_by_v.setdefault(int(vid), []).append(s)
        amt = float(s.get("amountRp") or 0)
        if amt > 0:
            all_costs.append(amt)

    spjs_by_v: Dict[int, List[dict]] = {}
    for spj in all_spjs:
        vid = spj.get("vehicleId")
        if vid is not None:
            spjs_by_v.setdefault(int(vid), []).append(spj)

    fleet_avg_cost = (sum(all_costs) / len(all_costs)) if all_costs else 0.0

    results = [
        analyze_vehicle(
            vehicle=v,
            unit_services=services_by_v.get(int(v["id"]), []),
            unit_spjs=spjs_by_v.get(int(v["id"]), []),
            fleet_avg_cost=fleet_avg_cost,
            now=now,
        )
        for v in vehicles
    ]

    rank_map = {"URGENT": 0, "SOON": 1, "OK": 2}
    results.sort(
        key=lambda r: (
            rank_map[r["overallStatus"]],
            r["healthScore"],
            -r["urgentCount"],
            -r["soonCount"],
        )
    )

    avg_health = int(round(sum(r["healthScore"] for r in results) / len(results))) if results else 100

    return {
        "engine": {
            "name": "isystem-trans Hybrid Predictive Maintenance AI",
            "language": "Python 3",
            "version": "1.0.0",
            "methods": [
                "OEM Brand-Model Knowledge Graph (Euro 2/4)",
                "TF-IDF & Character N-Gram Semantic Matcher",
                "Weibull Competing-Risks Reliability & RUL",
                "Bayesian Adaptive Interval Learning",
                "SPJ Mileage Velocity Forecasting",
            ],
            "generatedAt": datetime.now(timezone.utc).isoformat(),
        },
        "summary": {
            "totalActiveUnits": len(results),
            "urgentUnits": sum(1 for r in results if r["overallStatus"] == "URGENT"),
            "soonUnits": sum(1 for r in results if r["overallStatus"] == "SOON"),
            "okUnits": sum(1 for r in results if r["overallStatus"] == "OK"),
            "averageHealthScore": avg_health,
            "totalAnomalies": sum(len(r["anomalies"]) for r in results),
        },
        "recommendations": results,
    }
