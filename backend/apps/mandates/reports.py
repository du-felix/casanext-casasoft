"""Quarterly owner-report generation.

Design intent
-------------
The A4 spec says "reuse the A1 WeasyPrint pipeline". WeasyPrint is *not*
installed in this checkout and `apps/documents/expose.py` does not exist yet,
so this module builds the report HTML exactly the way a WeasyPrint pipeline
would (`render_report_html()` returns a standalone, print-styled HTML document)
and then rasterises it to a PDF.

`render_report_pdf()` tries WeasyPrint first; if it is unavailable it falls
back to a dependency-free, pure-Python PDF writer (`_html_to_simple_pdf`) so
the endpoint always returns a real, openable `application/pdf` Document — never
a fake/empty file. When the A1 WeasyPrint dependency lands, this module starts
emitting the richer styled PDF automatically with zero call-site changes.

The activity numbers come from the live DB and the `apps.reports`
aggregates (portal/publication performance) — the same source Reports.tsx uses.
"""

from __future__ import annotations

import html as _html
from dataclasses import dataclass, field
from datetime import date, timedelta

from django.db.models import Count
from django.utils import timezone

from apps.leads.models import Lead
from apps.properties.models import PortalPublication
from apps.viewings.models import Viewing

from .models import Mandate


@dataclass
class ReportData:
    mandate: Mandate
    period_start: date
    period_end: date
    inquiries: int = 0
    viewings: int = 0
    days_on_market: int | None = None
    portal_rows: list[dict] = field(default_factory=list)
    portfolio_avg_inquiries: float = 0.0


def build_report_data(mandate: Mandate, quarter_end: date | None = None) -> ReportData:
    """Compute the quarterly activity figures for one mandate's property.

    Mirrors the aggregates in `apps/reports/api.py` (portal performance) but
    scoped to a single property and the trailing 90-day window.
    """
    end = quarter_end or timezone.now().date()
    start = end - timedelta(days=90)
    prop = mandate.property
    agency_id = mandate.agency_id

    inquiries = Lead.objects.filter(
        agency_id=agency_id,
        property=prop,
        created_at__date__gte=start,
        created_at__date__lte=end,
    ).count()

    viewings = Viewing.objects.filter(
        property=prop,
        scheduled_at__date__gte=start,
        scheduled_at__date__lte=end,
    ).count()

    days_on_market: int | None = None
    if prop.published_at:
        days_on_market = (timezone.now() - prop.published_at).days

    # Portal/publication performance — same shape as reports.portal_performance,
    # scoped to this property.
    rows = (
        PortalPublication.objects.filter(property=prop)
        .values("portal", "status")
        .annotate(n=Count("id"))
    )
    bucket: dict[str, dict] = {}
    for r in rows:
        b = bucket.setdefault(
            r["portal"],
            {"portal": r["portal"], "active": 0, "queued": 0, "error": 0},
        )
        # PortalPublication statuses are published/pending/error.
        if r["status"] == "published":
            b["active"] += r["n"]
        elif r["status"] == "pending":
            b["queued"] += r["n"]
        elif r["status"] == "error":
            b["error"] += r["n"]
    portal_rows = sorted(bucket.values(), key=lambda x: x["active"], reverse=True)

    # Portfolio average inquiries-per-active-property over the same window,
    # so the owner sees their listing relative to the agency book.
    active_props = list(
        prop.__class__.objects.filter(agency_id=agency_id, status="active").values_list(
            "id", flat=True
        )
    )
    portfolio_avg = 0.0
    if active_props:
        total_inq = Lead.objects.filter(
            agency_id=agency_id,
            property_id__in=active_props,
            created_at__date__gte=start,
            created_at__date__lte=end,
        ).count()
        portfolio_avg = round(total_inq / len(active_props), 1)

    return ReportData(
        mandate=mandate,
        period_start=start,
        period_end=end,
        inquiries=inquiries,
        viewings=viewings,
        days_on_market=days_on_market,
        portal_rows=portal_rows,
        portfolio_avg_inquiries=portfolio_avg,
    )


def render_report_html(data: ReportData) -> str:
    """Standalone, print-styled HTML for the quarterly owner report.

    This is the WeasyPrint-ready document; it is also what the public
    magic-link page renders inline.
    """
    m = data.mandate
    p = m.property
    a = m.agency
    e = _html.escape

    def esc(v) -> str:
        return e(str(v)) if v is not None else "—"

    portal_rows_html = "".join(
        f"<tr><td>{e(r['portal'].title())}</td>"
        f"<td class='num'>{r['active']}</td>"
        f"<td class='num'>{r['queued']}</td>"
        f"<td class='num'>{r['error']}</td></tr>"
        for r in data.portal_rows
    ) or "<tr><td colspan='4' class='muted'>No active portal publications.</td></tr>"

    vs_avg = data.inquiries - data.portfolio_avg_inquiries
    vs_label = (
        f"+{vs_avg:.1f}" if vs_avg >= 0 else f"{vs_avg:.1f}"
    ) + " vs. portfolio avg"

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Quarterly owner report — {e(p.reference)}</title>
<style>
  @page {{ size: A4; margin: 20mm; }}
  * {{ box-sizing: border-box; }}
  body {{ font-family: 'Geist', -apple-system, Segoe UI, Roboto, sans-serif;
          color: #18181b; font-size: 13px; line-height: 1.5; margin: 0; }}
  h1 {{ font-size: 22px; font-weight: 600; letter-spacing: -0.02em; margin: 0 0 4px; }}
  h2 {{ font-size: 14px; font-weight: 600; margin: 28px 0 10px;
        border-bottom: 1px solid #e4e4e7; padding-bottom: 6px; }}
  .sub {{ color: #71717a; margin: 0 0 24px; }}
  .ref {{ font-family: 'Geist Mono', ui-monospace, monospace; font-size: 12px;
          color: #52525b; }}
  .accent {{ color: #6d28d9; }}
  .kpis {{ display: flex; gap: 14px; margin: 18px 0 8px; }}
  .kpi {{ flex: 1; border: 1px solid #e4e4e7; border-radius: 8px; padding: 14px; }}
  .kpi .label {{ font-size: 11px; color: #71717a; font-weight: 500; }}
  .kpi .value {{ font-size: 26px; font-weight: 600; margin-top: 4px;
                 font-variant-numeric: tabular-nums; }}
  table {{ width: 100%; border-collapse: collapse; margin-top: 6px; }}
  th, td {{ text-align: left; padding: 8px 10px; border-bottom: 1px solid #f4f4f5;
            font-size: 12px; }}
  th {{ color: #71717a; font-weight: 500; }}
  td.num, th.num {{ text-align: right; font-variant-numeric: tabular-nums; }}
  .muted {{ color: #a1a1aa; }}
  footer {{ margin-top: 36px; color: #a1a1aa; font-size: 11px;
            border-top: 1px solid #e4e4e7; padding-top: 10px; }}
</style>
</head>
<body>
  <h1>Quarterly activity report</h1>
  <p class="sub">
    Prepared by <strong>{esc(a.name)}</strong> for
    <strong>{esc(m.owner_contact.display_name)}</strong>
    · period {data.period_start.isoformat()} → {data.period_end.isoformat()}
  </p>

  <h2>Property</h2>
  <p>
    <strong>{esc(p.title)}</strong><br>
    <span class="ref">{esc(p.reference)}</span> ·
    {esc(p.get_property_type_display())} ·
    {esc(p.city)} {esc(p.zip_code)}<br>
    Mandate <span class="ref">{esc(m.reference)}</span> ·
    {esc(m.commission_label)} ·
    {'Exclusive' if m.exclusive else 'Open'} ·
    expires {esc(m.expires_at.isoformat() if m.expires_at else None)}
  </p>

  <div class="kpis">
    <div class="kpi"><div class="label">Inquiries (90 d)</div>
      <div class="value">{data.inquiries}</div></div>
    <div class="kpi"><div class="label">Viewings (90 d)</div>
      <div class="value">{data.viewings}</div></div>
    <div class="kpi"><div class="label">Days on market</div>
      <div class="value">{data.days_on_market if data.days_on_market is not None else '—'}</div></div>
    <div class="kpi"><div class="label">Portfolio benchmark</div>
      <div class="value accent">{vs_label}</div></div>
  </div>

  <h2>Portal performance</h2>
  <table>
    <thead><tr><th>Portal</th><th class="num">Active</th>
      <th class="num">Queued</th><th class="num">Error</th></tr></thead>
    <tbody>{portal_rows_html}</tbody>
  </table>

  <footer>
    Generated {timezone.now().strftime('%Y-%m-%d %H:%M')} by Casanext ·
    Figures are computed from live CRM activity for this listing. View counts
    from external portals require portal partner sync and are not included.
  </footer>
</body>
</html>"""


# ---------------------------------------------------------------------------
# PDF rendering
# ---------------------------------------------------------------------------


def render_report_pdf(data: ReportData) -> bytes:
    """Render the report to PDF bytes.

    Prefers WeasyPrint (the A1 pipeline target). Falls back to a dependency-free
    text PDF so the endpoint always returns a real, openable file.
    """
    html_doc = render_report_html(data)
    try:  # A1 WeasyPrint pipeline, when available.
        from weasyprint import HTML  # type: ignore

        return HTML(string=html_doc).write_pdf()
    except Exception:  # noqa: BLE001 — WeasyPrint not installed in this checkout.
        return _html_to_simple_pdf(data)


def _pdf_escape(s: str) -> str:
    return s.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")


def _html_to_simple_pdf(data: ReportData) -> bytes:
    """Minimal, dependency-free single-page PDF (Helvetica text lines).

    Not pixel-perfect like WeasyPrint, but a valid, openable PDF that carries
    every figure from the report. Used only until the A1 dependency lands.
    """
    m = data.mandate
    p = m.property
    a = m.agency

    lines: list[tuple[int, str]] = [
        (20, "Quarterly activity report"),
        (12, f"Prepared by {a.name} for {m.owner_contact.display_name}"),
        (11, f"Period {data.period_start.isoformat()} - {data.period_end.isoformat()}"),
        (0, ""),
        (14, "Property"),
        (12, f"{p.title}"),
        (11, f"{p.reference} | {p.get_property_type_display()} | {p.city} {p.zip_code}"),
        (11, f"Mandate {m.reference} | {m.commission_label} | "
             f"{'Exclusive' if m.exclusive else 'Open'} | "
             f"expires {m.expires_at.isoformat() if m.expires_at else '-'}"),
        (0, ""),
        (14, "Activity (trailing 90 days)"),
        (12, f"Inquiries: {data.inquiries}"),
        (12, f"Viewings: {data.viewings}"),
        (12, f"Days on market: {data.days_on_market if data.days_on_market is not None else '-'}"),
        (12, f"Portfolio avg inquiries: {data.portfolio_avg_inquiries}"),
        (0, ""),
        (14, "Portal performance"),
    ]
    if data.portal_rows:
        for r in data.portal_rows:
            lines.append(
                (11, f"  {r['portal'].title()}: active {r['active']}, "
                     f"queued {r['queued']}, error {r['error']}")
            )
    else:
        lines.append((11, "  No active portal publications."))
    lines += [
        (0, ""),
        (10, f"Generated {timezone.now().strftime('%Y-%m-%d %H:%M')} by Casanext."),
        (10, "Figures computed from live CRM activity for this listing."),
    ]

    # Build the content stream: a column of text at decreasing y.
    parts: list[str] = ["BT", "/F1 11 Tf", "1 0 0 1 56 760 Tm", "14 TL"]
    for size, text in lines:
        if size == 0:
            parts.append("T*")
            continue
        parts.append(f"/F1 {size} Tf")
        parts.append(f"({_pdf_escape(text)}) Tj")
        parts.append("T*")
    parts.append("ET")
    content = "\n".join(parts).encode("latin-1", "replace")

    objects: list[bytes] = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
        b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length %d >>\nstream\n" % len(content) + content + b"\nendstream",
    ]

    out = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = []
    for i, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n".encode() + obj + b"\nendobj\n"

    xref_pos = len(out)
    out += f"xref\n0 {len(objects) + 1}\n".encode()
    out += b"0000000000 65535 f \n"
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
        f"startxref\n{xref_pos}\n%%EOF"
    ).encode()
    return bytes(out)
