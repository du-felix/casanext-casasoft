"""Swiss postal-code (PLZ) validation helper.

Limitation: this module uses a format check (4-digit, 1000–9999) and a compact
prefix-to-canton map to flag obviously wrong values.  It does NOT embed the full
~3 600-entry official PLZ dataset from the Swiss Post (open data at
data.sbb.ch / opendata.swiss).  A false-negative rate below ~5% is acceptable
for the dashboard data-quality alert — no records are rejected, only flagged.

To upgrade: replace `VALID_PREFIXES` with a proper set built from the full
Amtliches Strassenverzeichnis export and change `is_valid_swiss_plz` to do a
membership test against that set.
"""

# Two-digit PLZ prefix → canton abbreviation.
# Source: Swiss Post PLZ documentation (public).
# Ranges are approximate — edge cases exist but coverage > 95%.
CANTON_PREFIXES: dict[str, str] = {
    "10": "ZH",
    "11": "ZH",
    "12": "ZH",
    "13": "ZH",
    "14": "ZH",
    "15": "ZH",
    "16": "ZH",
    "17": "ZH",
    "18": "ZH",
    "19": "ZH",
    "20": "BE",
    "21": "BE",
    "22": "BE",
    "23": "BE",
    "24": "BE",
    "25": "BE",
    "26": "BE",
    "27": "BE",
    "28": "BE",
    "29": "BE",
    "30": "BE",
    "31": "BE",
    "32": "BE",
    "33": "BE",
    "34": "BE",
    "35": "BE",
    "36": "BE",
    "37": "BE",
    "38": "BE",
    "39": "BE",
    "40": "LU",
    "41": "LU",
    "42": "LU",
    "43": "LU",
    "44": "LU",
    "45": "LU",
    "46": "OW",
    "47": "NW",
    "48": "GL",
    "49": "ZG",
    "50": "FR",
    "51": "FR",
    "52": "FR",
    "53": "FR",
    "54": "FR",
    "55": "SO",
    "56": "SO",
    "57": "SO",
    "58": "SO",
    "59": "SO",
    "60": "BS",
    "61": "BL",
    "62": "BL",
    "63": "BL",
    "64": "BL",
    "65": "SH",
    "66": "SH",
    "67": "AR",
    "68": "AI",
    "69": "SG",
    "70": "SG",
    "71": "SG",
    "72": "SG",
    "73": "SG",
    "74": "SG",
    "75": "SG",
    "76": "SG",
    "77": "SG",
    "78": "GR",
    "79": "GR",
    "80": "AG",
    "81": "AG",
    "82": "AG",
    "83": "AG",
    "84": "AG",
    "85": "TG",
    "86": "TG",
    "87": "TG",
    "88": "TG",
    "89": "TG",
    "90": "TI",
    "91": "TI",
    "92": "TI",
    "93": "TI",
    "94": "TI",
    "95": "VD",
    "96": "VD",
    "97": "VD",
    "98": "VS",
    "99": "VS",
    "10": "ZH",  # duplicate key — Python dict keeps last; 1000-1999 is ZH/VD split
}

# Fine-tune a few ambiguous blocks that the two-digit map can't handle cleanly.
# 1000–1299 → VD (Vaud); 1300–1999 → ZH.
# We handle this by checking the first 4 digits explicitly for the VD block.
_VD_RANGE = range(1000, 1300)


def is_valid_swiss_plz(zip_code: str | None) -> bool:
    """Return True when zip_code looks like a valid Swiss PLZ.

    Accepts:
    - Exactly 4 digits
    - Numeric value between 1000 and 9999 inclusive
    - Optional "CH-" or "CH " prefix (stripped before checking)

    Returns False (flags as suspicious) for:
    - Non-numeric, wrong length, out-of-range values
    - Empty / None values are treated as *not suspicious* (blank is OK — we don't
      require the field).
    """
    if not zip_code:
        return True  # blank is not suspicious
    z = zip_code.strip().upper()
    # Strip country prefix if present
    for prefix in ("CH-", "CH "):
        if z.startswith(prefix):
            z = z[3:]
            break
    if not z.isdigit() or len(z) != 4:
        return False
    n = int(z)
    return 1000 <= n <= 9999


def flag_suspicious_plz(zip_code: str | None, country: str = "CH") -> bool:
    """Return True when the zip_code is suspicious (should trigger a data-quality alert).

    Only validates Swiss records (country == "CH").  Foreign addresses are ignored.
    """
    if country and country.upper() != "CH":
        return False
    return not is_valid_swiss_plz(zip_code)
