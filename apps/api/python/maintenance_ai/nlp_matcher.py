"""
NLP & Semantic Similarity Matcher (TF-IDF + Character N-Gram Cosine Similarity + Synonym Normalization)
Pure Python 3 implementation — zero external dependency overhead, deterministic, <5ms execution.
"""

from __future__ import annotations
import math
import re
from collections import Counter
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

from oem_knowledge import OEM_SPECS, OemModelSpec, ComponentRule


# Indonesian / Automotive typo & synonym normalization dictionary
SYNONYM_MAP: Dict[str, str] = {
    "olie": "oli",
    "oel": "oli",
    "saringan": "filter",
    "grandmax": "gran max",
    "granmax": "gran max",
    "grand max": "gran max",
    "mitsubisi": "mitsubishi",
    "mitshubishi": "mitsubishi",
    "isusu": "isuzu",
    "daihatzu": "daihatsu",
    "mercy": "mercedes",
    "accu": "aki",
    "baterai": "aki",
    "battery": "aki",
    "kampas": "kampas",
    "kanvas": "kampas",
    "kanfas": "kampas",
    "vanbelt": "fan belt",
    "van belt": "fan belt",
    "vbelt": "fan belt",
    "v-belt": "fan belt",
    "fanbelt": "fan belt",
    "injektor": "injector",
    "nosel": "nozzle",
    "nozel": "nozzle",
    "tuneup": "tune up",
    "tune-up": "tune up",
    "airdryer": "air dryer",
    "waterseparator": "water separator",
    "sporing": "spooring",
    "balansing": "balancing",
    "gemuk": "greasing",
    "gris": "greasing",
    "lohan": "ranger",
}


def normalize_text(text: str) -> str:
    s = (text or "").lower().strip()
    s = re.sub(r"[^a-z0-9\s\-/\.]", " ", s)
    for src, dst in SYNONYM_MAP.items():
        s = re.sub(rf"\b{re.escape(src)}\b", dst, s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def extract_features(text: str) -> Counter:
    """
    Combines word unigrams, word bigrams, and character 3-grams
    so typos (e.g., 'kantr' vs 'canter', 'injektr' vs 'injector') still match strongly.
    """
    norm = normalize_text(text)
    if not norm:
        return Counter()
    tokens = re.findall(r"[a-z0-9]+", norm)
    feats: Counter = Counter()

    for tok in tokens:
        feats[f"w:{tok}"] += 2.0
        # Character 3-grams for fuzzy tolerance
        if len(tok) >= 3:
            for i in range(len(tok) - 2):
                feats[f"c:{tok[i:i+3]}"] += 0.45

    for i in range(len(tokens) - 1):
        feats[f"b:{tokens[i]}_{tokens[i+1]}"] += 2.5

    return feats


def cosine_similarity(a: Counter, b: Counter) -> float:
    if not a or not b:
        return 0.0
    common = set(a.keys()) & set(b.keys())
    if not common:
        return 0.0
    dot = sum(a[k] * b[k] for k in common)
    norm_a = math.sqrt(sum(v * v for v in a.values()))
    norm_b = math.sqrt(sum(v * v for v in b.values()))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def match_oem_spec(
    brand: Optional[str],
    model: Optional[str],
    vehicle_type: Optional[str],
    engine_type: Optional[str],
) -> Tuple[Optional[OemModelSpec], float]:
    """
    Matches a vehicle's (brand, model, vehicleType, engineType) to the closest
    OEM specification using exact alias detection + TF-IDF/n-gram cosine similarity.
    Returns (spec_or_None, confidence 0..1).
    """
    raw_query = " ".join(x for x in [brand or "", model or "", vehicle_type or ""] if x).strip()
    norm_query = normalize_text(raw_query)
    if not norm_query:
        return None, 0.0

    norm_brand = normalize_text(brand or "")
    norm_model = normalize_text(model or "")
    query_feats = extract_features(norm_query)

    best_spec: Optional[OemModelSpec] = None
    best_score = 0.0

    for spec in OEM_SPECS:
        score = 0.0
        spec_brand_norm = normalize_text(spec.brand)

        # 1. Exact alias hit in model or combined string
        alias_hit = False
        for alias in spec.aliases:
            alias_norm = normalize_text(alias)
            if not alias_norm:
                continue
            if re.search(rf"\b{re.escape(alias_norm)}\b", norm_query):
                alias_hit = True
                score = max(score, 0.78)
                break
            if alias_norm in norm_model and len(alias_norm) >= 4:
                alias_hit = True
                score = max(score, 0.72)

        # 2. Brand agreement boost / mismatch penalty
        brand_match = bool(norm_brand and (spec_brand_norm in norm_brand or norm_brand in spec_brand_norm))
        if brand_match:
            score += 0.16 if alias_hit else 0.12
        elif norm_brand and alias_hit:
            # e.g., Toyota Dyna vs Hino Dutro if user entered Toyota + Dutro
            score -= 0.08

        # 3. Character + word n-gram cosine similarity against full OEM descriptor
        spec_doc = f"{spec.brand} {spec.model_name} {' '.join(spec.aliases[:6])}"
        sim = cosine_similarity(query_feats, extract_features(spec_doc))
        score = max(score, sim * (1.15 if brand_match else 0.9))

        # 4. Engine type compatibility check
        if engine_type and engine_type in spec.supported_engines:
            score += 0.05
        elif engine_type and engine_type not in spec.supported_engines:
            score -= 0.12

        if score > best_score:
            best_score = score
            best_spec = spec

    confidence = round(min(0.99, max(0.0, best_score)), 2)
    if confidence < 0.42:
        return None, confidence
    return best_spec, confidence


def score_service_against_rule(service_log: dict, rule: ComponentRule) -> Tuple[float, str]:
    """
    Semantically scores whether a historical service log corresponds to a maintenance ComponentRule.
    Returns (confidence 0..1, action_type: 'GANTI' | 'PERBAIKI' | 'NONE').
    """
    parts = service_log.get("replacedParts") or []
    desc = service_log.get("description") or ""

    parts_texts: List[Tuple[str, str]] = []
    for p in parts:
        if isinstance(p, dict):
            name = str(p.get("name") or "").strip()
            action = "PERBAIKI" if str(p.get("action") or "").upper() == "PERBAIKI" else "GANTI"
            if name:
                parts_texts.append((name, action))

    combined_parts = " ".join(name for name, _ in parts_texts)
    norm_combined = normalize_text(f"{combined_parts} {desc}")
    if not norm_combined:
        return 0.0, "NONE"

    # 1. Direct normalized keyword match (highest precision)
    best_kw_score = 0.0
    matched_action = "GANTI"

    # First check structured replacedParts specifically
    for part_name, action in parts_texts:
        norm_part = normalize_text(part_name)
        for kw in rule.keywords:
            norm_kw = normalize_text(kw)
            if norm_kw and (norm_kw in norm_part or norm_part in norm_kw):
                best_kw_score = max(best_kw_score, 0.96)
                matched_action = action
                break

    # Then check full combined text
    if best_kw_score < 0.9:
        for kw in rule.keywords:
            norm_kw = normalize_text(kw)
            if not norm_kw:
                continue
            if re.search(rf"\b{re.escape(norm_kw)}\b", norm_combined):
                best_kw_score = max(best_kw_score, 0.90)
                if "perbaiki" in norm_combined or "stel" in norm_combined or "cek " in norm_combined:
                    if "ganti" not in norm_combined:
                        matched_action = "PERBAIKI"
                break
            if len(norm_kw) >= 5 and norm_kw in norm_combined:
                best_kw_score = max(best_kw_score, 0.84)

    if best_kw_score >= 0.80:
        return best_kw_score, matched_action

    # 2. Fallback: TF-IDF / Character N-Gram Cosine Similarity for typos & unstructured notes
    rule_doc = f"{rule.label} {rule.part_suggestion} {' '.join(rule.keywords)}"
    sim = cosine_similarity(extract_features(norm_combined), extract_features(rule_doc))
    if sim >= 0.34:
        action = "PERBAIKI" if ("perbaiki" in norm_combined and "ganti" not in norm_combined) else "GANTI"
        return round(min(0.82, sim * 1.4), 2), action

    return 0.0, "NONE"
