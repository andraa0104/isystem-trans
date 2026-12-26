"""
OEM Commercial Vehicle Knowledge Graph (Indonesia Fleet Standards)
Covers exact maintenance intervals, component criticality, Weibull wear parameters,
Euro 2 vs Euro 4 Common Rail diesel rules, and brand/model-specific treatments.
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple


@dataclass(frozen=True)
class ComponentRule:
    id: str
    label: str
    part_suggestion: str
    category: str  # ENGINE | FUEL_IGNITION | BRAKE_SAFETY | CHASSIS_TIRES | COOLING | DRIVETRAIN | ELECTRICAL | BODY
    interval_km: int
    interval_days: int
    weibull_beta: float  # Shape parameter (>1 = wear-out failure mode)
    criticality_weight: float  # Importance for overall Vehicle Health Score (0.5 - 2.0)
    keywords: Tuple[str, ...]
    impact_note: str
    oem_spec_note: str = ""


@dataclass(frozen=True)
class OemModelSpec:
    id: str
    brand: str
    model_name: str
    aliases: Tuple[str, ...]
    default_vehicle_class: str  # PICK_UP | TRUCK_KECIL | TRUCK_SEDANG | TRUCK_BESAR | WINGBOX
    supported_engines: Tuple[str, ...]  # ("DIESEL",) | ("GASOLINE",) | ("DIESEL", "GASOLINE")
    euro4_common_rail_since: Optional[int]  # Year Euro 4 Common Rail began in Indonesia (typically 2022)
    has_timing_belt_pre_euro4: bool = False
    is_heavy_air_brake: bool = False
    oil_spec_diesel: str = "SAE 15W-40 API CI-4"
    oil_spec_gasoline: str = "SAE 5W-30 / 10W-40 API SP"
    # Overrides: component_id -> (interval_km, interval_days, extra_oem_note)
    interval_overrides: Dict[str, Tuple[int, int, str]] = field(default_factory=dict)
    extra_components: Tuple[str, ...] = ()
    summary_note: str = ""


# ==============================================================================
# 1. OEM BRAND & MODEL DATABASE (INDONESIAN COMMERCIAL FLEET)
# ==============================================================================

OEM_SPECS: Tuple[OemModelSpec, ...] = (
    # --- DAIHATSU ---
    OemModelSpec(
        id="daihatsu_gran_max",
        brand="Daihatsu",
        model_name="Gran Max",
        aliases=("gran max", "granmax", "grand max", "grandmax", "k3-de", "3sz-ve", "2nr-ve", "pu 1.3", "pu 1.5"),
        default_vehicle_class="PICK_UP",
        supported_engines=("GASOLINE",),
        euro4_common_rail_since=None,
        oil_spec_gasoline="SAE 5W-30 / 10W-40 API SN/SP (3.5L)",
        interval_overrides={
            "engine_oil_gas": (5000, 90, "Standar Daihatsu Gran Max (K3-DE / 3SZ-VE / 2NR-VE): oli 5.000 km (niaga harian) & cek level oli rutin."),
            "spark_plugs": (20000, 180, "Busi standar nikel Gran Max 20.000 km (Iridium 2NR-VE facelift >=2022 bisa lebih awet, cek celah & koil)."),
            "fuel_air_filter_gas": (15000, 150, "Filter udara & saringan bensin Gran Max rentan kotor di area berdebu."),
            "brakes_light": (20000, 180, "Cek kampas rem cakram depan & tromol belakang Gran Max terutama saat muatan penuh."),
            "radiator_cooling": (30000, 240, "Mesin di bawah jok (under-seat): pastikan coolant & motor extra fan sehat agar tidak overheat."),
        },
        summary_note="Pick up bensin under-seat engine; sensitif terhadap sistem pendinginan & penggantian oli tepat waktu.",
    ),
    # --- SUZUKI ---
    OemModelSpec(
        id="suzuki_carry",
        brand="Suzuki",
        model_name="Carry / New Carry",
        aliases=("carry", "new carry", "mega carry", "futurapickup", "futura", "k15b", "k15b-c", "apv"),
        default_vehicle_class="PICK_UP",
        supported_engines=("GASOLINE",),
        euro4_common_rail_since=None,
        oil_spec_gasoline="SAE 5W-30 / 10W-40 API SN/SP (3.7L)",
        interval_overrides={
            "engine_oil_gas": (5000, 90, "Standar Suzuki New Carry (K15B-C): ganti oli tiap 5.000 km untuk penggunaan komersial berat."),
            "spark_plugs": (20000, 180, "Periksa busi & throttle body K15B-C tiap 20.000 km agar akselerasi & BBM tetap irit."),
            "brakes_light": (22000, 180, "Cek kampas rem depan & penyetelan tromol belakang."),
        },
        summary_note="Pick up bensin K15B-C yang ekonomis; fokus pada oli rutin, busi, dan kopling saat muatan berat.",
    ),
    # --- MITSUBISHI ---
    OemModelSpec(
        id="mitsubishi_l300",
        brand="Mitsubishi",
        model_name="Colt L300",
        aliases=("l300", "colt l300", "elsapek", "4d56", "4n14", "l 300"),
        default_vehicle_class="PICK_UP",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        has_timing_belt_pre_euro4=True,
        oil_spec_diesel="SAE 15W-40 API CI-4 / DL-1 (Euro 4 4N14)",
        interval_overrides={
            "engine_oil_diesel": (7500, 90, "L300 4D56 / 4N14: ganti oli & filter oli tiap 7.500 km (5.000 km jika beban berat/rute macet)."),
            "fuel_air_filter_diesel": (10000, 100, "L300 Euro 4 (4N14) memakai Common Rail yang sangat sensitif air & sulfur; kuras water separator rutin."),
            "brakes_light": (20000, 150, "Cek kampas rem, minyak rem & kebocoran master rem L300."),
        },
        summary_note="Pick up diesel legendaris; model <2022 (4D56) wajib pantau timing belt, model >=2022 (4N14 Euro 4) wajib ketat pada filter solar & EGR.",
    ),
    OemModelSpec(
        id="mitsubishi_canter",
        brand="Mitsubishi",
        model_name="Fuso Canter / Colt Diesel",
        aliases=("canter", "colt diesel", "fe 71", "fe71", "fe 73", "fe73", "fe 74", "fe74", "fe 75", "fe75", "fe 84", "fe84", "shdx", "super hd", "hdv", "hdl", "4d34", "4v21"),
        default_vehicle_class="TRUCK_SEDANG",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        oil_spec_diesel="SAE 15W-40 API CI-4 / DH-2 (Euro 4 4V21)",
        interval_overrides={
            "engine_oil_diesel": (10000, 90, "Standar Mitsubishi Canter (4D34/4V21): 10.000 km rute normal (7.500 km jika muatan berat/ekstrem)."),
            "fuel_air_filter_diesel": (10000, 100, "Canter Euro 4 (4V21 Common Rail) wajib ganti pre-filter & main fuel filter tiap 10.000 km."),
            "brakes_truck": (18000, 150, "Periksa kampas rem, tromol, dan ketebalan lining rem Canter serta penyetelan rem tangan."),
            "chassis_greasing": (10000, 90, "Greasing kingpin, shackle per daun, dan universal joint kopel Canter."),
            "transmission": (35000, 300, "Ganti oli transmisi (GL-4) & gardan (GL-5) serta cek keausan kampas kopling Canter."),
        },
        summary_note="Truk ringan-menengah paling umum; perhatikan greasing sasis, rem tromol, dan kebersihan solar (terutama Euro 4 4V21).",
    ),
    OemModelSpec(
        id="mitsubishi_fighter",
        brand="Mitsubishi",
        model_name="Fuso Fighter / Fighter X",
        aliases=("fighter", "fighter x", "fuso fm", "fuso fn", "fm 65", "fm65", "fn 61", "fn61", "fn 62", "fn62", "6m60", "fuso tronton", "fuso"),
        default_vehicle_class="TRUCK_BESAR",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        is_heavy_air_brake=True,
        oil_spec_diesel="SAE 15W-40 API CI-4 / CK-4 Heavy Duty",
        interval_overrides={
            "engine_oil_diesel": (10000, 90, "Mitsubishi Fighter (6M60 Common Rail): oli mesin heavy duty & filter oli tiap 10.000 km."),
            "fuel_air_filter_diesel": (10000, 100, "Mesin 6M60 Common Rail wajib filter solar primary/secondary asli & kuras water separator."),
            "brakes_heavy": (15000, 120, "Full Air Brake Fighter X: periksa cartridge air dryer, tekanan tangki angin, dan kampas rem."),
            "chassis_greasing": (7500, 60, "Greasing trunnion tronton, kingpin, dan slack adjuster tiap 7.500 km."),
            "diesel_injector": (50000, 365, "Kalibrasi injector 6M60 & pengecekan intercooler/turbocharger."),
        },
        summary_note="Medium-heavy duty truck dengan mesin 6M60 Common Rail & Full Air Brake; keselamatan rem angin & kebersihan solar prioritas utama.",
    ),
    # --- HINO ---
    OemModelSpec(
        id="hino_dutro",
        brand="Hino",
        model_name="Dutro / Hino 300",
        aliases=("dutro", "hino 300", "hino300", "110 sd", "115 sd", "130 hd", "136 hd", "130 md", "136 md", "w04d", "n04c"),
        default_vehicle_class="TRUCK_SEDANG",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        oil_spec_diesel="SAE 15W-40 API CI-4 / DH-2",
        interval_overrides={
            "engine_oil_diesel": (10000, 90, "Hino 300 Dutro (W04D / N04C): ganti oli mesin & filter tiap 10.000 km."),
            "fuel_air_filter_diesel": (10000, 100, "Dutro Euro 4 (N04C Common Rail) wajib ganti pre-filter & main filter solar tiap 10.000 km."),
            "brakes_truck": (18000, 150, "Cek kampas rem, tromol, dan booster rem Hino Dutro."),
            "chassis_greasing": (10000, 90, "Pelumasan kingpin, cross joint kopel, dan pin per daun Dutro."),
        },
        summary_note="Truk ringan-menengah Hino 300; tangguh di tanjakan, perhatikan filter solar N04C Euro 4 dan greasing kaki-kaki.",
    ),
    OemModelSpec(
        id="hino_ranger",
        brand="Hino",
        model_name="Ranger / Hino 500",
        aliases=("ranger", "hino 500", "hino500", "fg 235", "fg235", "fg 260", "fl 235", "fl 260", "fl260", "fm 260", "fm 280", "fm280", "sg 280", "j08e", "p11c", "lohan"),
        default_vehicle_class="TRUCK_BESAR",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        is_heavy_air_brake=True,
        oil_spec_diesel="SAE 15W-40 API CI-4 / DH-2 (Hino Genuine)",
        interval_overrides={
            "engine_oil_diesel": (10000, 90, "Hino 500 Ranger (J08E Common Rail): ganti oli mesin & dual filter oli tiap 10.000 km."),
            "fuel_air_filter_diesel": (10000, 100, "Hino 500 Euro 4 dilengkapi pre-filter & main filter Common Rail; cegah injector macet akibat solar kotor."),
            "brakes_heavy": (15000, 120, "Full Air Brake Hino 500: cek desiccant air dryer, kebocoran selang angin, dan ketebalan kampas rem."),
            "chassis_greasing": (7500, 60, "Greasing bogie/trunnion shaft (FL/FM), kingpin, dan tie rod tiap 7.500 km."),
            "transmission": (30000, 270, "Cek oli transmisi MX06/M009/Eaton & gardan heavy duty Hino 500."),
        },
        summary_note="Armada truk berat andalan (Hino 500/Lohan); fokus ketat pada Full Air Brake, trunnion greasing, dan sistem Common Rail J08E.",
    ),
    # --- ISUZU ---
    OemModelSpec(
        id="isuzu_traga",
        brand="Isuzu",
        model_name="Traga",
        aliases=("traga", "4ja1", "4ja1-l", "4ja1-cr"),
        default_vehicle_class="PICK_UP",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        has_timing_belt_pre_euro4=False,  # Timing gear!
        oil_spec_diesel="SAE 15W-40 API CI-4 / CJ-4",
        interval_overrides={
            "engine_oil_diesel": (7500, 90, "Isuzu Traga (4JA1): ganti oli & filter tiap 7.500 km (menggunakan timing gear yang bebas timing belt)."),
            "fuel_air_filter_diesel": (10000, 110, "Traga Euro 4 (4JA1-CR) menggunakan Common Rail + EGR; kuras water separator & ganti filter solar 10.000 km."),
            "brakes_light": (20000, 180, "Periksa kampas rem cakram depan & tromol belakang Traga."),
        },
        summary_note="Pick up diesel 4JA1 dengan timing gear awet; versi Euro 4 wajib perhatian ekstra pada filter solar & EGR.",
    ),
    OemModelSpec(
        id="isuzu_elf",
        brand="Isuzu",
        model_name="Elf (NLR / NMR / NQR)",
        aliases=("elf", "nlr", "nmr", "nqr", "nhr", "nkr", "macan", "4jb1", "4jj1", "4hl1"),
        default_vehicle_class="TRUCK_SEDANG",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        oil_spec_diesel="SAE 15W-40 API CI-4 / DH-2",
        interval_overrides={
            "engine_oil_diesel": (10000, 90, "Isuzu Elf (4JJ1 / 4HL1 Common Rail): oli diesel & filter oli tiap 10.000 km."),
            "fuel_air_filter_diesel": (10000, 100, "Isuzu Elf Euro 4 Common Rail + EGR: wajib filter solar asli & cek water separator rutin."),
            "brakes_truck": (18000, 150, "Cek kampas rem, silinder roda, dan penyetelan rem Isuzu Elf."),
            "chassis_greasing": (10000, 90, "Greasing kingpin, kopel, dan suspensi per daun Elf."),
        },
        summary_note="Truk ringan-menengah Isuzu Elf terkenal irit BBM; jaga kualitas filter solar dan EGR pada mesin Common Rail.",
    ),
    OemModelSpec(
        id="isuzu_giga",
        brand="Isuzu",
        model_name="Giga (FRR / FTR / FVR / FVM / FVZ)",
        aliases=("giga", "frr", "ftr", "fvr", "fvm", "fvz", "4hk1", "6hk1"),
        default_vehicle_class="TRUCK_BESAR",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        is_heavy_air_brake=True,
        oil_spec_diesel="SAE 15W-40 API CI-4 / CJ-4 Heavy Duty",
        interval_overrides={
            "engine_oil_diesel": (10000, 90, "Isuzu Giga (4HK1 / 6HK1 Common Rail): oli mesin heavy duty & filter oli tiap 10.000 km."),
            "fuel_air_filter_diesel": (10000, 100, "Giga Common Rail dilengkapi dual fuel filter; sangat sensitif air & bio-solar kotor."),
            "brakes_heavy": (15000, 120, "Full Air Brake Isuzu Giga: cek air dryer, katup rem angin, dan kampas rem."),
            "chassis_greasing": (7500, 60, "Greasing kingpin, suspensi tronton, dan slack adjuster tiap 7.500 km."),
        },
        summary_note="Truk berat Isuzu Giga berbasis Common Rail 4HK1/6HK1; fokus pada dual fuel filter, rem angin, dan VGS turbo.",
    ),
    # --- TOYOTA ---
    OemModelSpec(
        id="toyota_dyna",
        brand="Toyota",
        model_name="Dyna",
        aliases=("dyna", "110 st", "115 st", "130 ht", "136 ht", "rino", "ryno"),
        default_vehicle_class="TRUCK_SEDANG",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        oil_spec_diesel="SAE 15W-40 API CI-4 / DH-2",
        interval_overrides={
            "engine_oil_diesel": (10000, 90, "Toyota Dyna (W04D / N04C): ganti oli mesin & filter oli tiap 10.000 km."),
            "fuel_air_filter_diesel": (10000, 100, "Toyota Dyna Euro 4 (N04C Common Rail): wajib filter solar & kuras water separator tiap 10.000 km."),
            "brakes_truck": (18000, 150, "Cek kampas rem, tromol, dan minyak rem Toyota Dyna."),
            "chassis_greasing": (10000, 90, "Greasing kingpin, cross joint, dan suspensi Dyna."),
        },
        summary_note="Platform komersial Toyota Dyna (berbagi basis dengan Hino Dutro); perawatan terfokus pada sasis, rem, dan solar Common Rail.",
    ),
    OemModelSpec(
        id="toyota_hilux",
        brand="Toyota",
        model_name="Hilux",
        aliases=("hilux", "2gd", "2gd-ftv", "1tr", "1tr-fe", "single cabin", "double cabin"),
        default_vehicle_class="PICK_UP",
        supported_engines=("DIESEL", "GASOLINE"),
        euro4_common_rail_since=2018,
        oil_spec_diesel="SAE 5W-30 / 10W-30 API CF-4 / DL-1",
        oil_spec_gasoline="SAE 5W-30 / 10W-40 API SN/SP",
        interval_overrides={
            "engine_oil_diesel": (10000, 120, "Toyota Hilux Diesel (2GD-FTV): ganti oli sintetis & filter oli tiap 10.000 km."),
            "engine_oil_gas": (10000, 120, "Toyota Hilux Bensin (1TR-FE): ganti oli & filter tiap 10.000 km (5.000–7.500 km di medan berat)."),
            "fuel_air_filter_diesel": (10000, 120, "Mesin 2GD-FTV Common Rail VNT Turbo membutuhkan filter solar bersih tiap 10.000 km."),
        },
        summary_note="Pick up operasional medan berat; tersedia varian Diesel 2GD-FTV (VNT Common Rail) dan Bensin 1TR-FE.",
    ),
    # --- UD TRUCKS ---
    OemModelSpec(
        id="ud_quester",
        brand="UD Trucks",
        model_name="Quester / Kuzer",
        aliases=("quester", "kuzer", "cde", "cwe", "gwe", "gh8e", "gh11e", "ud truck", "ud trucks", "nissan diesel"),
        default_vehicle_class="TRUCK_BESAR",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        is_heavy_air_brake=True,
        oil_spec_diesel="SAE 15W-40 VDS-4.5 / API CK-4 (Long Drain)",
        interval_overrides={
            "engine_oil_diesel": (15000, 120, "UD Trucks Quester (GH8E/GH11E): interval long-drain 15.000 km dengan oli standar VDS-4.5/CK-4."),
            "fuel_air_filter_diesel": (15000, 120, "Ganti primary/secondary fuel filter & periksa sistem SCR/AdBlue (Euro 5)."),
            "brakes_heavy": (15000, 120, "Periksa Full Air Brake, Air Dryer cartridge, dan slack adjuster Quester."),
            "chassis_greasing": (10000, 75, "Greasing suspensi bogie tronton, kingpin, dan kopel Quester."),
        },
        extra_components=("scr_adblue",),
        summary_note="Heavy duty truck berteknologi SCR/AdBlue Euro 5 dengan interval oli long-drain dan Full Air Brake.",
    ),
    # --- MERCEDES-BENZ ---
    OemModelSpec(
        id="mercedes_axor",
        brand="Mercedes-Benz",
        model_name="Axor / Actros",
        aliases=("axor", "actros", "2528", "1623", "4028", "om906", "om457", "mercedes", "mercy"),
        default_vehicle_class="TRUCK_BESAR",
        supported_engines=("DIESEL",),
        euro4_common_rail_since=2022,
        is_heavy_air_brake=True,
        oil_spec_diesel="MB 228.31 / 228.51 SAE 15W-40 / 10W-40",
        interval_overrides={
            "engine_oil_diesel": (15000, 120, "Mercedes-Benz Axor (OM906LA): interval oli 15.000 km menggunakan spesifikasi MB 228.31/228.51."),
            "fuel_air_filter_diesel": (15000, 120, "Ganti pre-filter & main filter solar serta cek sistem SCR/AdBlue (Euro 4)."),
            "brakes_heavy": (15000, 120, "Sistem rem Full Air Brake ABS Mercedes-Benz: cek Air Processing Unit (APU) & kampas rem."),
        },
        extra_components=("scr_adblue",),
        summary_note="Truk berat standar Eropa (OM906LA / SCR AdBlue) dengan rem Full Air Brake ABS dan interval servis presisi.",
    ),
)


# ==============================================================================
# 2. BASE COMPONENT CATALOG (TAILORED BY CLASS, ENGINE & EMISSION STANDARD)
# ==============================================================================

def classify_vehicle_class(vehicle_type: str) -> str:
    upper = (vehicle_type or "").upper()
    if any(k in upper for k in ("PICK UP", "PICKUP", "VAN", "GRANDMAX", "GRAN MAX", "L300", "CARRY")):
        return "PICK_UP"
    if "WINGBOX" in upper:
        return "WINGBOX"
    if any(k in upper for k in ("BESAR", "TRONTON", "FUSO", "TRAILER", "HEAVY", "FIGHTER", "RANGER", "GIGA", "QUESTER", "AXOR")):
        return "TRUCK_BESAR"
    if any(k in upper for k in ("KECIL", "ENGKEL", "CDE")):
        return "TRUCK_KECIL"
    return "TRUCK_SEDANG"


VEHICLE_CLASS_LABELS: Dict[str, str] = {
    "PICK_UP": "Pick Up",
    "TRUCK_KECIL": "Truck Kecil (CDE)",
    "TRUCK_SEDANG": "Truck Sedang (CDD)",
    "TRUCK_BESAR": "Truck Besar (Heavy Duty)",
    "WINGBOX": "Wingbox",
}


def detect_euro4_common_rail(
    engine_type: str,
    production_year: Optional[int],
    production_month: Optional[int],
    model_text: str,
    oem_spec: Optional[OemModelSpec],
) -> bool:
    if engine_type != "DIESEL":
        return False
    upper = (model_text or "").upper()
    if any(k in upper for k in ("EURO 4", "EURO4", "E4", "EURO 5", "COMMON RAIL", "4N14", "4V21", "N04C", "4HK1", "6HK1", "6M60", "2GD", "GH8E", "OM906")):
        return True
    if any(k in upper for k in ("EURO 2", "EURO2", "E2", "4D56", "4D34", "W04D")):
        return False
    if oem_spec and oem_spec.euro4_common_rail_since and production_year:
        if production_year > oem_spec.euro4_common_rail_since:
            return True
        if production_year == oem_spec.euro4_common_rail_since:
            # Indonesia Euro 4 diesel mandate took effect April 2022
            if oem_spec.euro4_common_rail_since == 2022 and production_month is not None:
                return production_month >= 4
            return True
        return False
    if production_year:
        if production_year > 2022:
            return True
        if production_year == 2022:
            return production_month is None or production_month >= 4
    return False


def build_rules_for_vehicle(
    vehicle_class: str,
    engine_type: str,
    production_year: Optional[int],
    production_month: Optional[int],
    model_text: str,
    oem_spec: Optional[OemModelSpec],
) -> Tuple[List[ComponentRule], bool]:
    """
    Constructs the exact set of ComponentRules for a vehicle based on:
    - Vehicle class (Pick Up / Truck Kecil / Truck Sedang / Truck Besar / Wingbox)
    - Engine type (DIESEL vs GASOLINE)
    - OEM Brand & Model spec
    - Production date (Euro 4 Common Rail / Timing Belt / Air Brake / SCR traits)
    """
    is_euro4 = detect_euro4_common_rail(
        engine_type, production_year, production_month, model_text, oem_spec
    )
    is_heavy = vehicle_class in ("TRUCK_BESAR", "WINGBOX") or (oem_spec.is_heavy_air_brake if oem_spec else False)
    overrides = oem_spec.interval_overrides if oem_spec else {}

    def apply_override(
        comp_id: str,
        default_km: int,
        default_days: int,
        default_note: str = "",
    ) -> Tuple[int, int, str]:
        if comp_id in overrides:
            ov_km, ov_days, ov_note = overrides[comp_id]
            return ov_km, ov_days, ov_note
        return default_km, default_days, default_note

    rules: List[ComponentRule] = []

    # 1. ENGINE OIL & OIL FILTER
    if engine_type == "GASOLINE":
        km, days, note = apply_override(
            "engine_oil_gas",
            5000,
            90,
            f"Rekomendasi oli bensin: {oem_spec.oil_spec_gasoline if oem_spec else 'SAE 5W-30 / 10W-40 API SP'}.",
        )
        rules.append(
            ComponentRule(
                id="engine_oil_gas",
                label="Oli Mesin Bensin & Filter Oli",
                part_suggestion="Oli Mesin & Filter Oli",
                category="ENGINE",
                interval_km=km,
                interval_days=days,
                weibull_beta=2.6,
                criticality_weight=1.8,
                keywords=("oli mesin", "filter oli", "ganti oli", "oil filter", "engine oil", "saringan oli"),
                impact_note="Menjaga viskositas pelumasan mesin bensin komersial yang bekerja pada putaran tinggi.",
                oem_spec_note=note,
            )
        )
    else:
        default_oil_km = 7500 if vehicle_class in ("PICK_UP", "TRUCK_KECIL") else 10000
        km, days, note = apply_override(
            "engine_oil_diesel",
            default_oil_km,
            90,
            f"Rekomendasi oli diesel: {oem_spec.oil_spec_diesel if oem_spec else 'SAE 15W-40 API CI-4/DH-2'}.",
        )
        rules.append(
            ComponentRule(
                id="engine_oil_diesel",
                label="Oli Mesin Diesel & Filter Oli",
                part_suggestion="Oli Mesin & Filter Oli",
                category="ENGINE",
                interval_km=km,
                interval_days=days,
                weibull_beta=2.7,
                criticality_weight=1.8,
                keywords=("oli mesin", "filter oli", "ganti oli", "oil filter", "engine oil", "saringan oli"),
                impact_note="Mencegah penumpukan jelaga (soot) diesel dan melindungi piston serta bearing turbo.",
                oem_spec_note=note,
            )
        )

    # 2. FUEL & IGNITION SYSTEM
    if engine_type == "GASOLINE":
        km_f, days_f, note_f = apply_override("fuel_air_filter_gas", 15000, 150)
        km_s, days_s, note_s = apply_override("spark_plugs", 20000, 180)
        rules.extend(
            [
                ComponentRule(
                    id="fuel_air_filter_gas",
                    label="Filter Bensin & Filter Udara",
                    part_suggestion="Filter Bensin & Filter Udara",
                    category="FUEL_IGNITION",
                    interval_km=km_f,
                    interval_days=days_f,
                    weibull_beta=2.2,
                    criticality_weight=1.2,
                    keywords=("filter bensin", "saringan bensin", "filter udara", "air filter", "fuel filter"),
                    impact_note="Menjaga rasio udara-bensin tetap efisien dan mencegah kotoran menyumbat injektor bensin.",
                    oem_spec_note=note_f,
                ),
                ComponentRule(
                    id="spark_plugs",
                    label="Busi, Koil & Tune-Up Throttle Body",
                    part_suggestion="Busi & Tune-Up",
                    category="FUEL_IGNITION",
                    interval_km=km_s,
                    interval_days=days_s,
                    weibull_beta=2.3,
                    criticality_weight=1.3,
                    keywords=("busi", "spark plug", "koil", "coil", "tune up", "tune-up", "throttle body", "pengapian", "isc"),
                    impact_note="Khusus mesin bensin: menjaga pengapian stabil, mencegah mesin brebet & boros BBM.",
                    oem_spec_note=note_s,
                ),
            ]
        )
    else:
        default_solar_km = 10000 if is_euro4 else (12000 if is_heavy or vehicle_class == "TRUCK_KECIL" else 15000)
        km_d, days_d, note_d = apply_override(
            "fuel_air_filter_diesel",
            default_solar_km,
            100 if is_euro4 else 120,
            "Unit terdeteksi Euro 4 Common Rail: saringan solar & water separator wajib sangat disiplin."
            if is_euro4
            else "Ganti filter solar & kuras water separator agar supply pump/bospom tetap awet.",
        )
        rules.append(
            ComponentRule(
                id="fuel_air_filter_diesel",
                label=(
                    "Filter Solar Common Rail (Pre/Main), Water Separator & Udara"
                    if is_euro4
                    else "Filter Solar, Water Separator & Filter Udara"
                ),
                part_suggestion="Filter Solar & Water Separator",
                category="FUEL_IGNITION",
                interval_km=km_d,
                interval_days=days_d,
                weibull_beta=2.5 if is_euro4 else 2.2,
                criticality_weight=1.6 if is_euro4 else 1.3,
                keywords=(
                    "filter solar",
                    "saringan solar",
                    "water separator",
                    "pre filter",
                    "sedimenter",
                    "filter udara",
                    "air filter",
                    "fuel filter",
                    "solar / udara",
                ),
                impact_note="Krusial untuk mesin diesel agar air dan sulfur solar tidak merusak injector bertekanan tinggi.",
                oem_spec_note=note_d,
            )
        )

        # Euro 4 EGR & Intake Cleaning (specific to Euro 4 Common Rail diesel)
        if is_euro4:
            rules.append(
                ComponentRule(
                    id="egr_intake_euro4",
                    label="Pembersihan EGR Valve & Intake Manifold (Euro 4)",
                    part_suggestion="Cleaning EGR & Intake",
                    category="ENGINE",
                    interval_km=30000,
                    interval_days=240,
                    weibull_beta=2.1,
                    criticality_weight=1.2,
                    keywords=("egr", "intake", "carbon clean", "dpf", "doc", "check engine", "scv", "suction control"),
                    impact_note="Khusus Diesel Euro 4: kerak jelaga pada katup EGR menurunkan tenaga dan memicu lampu Check Engine.",
                    oem_spec_note="Disarankan pembersihan EGR berkala tiap 30.000 km terutama saat menggunakan BBM B35/B40.",
                )
            )

        # Pre-Euro 4 Timing Belt (e.g. Mitsubishi L300 4D56)
        if oem_spec and oem_spec.has_timing_belt_pre_euro4 and not is_euro4:
            rules.append(
                ComponentRule(
                    id="timing_belt",
                    label="Timing Belt & Tensioner (Mesin 4D56)",
                    part_suggestion="Timing Belt & Tensioner",
                    category="ENGINE",
                    interval_km=60000,
                    interval_days=730,
                    weibull_beta=3.2,
                    criticality_weight=1.9,
                    keywords=("timing belt", "timing", "tensioner", "balancer belt"),
                    impact_note="Sangat kritis pada L300 4D56: timing belt putus dapat menyebabkan kerusakan klep dan piston berat.",
                    oem_spec_note="Ganti 1 set timing belt + balancer belt + tensioner maksimal tiap 60.000 km.",
                )
            )

    # 3. BRAKING SYSTEM (SAFETY CRITICAL)
    if vehicle_class == "PICK_UP":
        km_b, days_b, note_b = apply_override("brakes_light", 22000, 180)
        rules.append(
            ComponentRule(
                id="brakes_light",
                label="Kampas Rem (Cakram/Tromol) & Minyak Rem",
                part_suggestion="Kampas Rem & Minyak Rem",
                category="BRAKE_SAFETY",
                interval_km=km_b,
                interval_days=days_b,
                weibull_beta=2.4,
                criticality_weight=2.0,
                keywords=("kampas rem", "rem", "minyak rem", "cakram", "tromol", "brake", "master rem", "kaliper"),
                impact_note="Komponen keselamatan utama: mencegah jarak pengereman memanjang saat membawa muatan.",
                oem_spec_note=note_b,
            )
        )
    elif is_heavy:
        km_b, days_b, note_b = apply_override("brakes_heavy", 15000, 120)
        rules.append(
            ComponentRule(
                id="brakes_heavy",
                label="Full Air Brake, Air Dryer & Kampas Rem Berat",
                part_suggestion="Kampas Rem & Air Dryer",
                category="BRAKE_SAFETY",
                interval_km=km_b,
                interval_days=days_b,
                weibull_beta=2.6,
                criticality_weight=2.0,
                keywords=("kampas rem", "rem angin", "air brake", "air dryer", "rem", "tromol", "brake", "slack adjuster", "chamber rem"),
                impact_note="Prioritas keselamatan tertinggi untuk truk berat: mencegah kegagalan rem angin di turunan panjang.",
                oem_spec_note=note_b,
            )
        )
    else:
        default_brk_km = 18000 if vehicle_class == "TRUCK_SEDANG" else 20000
        km_b, days_b, note_b = apply_override("brakes_truck", default_brk_km, 150)
        rules.append(
            ComponentRule(
                id="brakes_truck",
                label="Kampas Rem, Tromol & Minyak Rem Truk",
                part_suggestion="Kampas Rem & Tromol",
                category="BRAKE_SAFETY",
                interval_km=km_b,
                interval_days=days_b,
                weibull_beta=2.5,
                criticality_weight=2.0,
                keywords=("kampas rem", "rem", "tromol", "brake", "master rem", "minyak rem", "booster rem", "silinder roda"),
                impact_note="Komponen keselamatan vital untuk angkutan barang beban menengah.",
                oem_spec_note=note_b,
            )
        )

    # 4. CHASSIS GREASING & SUSPENSION (TRUCK CLASSES)
    if vehicle_class != "PICK_UP":
        default_gr_km = 7500 if is_heavy else 10000
        default_gr_days = 60 if is_heavy else 90
        km_g, days_g, note_g = apply_override("chassis_greasing", default_gr_km, default_gr_days)
        rules.append(
            ComponentRule(
                id="chassis_greasing",
                label=(
                    "Greasing Trunnion, Kingpin & Suspensi Berat"
                    if is_heavy
                    else "Greasing Chassis, Kingpin, Bearing & Per Daun"
                ),
                part_suggestion="Greasing Chassis & Bearing",
                category="CHASSIS_TIRES",
                interval_km=km_g,
                interval_days=days_g,
                weibull_beta=2.1,
                criticality_weight=1.3,
                keywords=("greasing", "gemuk", "kingpin", "trunnion", "per daun", "bearing", "suspensi", "chassis", "kopel", "cross joint", "kaki-kaki"),
                impact_note="Mencegah keausan prematur pada kingpin, trunnion, bearing roda, dan patah per daun.",
                oem_spec_note=note_g,
            )
        )

    # 5. TIRES, ROTATION & ALIGNMENT
    km_t, days_t, note_t = apply_override(
        "tires",
        18000 if is_heavy else 20000,
        120 if is_heavy else 180,
    )
    rules.append(
        ComponentRule(
            id="tires",
            label="Ban Heavy Duty, Rotasi & Spooring" if is_heavy else "Ban, Rotasi & Spooring",
            part_suggestion="Servis Ban & Spooring",
            category="CHASSIS_TIRES",
            interval_km=km_t,
            interval_days=days_t,
            weibull_beta=2.0,
            criticality_weight=1.5,
            keywords=("ban", "spooring", "balancing", "velg", "rotasi ban", "tire", "tambal ban", "vulkanisir"),
            impact_note="Mencegah ban pecah di jalan, keausan miring, dan menjaga stabilitas kemudi.",
            oem_spec_note=note_t,
        )
    )

    # 6. COOLING SYSTEM & DRIVE BELTS
    km_c, days_c, note_c = apply_override(
        "radiator_cooling",
        25000 if is_heavy else 30000,
        180 if is_heavy else 240,
    )
    rules.append(
        ComponentRule(
            id="radiator_cooling",
            label=(
                "Radiator, Coolant, Intercooler & Fan Belt"
                if is_heavy
                else "Radiator, Coolant & Fan Belt"
            ),
            part_suggestion="Air Radiator / Fan Belt",
            category="COOLING",
            interval_km=km_c,
            interval_days=days_c,
            weibull_beta=2.2,
            criticality_weight=1.4,
            keywords=("radiator", "coolant", "fan belt", "van belt", "v-belt", "intercooler", "selang radiator", "water pump", "thermostat", "extra fan"),
            impact_note="Mencegah mesin overheat pada perjalanan antarkota, macet panjang, atau tanjakan berat.",
            oem_spec_note=note_c,
        )
    )

    # 7. TRANSMISSION, DIFFERENTIAL & CLUTCH
    default_tr_km = 30000 if is_heavy else (35000 if vehicle_class in ("TRUCK_KECIL", "TRUCK_SEDANG") else 40000)
    km_tr, days_tr, note_tr = apply_override(
        "transmission",
        default_tr_km,
        270 if is_heavy else (300 if vehicle_class != "PICK_UP" else 365),
    )
    rules.append(
        ComponentRule(
            id="transmission",
            label="Oli Transmisi, Gardan & Cek Kopling",
            part_suggestion="Oli Transmisi & Gardan",
            category="DRIVETRAIN",
            interval_km=km_tr,
            interval_days=days_tr,
            weibull_beta=2.3,
            criticality_weight=1.4,
            keywords=("transmisi", "gardan", "kopling", "oli transmisi", "oli gardan", "clutch", "dekrup", "release bearing"),
            impact_note="Menjaga perpindahan gigi mulus, umur roda gigi gardan, dan mencegah selip kopling saat menanjak.",
            oem_spec_note=note_tr,
        )
    )

    # 8. DIESEL INJECTOR / NOZZLE & TURBO (DIESEL TRUCKS)
    if engine_type == "DIESEL" and vehicle_class != "PICK_UP":
        km_inj, days_inj, note_inj = apply_override("diesel_injector", 50000, 365)
        rules.append(
            ComponentRule(
                id="diesel_injector",
                label=(
                    "Kalibrasi Injector Common Rail & Cek Turbo"
                    if is_euro4
                    else "Kalibrasi Nozzle / Bospom & Cek Turbo"
                ),
                part_suggestion="Injector / Nozzle",
                category="FUEL_IGNITION",
                interval_km=km_inj,
                interval_days=days_inj,
                weibull_beta=2.4,
                criticality_weight=1.3,
                keywords=("injector", "injektor", "nozzle", "bospom", "supply pump", "turbo", "kalibrasi"),
                impact_note="Menjaga pola pengabutan bahan bakar diesel tetap presisi, bertenaga, dan minim asap hitam.",
                oem_spec_note=note_inj,
            )
        )

    # 9. SCR / ADBLUE SYSTEM (UD QUESTER / MERCEDES AXOR)
    if oem_spec and "scr_adblue" in oem_spec.extra_components:
        rules.append(
            ComponentRule(
                id="scr_adblue",
                label="Sistem SCR / Filter AdBlue (Euro 4/5)",
                part_suggestion="Filter AdBlue / SCR",
                category="FUEL_IGNITION",
                interval_km=30000,
                interval_days=240,
                weibull_beta=2.1,
                criticality_weight=1.2,
                keywords=("adblue", "scr", "urea", "dosing", "nox"),
                impact_note="Mencegah pembatasan torsi mesin (derate) akibat kristalisasi atau sumbatan pada sistem SCR.",
                oem_spec_note="Wajib gunakan cairan AdBlue murni standar ISO 22241 dan ganti filter dosing berkala.",
            )
        )

    # 10. WINGBOX HYDRAULIC SYSTEM
    if vehicle_class == "WINGBOX":
        rules.append(
            ComponentRule(
                id="wingbox_hydraulic",
                label="Sistem Hidrolik Wingbox, Seal & Engsel Box",
                part_suggestion="Hidrolik Wingbox",
                category="BODY",
                interval_km=20000,
                interval_days=180,
                weibull_beta=2.1,
                criticality_weight=1.2,
                keywords=("hidrolik", "wingbox", "oli hidrolik", "seal hidrolik", "engsel box", "pompa hidrolik", "pto"),
                impact_note="Memastikan mekanisme buka-tutup sayap hidrolik aman, lancar, dan bebas kebocoran oli.",
                oem_spec_note="Periksa level oli hidrolik, selang tekanan tinggi, seal silinder, dan kunci pengaman box.",
            )
        )

    # 11. BATTERY & ELECTRICAL
    is_24v = vehicle_class in ("TRUCK_SEDANG", "TRUCK_BESAR", "WINGBOX")
    rules.append(
        ComponentRule(
            id="battery",
            label="Aki (24V) & Alternator / Kelistrikan" if is_24v else "Aki (12V) & Alternator / Kelistrikan",
            part_suggestion="Aki / Kelistrikan",
            category="ELECTRICAL",
            interval_km=50000 if is_24v else 40000,
            interval_days=365,
            weibull_beta=2.5,
            criticality_weight=1.1,
            keywords=("aki", "accu", "baterai", "kelistrikan", "alternator", "dinamo", "starter", "sekring", "lampu"),
            impact_note="Mencegah armada mogok mendadak akibat aki drop, sel mati, atau pengisian alternator lemah.",
            oem_spec_note="Untuk sistem 24V (2 aki seri), periksa keseimbangan tegangan kedua aki dan air aki rutin."
            if is_24v
            else "Cek tegangan starter & pengisian alternator (13.8V–14.4V).",
        )
    )

    return rules, is_euro4
