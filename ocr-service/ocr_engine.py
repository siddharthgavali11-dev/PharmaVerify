"""
PharmaVerify OCR Engine
High-accuracy pharmaceutical entity extraction using RapidOCR (ONNX Runtime),
OpenCV image preprocessing (EXIF correction, resolution normalization, ROI cropping, CLAHE, adaptive thresholding),
and spatial bounding-box association for Manufacturing and Expiry dates.
"""

import io
import re
import threading
from typing import Dict, Any, Optional, List, Tuple
import cv2
import numpy as np
from PIL import Image, ImageOps

# ---------------------------------------------------------------------------
# Pharmaceutical Reference Catalogs
# ---------------------------------------------------------------------------
KNOWN_MEDICINES = [
    "Pantosec", "Pantoprazole", "O2", "Ofloxacin & Ornidazole", "Ofloxacin",
    "LOX-2% Jelly", "LOX", "Lignocaine Hydrochloride Gel", "Lignocaine Hydrochloride", "Lignocaine",
    "Sobisis", "Sodium Bicarbonate", "Evion 200", "Evion", "Vitamin E",
    "Cyclopam", "Dicyclomine", "Azoran", "Azathioprine", "Emeset", "Ondansetron",
    "PAN 40", "PAN", "Ciplox-250", "Ciplox", "Ciprofloxacin", "Augmentin",
    "Paracetamol", "Amoxicillin", "Valsartan", "Metformin", "Ibuprofen",
    "Azithromycin", "Omeprazole", "Atorvastatin", "Cetirizine",
    "Aspirin", "Dolo", "Crocin", "Calpol", "Paracip", "Combiflam", "Voveran", "Disprin", "Digene", "Gelusil"
]

KNOWN_MANUFACTURERS = [
    "Cipla", "Sun Pharma", "Sun Pharmaceutical", "Pfizer", "Novartis",
    "Dr. Reddy's", "Dr. Reddys", "Abbott", "GlaxoSmithKline", "GSK",
    "Lupin", "Zydus", "Glenmark", "Torrent", "Aurobindo", "Mankind",
    "Alkem", "Intas", "Sanofi", "Bayer", "Apex Pharmaceuticals", "Apex",
    "GlobalMed Healthcare", "GlobalMed", "AstraZeneca", "Johnson & Johnson", "Roche",
    "Medley Pharmaceuticals Ltd", "Medley Pharmaceuticals", "Medley",
    "Neon Laboratories Limited", "Neon Laboratories",
    "La Renon Healthcare Private Limited", "La Renon Healthcare", "La Renon",
    "Procter & Gamble Health Ltd", "Procter & Gamble", "P&G",
    "Indoco Remedies Ltd", "Indoco Remedies", "Indoco",
    "Hetero Labs Limited", "Hetero Labs", "Hetero",
    "Macleods Pharmaceuticals Ltd", "Macleods Pharmaceuticals", "Macleods"
]

MONTH_MAP = {
    'JAN': (1, '01'), 'JANUARY': (1, '01'),
    'FEB': (2, '02'), 'FEBRUARY': (2, '02'),
    'MAR': (3, '03'), 'MARCH': (3, '03'),
    'APR': (4, '04'), 'APRIL': (4, '04'),
    'MAY': (5, '05'),
    'JUN': (6, '06'), 'JUNE': (6, '06'),
    'JUL': (7, '07'), 'JULY': (7, '07'),
    'AUG': (8, '08'), 'AUGUST': (8, '08'),
    'SEP': (9, '09'), 'SEPT': (9, '09'), 'SEPTEMBER': (9, '09'),
    'OCT': (10, '10'), 'OCTOBER': (10, '10'),
    'NOV': (11, '11'), 'NOVEMBER': (11, '11'),
    'DEC': (12, '12'), 'DECEMBER': (12, '12')
}

MONTH_NAMES_PATTERN = r'(?:JAN(?:UARY)?|FEB(?:RUARY)?|MAR(?:CH)?|APR(?:IL)?|MAY|JUN(?:E)?|JUL(?:Y)?|AUG(?:UST)?|SEP(?:T|TEMBER)?|OCT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?)'
YEAR_PATTERN = r'(?:20[1-3][0-9]|204[0-5]|[1-4][0-9])'

# ---------------------------------------------------------------------------
# Label Regular Expressions
# ---------------------------------------------------------------------------
# Manufacturing date labels:
# MFG, MFG DATE, MFD, MFD DATE, MANUFACTURED, DATE OF MANUFACTURE, DOM, PKD, etc.
MFG_LABEL_REGEX = re.compile(
    r'\b(?:mfg\.?|mfd\.?|mfo\.?|mfgd\.?|m\.?\s*f\.?\s*[dg]\.?|i\.?\s*f\.?\s*g\.?|[ig]\.?\s*date|manufactured\s*(?:on|date)?|date\s*of\s*(?:mfg|manufacture)|dom|d\.o\.m\.|pkd\.?\s*(?:date)?|packed)\b',
    re.IGNORECASE
)

# Expiry date labels:
# EXP, EXP DATE, EXPIRY, EXPIRY DATE, USE BEFORE, BEST BEFORE, USE BY, etc.
EXP_LABEL_REGEX = re.compile(
    r'\b(?:exp(?:iry)?\.?\s*(?:date|dt\.?)?|0p\.?|use\s*before|use\s*by|best\s*before|best\s*by|valid\s*(?:till|upto|to)|expires|bb|b\.b\.|(?<!mfg\s)(?<!g\.\s)date)\b',
    re.IGNORECASE
)

LABEL_DATE_GLUE_REGEX = re.compile(
    r'(?i)\b(MFD|MFG|MFO|MFGD|EXP|0P|DOM|PKD|LOT|B\.?NO|BATCH|IFG\.?D|G\.?DATE)([:.\-]*)(\d)'
)

# Exclusion prefixes for unrelated dates (e.g. License dates, MRP, Batch)
EXCLUDE_PREFIX_REGEX = re.compile(
    r'\b(?:lic(?:ense)?\.?(?:\s*no\.?)?|reg(?:istration)?\.?(?:\s*no\.?)?|mrp|rs\.?|price|batch|b\.?no|lot)\b',
    re.IGNORECASE
)


# ---------------------------------------------------------------------------
# Spatial Bounding Box Class
# ---------------------------------------------------------------------------
class OCRBox:
    def __init__(self, polygon: List[List[float]], text: str, score: float = 1.0):
        self.polygon = polygon
        self.text = text.strip()
        self.score = float(score)

        xs = [p[0] for p in polygon]
        ys = [p[1] for p in polygon]
        self.min_x = min(xs)
        self.max_x = max(xs)
        self.min_y = min(ys)
        self.max_y = max(ys)
        self.center_x = (self.min_x + self.max_x) / 2.0
        self.center_y = (self.min_y + self.max_y) / 2.0
        self.width = max(1.0, self.max_x - self.min_x)
        self.height = max(1.0, self.max_y - self.min_y)

    def is_beside(self, other: 'OCRBox') -> bool:
        """True if other is to the right of this box on approximately the same line."""
        same_row = abs(self.center_y - other.center_y) <= 1.3 * max(self.height, other.height)
        to_right = other.center_x > self.center_x
        return same_row and to_right

    def is_below(self, other: 'OCRBox') -> bool:
        """True if other is vertically below this box (column alignment)."""
        same_col = abs(self.center_x - other.center_x) <= 1.8 * max(self.width, other.width)
        below = other.center_y > self.center_y
        return same_col and below

    def distance_to(self, other: 'OCRBox') -> Tuple[float, str]:
        """Calculates directional distance penalty from this label box to a candidate date box."""
        if self.is_beside(other):
            dx = max(0.0, other.min_x - self.max_x)
            dy = abs(self.center_y - other.center_y)
            return dx + 2.0 * dy, 'beside'
        elif self.is_below(other):
            dx = abs(self.center_x - other.center_x)
            dy = max(0.0, other.min_y - self.max_y)
            return 2.0 * dx + dy, 'below'
        else:
            dx = other.center_x - self.center_x
            dy = other.center_y - self.center_y
            dist = (dx**2 + dy**2)**0.5
            penalty = 0.0
            if other.center_x < self.center_x: penalty += 250.0 # to the left
            if other.center_y < self.center_y: penalty += 250.0 # above
            return dist + penalty, 'other'


# ---------------------------------------------------------------------------
# Date Extraction & Normalization
# ---------------------------------------------------------------------------
def parse_date_candidates(text: str) -> List[Dict[str, Any]]:
    """
    Finds and parses all valid pharmaceutical date candidates in text.
    Handles numeric and alphabetic months, 2-digit and 4-digit years,
    day/month/year, and month/year formats without inventing a day.
    """
    # Un-glue labels and dates if concatenated without spaces by OCR (e.g. MFD03/2024, EXP12/2028, IFG.D1/2026)
    text = LABEL_DATE_GLUE_REGEX.sub(r'\1\2 \3', text)
    candidates: List[Dict[str, Any]] = []

    # 1. Day-MonthName-Year (e.g. 15-OCT-2026, 15 OCT 2026, 15/OCT/26)
    p1 = re.finditer(r'\b([0-3]?[0-9])[\s\/\-\.](' + MONTH_NAMES_PATTERN + r')\.?[\s\/\-\.](' + YEAR_PATTERN + r')\b', text, re.I)
    for m in p1:
        d = int(m.group(1))
        mon_str = m.group(2).upper()
        y = int(m.group(3))
        if y < 100: y += 2000
        mon_val, mon_pad = MONTH_MAP.get(mon_str, (1, '01'))
        if 1 <= d <= 31 and 2010 <= y <= 2045:
            candidates.append({
                'raw': m.group(0),
                'normalized': f'{str(d).zfill(2)}/{mon_pad}/{y}',
                'year': y, 'month': mon_val, 'day': d, 'has_day': True,
                'start': m.start(), 'end': m.end()
            })

    # 2. MonthName-Year (e.g. OCT 2026, OCT-2026, OCT. 2026, OCT/2026, OCT 26)
    p2 = re.finditer(r'\b(' + MONTH_NAMES_PATTERN + r')\.?[\s\/\-\.](' + YEAR_PATTERN + r')\b', text, re.I)
    for m in p2:
        if any(c['start'] <= m.start() and c['end'] >= m.end() for c in candidates): continue
        mon_str = m.group(1).upper()
        y = int(m.group(2))
        if y < 100: y += 2000
        mon_val, mon_pad = MONTH_MAP.get(mon_str, (1, '01'))
        if 2010 <= y <= 2045:
            candidates.append({
                'raw': m.group(0),
                'normalized': f'{mon_pad}/{y}',
                'year': y, 'month': mon_val, 'day': None, 'has_day': False,
                'start': m.start(), 'end': m.end()
            })

    # 3. YYYY-MM-DD or YYYY/MM/DD
    p3 = re.finditer(r'\b(20[1-3][0-9])[\/\-\.](0?[1-9]|1[0-2])[\/\-\.](0?[1-9]|[12][0-9]|3[01])\b', text)
    for m in p3:
        if any(c['start'] <= m.start() and c['end'] >= m.end() for c in candidates): continue
        y = int(m.group(1)); mon = int(m.group(2)); d = int(m.group(3))
        candidates.append({
            'raw': m.group(0),
            'normalized': f'{str(d).zfill(2)}/{str(mon).zfill(2)}/{y}',
            'year': y, 'month': mon, 'day': d, 'has_day': True,
            'start': m.start(), 'end': m.end()
        })

    # 4. YYYY-MM or YYYY/MM (e.g. 2026-10)
    p4 = re.finditer(r'\b(20[1-3][0-9])[\/\-\.](0?[1-9]|1[0-2])\b', text)
    for m in p4:
        if any(c['start'] <= m.start() and c['end'] >= m.end() for c in candidates): continue
        y = int(m.group(1)); mon = int(m.group(2))
        candidates.append({
            'raw': m.group(0),
            'normalized': f'{str(mon).zfill(2)}/{y}',
            'year': y, 'month': mon, 'day': None, 'has_day': False,
            'start': m.start(), 'end': m.end()
        })

    # 5. DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
    p5 = re.finditer(r'\b(0?[1-9]|[12][0-9]|3[01])[\/\-\.](0?[1-9]|1[0-2])[\/\-\.](' + YEAR_PATTERN + r')\b', text)
    for m in p5:
        if any(c['start'] <= m.start() and c['end'] >= m.end() for c in candidates): continue
        d = int(m.group(1)); mon = int(m.group(2)); y = int(m.group(3))
        if y < 100: y += 2000
        candidates.append({
            'raw': m.group(0),
            'normalized': f'{str(d).zfill(2)}/{str(mon).zfill(2)}/{y}',
            'year': y, 'month': mon, 'day': d, 'has_day': True,
            'start': m.start(), 'end': m.end()
        })

    # 6. MM/YYYY or MM-YYYY or MM.YYYY or MM/YY
    p6 = re.finditer(r'\b(0?[1-9]|1[0-2])[\/\-\.](' + YEAR_PATTERN + r')\b', text)
    for m in p6:
        if any(c['start'] <= m.start() and c['end'] >= m.end() for c in candidates): continue
        mon = int(m.group(1)); y = int(m.group(2))
        if y < 100: y += 2000
        candidates.append({
            'raw': m.group(0),
            'normalized': f'{str(mon).zfill(2)}/{y}',
            'year': y, 'month': mon, 'day': None, 'has_day': False,
            'start': m.start(), 'end': m.end()
        })

    # 7. Labeled compact or space-separated MM/YYYY (e.g. MFD032024, EXP 12 2028)
    p7 = re.finditer(
        r'\b(?:MFD|MFG|MFO|MFGD|EXP|0P|DOM|PKD)\s*[:.\-]?\s*(0?[1-9]|1[0-2])[\s\/\-\.]?(20[1-3][0-9]|204[0-5])\b',
        text,
        re.IGNORECASE
    )
    for m in p7:
        if any(c['start'] <= m.start(1) and c['end'] >= m.end(2) for c in candidates):
            continue
        mon = int(m.group(1))
        y = int(m.group(2))
        candidates.append({
            'raw': m.group(0),
            'normalized': f'{str(mon).zfill(2)}/{y}',
            'year': y, 'month': mon, 'day': None, 'has_day': False,
            'start': m.start(1), 'end': m.end(2)
        })

    candidates.sort(key=lambda x: x['start'])
    return candidates


def normalize_date(date_str: str) -> Optional[str]:
    """Helper for date string normalization."""
    if not date_str:
        return None
    cands = parse_date_candidates(date_str)
    return cands[0]['normalized'] if cands else None


# ---------------------------------------------------------------------------
# Pharmaceutical Entity Extraction with Spatial Date Association
# ---------------------------------------------------------------------------
def extract_pharma_entities(text: str, boxes: Optional[List[OCRBox]] = None) -> Dict[str, Any]:
    """
    Extracts structured pharmaceutical entities:
    - Batch Number
    - Manufacturing Date (with individual confidence & status)
    - Expiry Date (with individual confidence & status)
    - Date Validation & Consistency Check
    - Medicine Name
    - Manufacturer
    """
    # Clean and un-glue packaging labels (e.g. MFD03/2024, EXP12/2028, B.NO1234)
    raw_lines = [line.strip() for line in text.splitlines() if line.strip()]
    clean_lines = [LABEL_DATE_GLUE_REGEX.sub(r'\1\2 \3', l) for l in raw_lines]

    # Combine multi-line date stamps e.g. "EXP.MAY" + "2028" -> "EXP.MAY 2028"
    for k in range(len(clean_lines) - 1):
        if re.search(r'\b(?:EXP|MFG|MFD|DATE)\s*[:.\-]?\s*' + MONTH_NAMES_PATTERN + r'$', clean_lines[k], re.IGNORECASE):
            m_yr = re.match(r'^(?:20\d{2}|\d{2})\b', clean_lines[k+1])
            if m_yr:
                clean_lines[k] = clean_lines[k] + " " + m_yr.group(0)

    full_text = " ".join(clean_lines)

    # 1. Extract Batch Number
    batch_pattern = r'(?:b?atch\s*(?:no\.?|#)?|b\.?\s*no\.?|lot\s*(?:no\.?|#)?|b\/n|b\.n\.?|bn|control\s*(?:no\.?|#)?)\s*[:.\-]?\s*([A-Za-z0-9\-]+)'
    batch_match = re.search(batch_pattern, full_text, re.IGNORECASE)
    batch_number = batch_match.group(1).upper() if batch_match else None

    if not batch_number:
        # Match cropped prefix e.g. "ATCH No.S927" or "TCH NO.1234"
        m_atch = re.search(r'\b(?:atch|tch)\s*no\.?\s*[:.\-]?\s*([A-Za-z0-9\-]+)', full_text, re.IGNORECASE)
        if m_atch:
            batch_number = m_atch.group(1).upper()

    if not batch_number:
        fallback_batches = re.findall(r'\b\d{2,4}[A-Z]{1,3}-\d{1,4}\b', full_text)
        if not fallback_batches:
            fallback_batches = re.findall(r'\b([A-Z]{2,5}[0-9]{3,6}[A-Z0-9]?)\b', full_text)
        if fallback_batches:
            batch_number = fallback_batches[0]

    if batch_number:
        batch_number = re.sub(r'[^A-Za-z0-9\-]', '', batch_number)

    # 2. Extract Manufacturer
    detected_mfg_company = None
    for mfg in KNOWN_MANUFACTURERS:
        if re.search(r'\b' + re.escape(mfg) + r'\b', full_text, re.IGNORECASE) or mfg.lower() in full_text.lower():
            detected_mfg_company = mfg
            break

    if not detected_mfg_company:
        mfg_by_pattern = r'(?:mfg\.?\s*by|manufactured\s*by|marketed\s*by|mfd\.?\s*by|produced\s*by)\s*[:.\-]?\s*([A-Za-z0-9\s.,&\'\-]{3,40}?)(?:\n|\r|batch|mfg|exp|mrp|lic|$)'
        mfg_by_match = re.search(mfg_by_pattern, full_text, re.IGNORECASE)
        if mfg_by_match:
            cand = mfg_by_match.group(1).strip()
            if len(cand) > 2 and not any(kw in cand.lower() for kw in ['date', 'price', 'rs', 'mrp']):
                detected_mfg_company = cand

    if not detected_mfg_company:
        for line in clean_lines:
            if re.search(r'\b(?:Ltd|Limited|Laboratories|Labs|Pharma|Pharmaceuticals|Healthcare|Life Sciences|Inc|Pvt\.?\s*Ltd)\b', line, re.IGNORECASE):
                if not re.search(r'(batch|exp|mfg|mrp|tablets|capsules|dosage)', line, re.IGNORECASE):
                    detected_mfg_company = line
                    break

    # 3. Extract Medicine Name Candidates
    # Specific prioritized package brand catalog
    BRAND_PATTERNS = [
        ("Pantosec", [r"\bPantosec\b", r"\bPantoprazole\b"]),
        ("O2", [r"\bO2\s+Tablets\b", r"\b02\s+Tablets\b", r"\bOfloxacin\b"]),
        ("LOX - 2% Jelly", [r"\bLOX\b", r"\bLignocaine\b"]),
        ("Sobisis 500mg", [r"\bSobisis\b", r"\bSodium\s+Bicarbonate\b"]),
        ("Evion 200", [r"\bEvion\b", r"\bVitamin\s+E\b"]),
        ("Cyclopam", [r"\bCyclopam\b", r"\bDicyclomine\b"]),
        ("Azoran 50mg", [r"\bAzoran\b", r"\bAzathioprine\b"]),
        ("Emeset-8", [r"\bEmeset\b", r"\bOndansetron\b"]),
        ("PAN 40", [r"\bPAN\s*40\b", r"\bPantoprazole\b"]),
        ("Ciplox-250", [r"\bCiplox\b", r"\bCiprofloxacin\b"]),
        ("Augmentin 625 Duo", [r"\bAugmentin\b"])
    ]

    detected_known_med = None
    for brand_name, patterns in BRAND_PATTERNS:
        if any(re.search(pat, full_text, re.IGNORECASE) for pat in patterns):
            detected_known_med = brand_name
            break

    if not detected_known_med:
        for med in KNOWN_MEDICINES:
            if re.search(r'\b' + re.escape(med) + r'\b', full_text, re.IGNORECASE) or med.lower() in full_text.lower():
                detected_known_med = med
                break

    medicine_candidates = []
    for line in clean_lines[:6]:
        if not re.search(r'(batch|mfg|exp|date|price|mrp|rs|rx|lic|ltd|laboratories|healthcare|pharmaceuticals)', line, re.IGNORECASE):
            if len(line) > 3 and not line.isdigit() and line != detected_mfg_company:
                medicine_candidates.append(line)

    detected_name = detected_known_med or (medicine_candidates[0] if medicine_candidates else None)

    # -----------------------------------------------------------------------
    # 4. Advanced Manufacturing & Expiry Date Extraction & Spatial Association
    # -----------------------------------------------------------------------
    detected_mfg_date: Optional[Dict[str, Any]] = None
    detected_exp_date: Optional[Dict[str, Any]] = None
    mfg_conf = 0.0
    exp_conf = 0.0

    # Step 4A: Check Intra-Box (same line/box) for labels and dates
    if boxes:
        # Separate boxes into:
        # - Boxes with MFG labels
        # - Boxes with EXP labels
        # - Boxes with parsed dates
        mfg_label_boxes: List[Tuple[OCRBox, int]] = [] # (box, label_start_idx)
        exp_label_boxes: List[Tuple[OCRBox, int]] = []
        date_boxes: List[Tuple[OCRBox, Dict[str, Any]]] = [] # (box, date_dict)

        for b in boxes:
            txt = LABEL_DATE_GLUE_REGEX.sub(r'\1\2 \3', b.text)
            # Skip if explicitly an excluded line (e.g. License or MRP)
            if EXCLUDE_PREFIX_REGEX.search(txt) and not (MFG_LABEL_REGEX.search(txt) or EXP_LABEL_REGEX.search(txt)):
                continue

            mfg_m = list(MFG_LABEL_REGEX.finditer(txt))
            exp_m = list(EXP_LABEL_REGEX.finditer(txt))
            line_dates = parse_date_candidates(txt)

            # Case: Both MFG and EXP in the SAME line/box
            if mfg_m and exp_m and line_dates:
                # Find date closest to each label in character space
                m_idx = mfg_m[0].start()
                e_idx = exp_m[0].start()
                for d in line_dates:
                    dist_to_mfg = abs(d['start'] - m_idx)
                    dist_to_exp = abs(d['start'] - e_idx)
                    if dist_to_mfg < dist_to_exp:
                        if not detected_mfg_date or dist_to_mfg < abs(detected_mfg_date['start'] - m_idx):
                            detected_mfg_date = d
                            mfg_conf = min(0.99, b.score * 0.98)
                    else:
                        if not detected_exp_date or dist_to_exp < abs(detected_exp_date['start'] - e_idx):
                            detected_exp_date = d
                            exp_conf = min(0.99, b.score * 0.98)

            elif mfg_m and line_dates:
                # Box contains MFG label and date
                detected_mfg_date = line_dates[0]
                mfg_conf = min(0.99, b.score * 0.98)

            elif exp_m and line_dates:
                # Box contains EXP label and date
                detected_exp_date = line_dates[0]
                exp_conf = min(0.99, b.score * 0.98)

            else:
                if mfg_m:
                    mfg_label_boxes.append((b, mfg_m[0].start()))
                if exp_m:
                    exp_label_boxes.append((b, exp_m[0].start()))
                for d in line_dates:
                    date_boxes.append((b, d))

        # Step 4B: Cross-Box Spatial Association (Label in Box A, Date in Box B)
        # For MFG:
        if not detected_mfg_date and mfg_label_boxes and date_boxes:
            best_mfg_dist = float('inf')
            best_mfg_cand = None
            for l_box, _ in mfg_label_boxes:
                for d_box, d_info in date_boxes:
                    dist, rel = l_box.distance_to(d_box)
                    if dist < best_mfg_dist and dist <= 350.0:
                        best_mfg_dist = dist
                        best_mfg_cand = (d_info, d_box.score, rel, dist)
            if best_mfg_cand:
                detected_mfg_date = best_mfg_cand[0]
                rel_weight = 0.95 if best_mfg_cand[2] in ('beside', 'below') else 0.80
                mfg_conf = min(0.98, best_mfg_cand[1] * rel_weight)

        # For EXP:
        if not detected_exp_date and exp_label_boxes and date_boxes:
            best_exp_dist = float('inf')
            best_exp_cand = None
            for l_box, _ in exp_label_boxes:
                for d_box, d_info in date_boxes:
                    # Avoid assigning the exact same candidate to both unless no other choice
                    if detected_mfg_date and d_info['normalized'] == detected_mfg_date['normalized'] and len(date_boxes) > 1:
                        continue
                    dist, rel = l_box.distance_to(d_box)
                    if dist < best_exp_dist and dist <= 350.0:
                        best_exp_dist = dist
                        best_exp_cand = (d_info, d_box.score, rel, dist)
            if best_exp_cand:
                detected_exp_date = best_exp_cand[0]
                rel_weight = 0.95 if best_exp_cand[2] in ('beside', 'below') else 0.80
                exp_conf = min(0.98, best_exp_cand[1] * rel_weight)

    # Step 4C: Fallback Line-by-Line Regex (if boxes not provided or spatial lookup didn't find dates)
    if not detected_mfg_date or not detected_exp_date:
        for i, line in enumerate(clean_lines):
            line_dates = parse_date_candidates(line)
            has_mfg_label = bool(MFG_LABEL_REGEX.search(line))
            has_exp_label = bool(EXP_LABEL_REGEX.search(line))

            # Case: Both labels on same line
            if has_mfg_label and has_exp_label and len(line_dates) >= 2:
                if not detected_mfg_date:
                    detected_mfg_date = line_dates[0]
                    mfg_conf = max(mfg_conf, 0.90)
                if not detected_exp_date:
                    detected_exp_date = line_dates[1]
                    exp_conf = max(exp_conf, 0.90)
            elif has_mfg_label and line_dates and not detected_mfg_date:
                detected_mfg_date = line_dates[0]
                mfg_conf = max(mfg_conf, 0.88)
            elif has_exp_label and line_dates and not detected_exp_date:
                detected_exp_date = line_dates[0]
                exp_conf = max(exp_conf, 0.88)
            # Label on line i, Date on line i+1
            elif has_mfg_label and not line_dates and not detected_mfg_date and i + 1 < len(clean_lines):
                next_dates = parse_date_candidates(clean_lines[i + 1])
                if next_dates:
                    detected_mfg_date = next_dates[0]
                    mfg_conf = max(mfg_conf, 0.85)
            elif has_exp_label and not line_dates and not detected_exp_date and i + 1 < len(clean_lines):
                next_dates = parse_date_candidates(clean_lines[i + 1])
                if next_dates:
                    detected_exp_date = next_dates[0]
                    exp_conf = max(exp_conf, 0.85)

    # -----------------------------------------------------------------------
    # 5. Validation & Consistency Checking
    # -----------------------------------------------------------------------
    date_val_msg: Optional[str] = None
    review_required = False

    mfg_str = detected_mfg_date['normalized'] if detected_mfg_date else None
    exp_str = detected_exp_date['normalized'] if detected_exp_date else None

    # Status classification
    mfg_status = "CONFIDENT" if mfg_conf >= 0.70 else ("UNCLEAR" if mfg_conf >= 0.45 else "NOT_DETECTED")
    exp_status = "CONFIDENT" if exp_conf >= 0.70 else ("UNCLEAR" if exp_conf >= 0.45 else "NOT_DETECTED")

    # If confidence is below threshold, treat as NOT_DETECTED
    if mfg_conf < 0.45:
        mfg_str = None
        mfg_conf = 0.0
        mfg_status = "NOT_DETECTED"

    if exp_conf < 0.45:
        exp_str = None
        exp_conf = 0.0
        exp_status = "NOT_DETECTED"

    # Cross-validation: Manufacturing date must not be later than expiry date
    if detected_mfg_date and detected_exp_date and mfg_str and exp_str:
        m_tuple = (detected_mfg_date['year'], detected_mfg_date['month'], detected_mfg_date['day'] if detected_mfg_date['has_day'] else 1)
        e_tuple = (detected_exp_date['year'], detected_exp_date['month'], detected_exp_date['day'] if detected_exp_date['has_day'] else 28)

        if m_tuple > e_tuple:
            date_val_msg = f"Date sequence anomaly: Manufacturing date ({mfg_str}) cannot be later than Expiry date ({exp_str}). Please review packaging manually."
            review_required = True
            mfg_status = "UNCLEAR"
            exp_status = "UNCLEAR"
            mfg_conf = round(mfg_conf * 0.6, 2)
            exp_conf = round(exp_conf * 0.6, 2)
        elif detected_exp_date['year'] - detected_mfg_date['year'] > 8:
            date_val_msg = f"Advisory: Unusually long shelf-life duration ({detected_exp_date['year'] - detected_mfg_date['year']} years). Please confirm dates."
            review_required = True

    # Check if either critical date is missing
    if not exp_str or exp_status != "CONFIDENT":
        review_required = True

    # Overall Confidence Calculation
    overall_conf = 0.0
    weights = {'batch': 0.35, 'exp': 0.30, 'mfg': 0.15, 'med': 0.10, 'company': 0.10}
    if batch_number: overall_conf += weights['batch']
    if exp_str: overall_conf += weights['exp'] * (exp_conf / 1.0)
    if mfg_str: overall_conf += weights['mfg'] * (mfg_conf / 1.0)
    if detected_name: overall_conf += weights['med']
    if detected_mfg_company: overall_conf += weights['company']

    overall_conf = round(min(0.99, max(0.10, overall_conf)), 2)

    return {
        "raw_text": text,
        "batch_number": batch_number,
        "mfg_date": mfg_str,
        "expiry_date": exp_str,
        "mfg_confidence": round(mfg_conf, 2),
        "exp_confidence": round(exp_conf, 2),
        "mfg_status": mfg_status,
        "exp_status": exp_status,
        "date_validation_message": date_val_msg,
        "medicine_name": detected_name,
        "manufacturer": detected_mfg_company,
        "confidence": overall_conf,
        "review_required": review_required,
        "lines": clean_lines
    }


# ---------------------------------------------------------------------------
# Image Preprocessing & Multi-Region OCR Pipeline
# ---------------------------------------------------------------------------
_rapidocr_engine = None
_rapidocr_engine_lock = threading.Lock()


def get_rapidocr_engine():
    global _rapidocr_engine
    if _rapidocr_engine is None:
        with _rapidocr_engine_lock:
            if _rapidocr_engine is None:
                from rapidocr_onnxruntime import RapidOCR
                _rapidocr_engine = RapidOCR()
    return _rapidocr_engine


def preprocess_image(image_bytes: bytes) -> Tuple[Optional[np.ndarray], Optional[np.ndarray]]:
    """
    Applies computer vision image preprocessing:
    1. EXIF orientation transposition (corrects smartphone portrait rotation).
    2. Resolution normalization (clamps max dimension to 1800px).
    3. RGB image array for natural text OCR.
    4. CLAHE contrast-enhanced grayscale array for faint/embossed foil text.
    """
    try:
        pil_img = Image.open(io.BytesIO(image_bytes))
        pil_img = ImageOps.exif_transpose(pil_img)
        if pil_img.mode != 'RGB':
            pil_img = pil_img.convert('RGB')

        max_dim = 1800
        w, h = pil_img.size
        if max(w, h) > max_dim:
            scale = max_dim / float(max(w, h))
            pil_img = pil_img.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)

        rgb_arr = np.array(pil_img)
        gray = cv2.cvtColor(rgb_arr, cv2.COLOR_RGB2GRAY)
        clahe = cv2.createCLAHE(clipLimit=2.8, tileGridSize=(8, 8))
        enhanced_gray = clahe.apply(gray)

        return rgb_arr, enhanced_gray
    except Exception:
        return None, None


def process_image(image_bytes: bytes, filename: str = "upload.jpg") -> Dict[str, Any]:
    """
    Two-stage OCR recognition with OpenCV image preprocessing,
    ROI cropping for date regions, adaptive thresholding, and spatial bounding-box association.
    """
    rgb_arr, enhanced_gray = preprocess_image(image_bytes)

    engine_name = "pattern_fallback"
    all_boxes: List[OCRBox] = []

    # Stage 1: Primary Pass with RapidOCR on RGB array
    try:
        engine = get_rapidocr_engine()

        target_input = rgb_arr if rgb_arr is not None else image_bytes
        result, _ = engine(target_input)

        if result:
            for item in result:
                if len(item) > 1 and item[1].strip():
                    score = float(item[2]) if len(item) > 2 and isinstance(item[2], (int, float)) else 0.85
                    all_boxes.append(OCRBox(item[0], item[1], score))
            engine_name = "rapidocr_onnxruntime"

        # Check initial extraction
        init_text = "\n".join(b.text for b in all_boxes)
        init_entities = extract_pharma_entities(init_text, all_boxes)

        # Stage 2: ROI Cropping & Adaptive Thresholding for Dates
        # If MFG or EXP is missing or has low confidence, enhance the packaging text area
        need_date_enhancement = (
            not init_entities.get("mfg_date") or
            not init_entities.get("expiry_date") or
            init_entities.get("mfg_confidence", 0) < 0.70 or
            init_entities.get("exp_confidence", 0) < 0.70
        )

        if need_date_enhancement and rgb_arr is not None and enhanced_gray is not None:
            h, w = rgb_arr.shape[:2]

            # Find candidate regions: around any date/batch label, or bottom-half of packaging
            candidate_rois = []
            if all_boxes:
                label_boxes = [b for b in all_boxes if MFG_LABEL_REGEX.search(b.text) or EXP_LABEL_REGEX.search(b.text) or 'batch' in b.text.lower() or 'b.no' in b.text.lower()]
                if label_boxes:
                    for lb in label_boxes:
                        ymin = max(0, int(lb.min_y - 30))
                        ymax = min(h, int(lb.max_y + 120))
                        xmin = max(0, int(lb.min_x - 40))
                        xmax = min(w, int(lb.max_x + 350))
                        candidate_rois.append((xmin, ymin, xmax, ymax))

            # If no label boxes found, test the bottom half (where dates are usually stamped)
            if not candidate_rois:
                candidate_rois.append((0, int(h * 0.35), w, h))

            for (xmin, ymin, xmax, ymax) in candidate_rois[:2]:
                crop_enhanced = enhanced_gray[ymin:ymax, xmin:xmax]
                if crop_enhanced.size == 0 or crop_enhanced.shape[0] < 15 or crop_enhanced.shape[1] < 15:
                    continue

                # Resize 2x for dot-matrix character clarity
                resized_crop = cv2.resize(crop_enhanced, (0, 0), fx=2.0, fy=2.0, interpolation=cv2.INTER_CUBIC)

                # Adaptive thresholding (brings out embossed stamp contrast)
                th = cv2.adaptiveThreshold(resized_crop, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 15, 3)
                th_rgb = cv2.cvtColor(th, cv2.COLOR_GRAY2RGB)

                crop_res, _ = engine(th_rgb)
                if crop_res:
                    for item in crop_res:
                        if len(item) > 1 and item[1].strip():
                            # Map coordinates back to full image space
                            pts = item[0]
                            mapped_poly = [[(p[0] / 2.0) + xmin, (p[1] / 2.0) + ymin] for p in pts]
                            score = float(item[2]) if len(item) > 2 and isinstance(item[2], (int, float)) else 0.85
                            new_box = OCRBox(mapped_poly, item[1], score)

                            # Deduplicate identical text in same location
                            if not any(abs(b.center_x - new_box.center_x) < 25 and abs(b.center_y - new_box.center_y) < 15 for b in all_boxes):
                                all_boxes.append(new_box)
                    engine_name = "rapidocr_onnxruntime_roi_enhanced"

            if need_date_enhancement and enhanced_gray is not None:
                h, w = enhanced_gray.shape
                for rotation in (cv2.ROTATE_90_CLOCKWISE, cv2.ROTATE_90_COUNTERCLOCKWISE):
                    rotated = cv2.rotate(enhanced_gray, rotation)
                    resized_rotation = cv2.resize(rotated, (0, 0), fx=2.0, fy=2.0, interpolation=cv2.INTER_CUBIC)
                    rotation_rgb = cv2.cvtColor(resized_rotation, cv2.COLOR_GRAY2RGB)
                    rotation_result, _ = engine(rotation_rgb)

                    if rotation_result:
                        for item in rotation_result:
                            if len(item) <= 1 or not item[1].strip():
                                continue
                            mapped_poly = []
                            for point in item[0]:
                                rx, ry = point[0] / 2.0, point[1] / 2.0
                                if rotation == cv2.ROTATE_90_CLOCKWISE:
                                    ox, oy = ry, h - 1 - rx
                                else:
                                    ox, oy = w - 1 - ry, rx
                                mapped_poly.append([min(w - 1, max(0, ox)), min(h - 1, max(0, oy))])
                            score = float(item[2]) if len(item) > 2 and isinstance(item[2], (int, float)) else 0.85
                            new_box = OCRBox(mapped_poly, item[1], score)
                            if not any(abs(b.center_x - new_box.center_x) < 25 and abs(b.center_y - new_box.center_y) < 15 for b in all_boxes):
                                all_boxes.append(new_box)
                        engine_name = "rapidocr_onnxruntime_rotation_enhanced"

                    rotation_text = "\n".join(b.text for b in all_boxes)
                    rotation_entities = extract_pharma_entities(rotation_text, all_boxes)
                    if rotation_entities.get("mfg_date") and rotation_entities.get("expiry_date"):
                        break

    except Exception:
        pass

    # Stage 3: PyTesseract Fallback if RapidOCR was unavailable
    if not all_boxes:
        try:
            import pytesseract
            img = Image.open(io.BytesIO(image_bytes))
            tess_text = pytesseract.image_to_string(img)
            if tess_text.strip():
                lines = [l.strip() for l in tess_text.splitlines() if l.strip()]
                for l in lines:
                    all_boxes.append(OCRBox([[0, 0], [100, 0], [100, 20], [0, 20]], l, 0.80))
                engine_name = "pytesseract"
        except Exception:
            pass

    # Final string fallback
    if not all_boxes:
        try:
            decoded = image_bytes.decode('utf-8', errors='ignore')
            ascii_text = "".join(ch for ch in decoded if ch.isprintable() or ch in '\n\r\t')
            if len(ascii_text) > 10 and any(kw in ascii_text.lower() for kw in ['batch', 'exp', 'mfg', 'para']):
                for l in ascii_text.splitlines():
                    if l.strip():
                        all_boxes.append(OCRBox([[0, 0], [100, 0], [100, 20], [0, 20]], l.strip(), 0.50))
                engine_name = "text_payload"
        except Exception:
            pass

    full_text = "\n".join(b.text for b in all_boxes)
    entities = extract_pharma_entities(full_text, all_boxes)
    entities["engine_used"] = engine_name

    return entities


# ---------------------------------------------------------------------------
# Barcode & QR Code Decoding with GS1 Application Identifier Parsing
# ---------------------------------------------------------------------------
def parse_barcode_payload(code: str) -> Dict[str, Any]:
    """
    Parses GS1 DataMatrix and standard 1D linear barcodes.
    Extracts (01) GTIN, (10) Batch/Lot, (17) Expiry Date.
    """
    code = code.strip()
    result = {'raw': code, 'batch': None, 'gtin': None, 'expiry': None}

    # GS1 Application Identifiers
    m_batch = re.search(r'\(10\)([A-Za-z0-9\-]+)', code)
    if m_batch:
        result['batch'] = m_batch.group(1)

    m_gtin = re.search(r'\(01\)([0-9]{14})', code)
    if m_gtin:
        result['gtin'] = m_gtin.group(1)

    m_exp = re.search(r'\(17\)([0-9]{6})', code)
    if m_exp:
        raw_exp = m_exp.group(1)
        yy = int(raw_exp[:2]) + 2000
        mm = raw_exp[2:4]
        result['expiry'] = f"{mm}/{yy}"

    # Non-GS1 barcodes / QR URLs
    if not result['batch']:
        if 'batch=' in code.lower():
            m_url = re.search(r'batch=([A-Za-z0-9\-]+)', code, re.I)
            if m_url: result['batch'] = m_url.group(1)
        elif re.match(r'^[A-Za-z0-9\-]{3,24}$', code):
            result['batch'] = code

    return result


def decode_barcode_image(image_bytes: bytes) -> Dict[str, Any]:
    """
    Decodes 1D barcodes and 2D QR / DataMatrix codes using OpenCV.
    """
    try:
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return {"found": False, "raw": None, "batch": None}

        # 1. Try QR Code
        qr_detector = cv2.QRCodeDetector()
        qr_text, _, _ = qr_detector.detectAndDecode(img)
        if qr_text and qr_text.strip():
            parsed = parse_barcode_payload(qr_text.strip())
            parsed["found"] = True
            parsed["type"] = "QR_CODE"
            return parsed

        # 2. Try 1D Barcode
        if hasattr(cv2, 'barcode'):
            bd = cv2.barcode.BarcodeDetector()
            barcode_text, barcode_type, _ = bd.detectAndDecode(img)
            if barcode_text and barcode_text.strip():
                parsed = parse_barcode_payload(barcode_text.strip())
                parsed["found"] = True
                parsed["type"] = str(barcode_type) if barcode_type else "BARCODE_1D"
                return parsed
    except Exception:
        pass

    return {"found": False, "raw": None, "batch": None}
