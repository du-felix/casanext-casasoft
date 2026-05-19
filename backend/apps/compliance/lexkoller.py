"""Lex Koller foreign-acquisition pre-screening — DETERMINISTIC rule engine.

Lex Koller (Bundesgesetz über den Erwerb von Grundstücken durch Personen
im Ausland, BewG) restricts the acquisition of Swiss real estate by
"persons abroad". This module is a CONSERVATIVE flagging aid only — it
encodes a small set of well-established basics so a broker knows when to
escalate. It is NOT legal advice and does NOT replace the cantonal
authority's authorisation decision.

Returned dict:
    {
      "risk":    "none" | "review" | "restricted",
      "rule":    short human-readable reason,
      "permits": list[str]   # permits/authorisations typically relevant
    }

Conservative bias: when in doubt we return "review" (escalate to a
licensed professional), never "none".
"""

from __future__ import annotations

# EU/EFTA member states (ISO-3166 alpha-2). EU/EFTA nationals who are
# *resident* in Switzerland are largely treated like Swiss residents for
# Lex Koller purposes (no authorisation for a primary residence).
EU_EFTA = {
    "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE",
    "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT",
    "RO", "SK", "SI", "ES", "SE",  # EU
    "IS", "LI", "NO",              # EFTA (excl. CH)
}

# Residency permits that confer effective Swiss residence.
#   C  = permanent settlement permit (Niederlassungsbewilligung)
#   B  = residence permit (Aufenthaltsbewilligung)
RESIDENT_PERMITS = {"c", "b"}
SETTLED_PERMITS = {"c"}


def _norm(value) -> str:
    return (value or "").strip().lower()


def assess(
    nationality: str,
    residency_permit: str,
    property_type: str,
    intended_use: str,
) -> dict:
    """Deterministic Lex Koller pre-screen. The rule decides, not AI."""

    nat = (nationality or "").strip().upper()
    permit = _norm(residency_permit)
    ptype = _norm(property_type)        # residential | commercial | holiday | land | mixed
    use = _norm(intended_use)           # primary_residence | secondary | investment | rental

    is_swiss = nat == "CH"
    is_eu_efta = nat in EU_EFTA
    is_resident = permit in RESIDENT_PERMITS
    is_settled = permit in SETTLED_PERMITS

    # --- Rule 0: Swiss nationals are outside Lex Koller scope. -----------
    if is_swiss:
        return {
            "risk": "none",
            "rule": "Swiss national — not a 'person abroad' under Lex Koller.",
            "permits": [],
        }

    # --- Rule 1: Commercial / business premises are generally exempt. ----
    # Acquisition of property serving a permanent business establishment
    # ("Betriebsstätte-Grundstück") is normally not subject to
    # authorisation, regardless of the buyer's residence.
    if ptype in {"commercial", "business"}:
        return {
            "risk": "none",
            "rule": (
                "Commercial / business-establishment property is generally "
                "exempt from Lex Koller authorisation. Confirm genuine "
                "business use."
            ),
            "permits": [],
        }

    # --- Rule 2: Holiday homes / serviced apartments — cantonal quota. ---
    # Always restricted: only purchasable where a canton has a quota and
    # only with an authorisation. Flag as restricted regardless of permit.
    if ptype in {"holiday", "holiday_home", "vacation"} or use in {
        "holiday",
        "secondary",
        "vacation",
    }:
        return {
            "risk": "restricted",
            "rule": (
                "Holiday / secondary residence falls under the federal "
                "cantonal quota system — authorisation required and only "
                "available in designated tourist communes."
            ),
            "permits": ["Cantonal Lex Koller authorisation", "Federal holiday-home quota"],
        }

    # --- Rule 3: EU/EFTA national resident in CH, primary residence. ----
    # EU/EFTA citizens with effective residence (B or C) acquiring a
    # primary residence are generally NOT subject to authorisation.
    if is_eu_efta and is_resident and use in {"primary_residence", "primary", ""}:
        return {
            "risk": "none",
            "rule": (
                "EU/EFTA national resident in Switzerland acquiring a "
                "primary residence — generally not subject to Lex Koller "
                "authorisation."
            ),
            "permits": [],
        }

    # --- Rule 4: Non-EU/EFTA with C permit (settled), primary residence.-
    # Settled foreigners (permit C) buying their own primary residence are
    # generally treated like residents — not subject to authorisation.
    if is_settled and use in {"primary_residence", "primary", ""}:
        return {
            "risk": "none",
            "rule": (
                "Holder of a C settlement permit acquiring a primary "
                "residence — generally not subject to Lex Koller "
                "authorisation."
            ),
            "permits": [],
        }

    # --- Rule 5: Resident (B) but investment / rental residential. ------
    # Buying residential property as an investment (not own primary home)
    # is the classic restricted case for non-settled persons.
    if ptype in {"residential", "apartment", "house", "flat", ""} and use in {
        "investment",
        "rental",
        "buy_to_let",
    }:
        return {
            "risk": "restricted",
            "rule": (
                "Residential property acquired as an investment / rental by "
                "a person abroad — generally requires authorisation (or is "
                "not permitted)."
            ),
            "permits": ["Cantonal Lex Koller authorisation"],
        }

    # --- Rule 6: Non-resident foreigner, residential property. ----------
    if not is_resident and ptype in {
        "residential",
        "apartment",
        "house",
        "flat",
        "land",
        "",
    }:
        return {
            "risk": "restricted",
            "rule": (
                "Non-resident foreign buyer of residential property / land "
                "— acquisition by a 'person abroad' generally requires "
                "authorisation and is often not granted for pure "
                "investment."
            ),
            "permits": ["Cantonal Lex Koller authorisation"],
        }

    # --- Rule 7 (fallback): conservative — escalate for review. ---------
    # Anything not clearly covered above is flagged for a professional.
    return {
        "risk": "review",
        "rule": (
            "Case not clearly covered by the basic rule set — escalate to a "
            "licensed professional / cantonal Lex Koller authority for a "
            "definitive assessment."
        ),
        "permits": ["Professional / cantonal authority review"],
    }
