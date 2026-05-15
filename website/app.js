// Casanext marketing site — minimal progressive enhancement, no dependencies.
//
// Two things you configure before going live (both honest by default):
//   CAL_LINK     — your Cal.com handle, e.g. "casanext/demo". Empty = show the
//                  "calendar not configured" note instead of a broken embed.
//   FORM_ENDPOINT — a POST URL (Formspree, your API, etc.). Empty = the form
//                  opens the visitor's mail client pre-filled (works anywhere,
//                  stores nothing on this page).
const CAL_LINK = "";
const FORM_ENDPOINT = "";
const CONTACT_EMAIL = "hello@casanext.ch";

// --- Footer year ---
document.getElementById("year").textContent = new Date().getFullYear();

// --- Sticky-nav background on scroll ---
const nav = document.getElementById("nav");
const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 12);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

// --- Scroll-reveal ---
const reveals = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
  );
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add("in"));
}

// --- Demo calendar (Cal.com inline embed, only if configured) ---
const calEl = document.getElementById("cal-inline");
const calFallback = document.getElementById("cal-fallback");
if (!CAL_LINK && calEl) {
  // No Cal.com handle configured — don't show a fake perpetual "Loading…".
  // Collapse the embed slot and let the honest fallback note stand alone.
  calEl.style.display = "none";
}
if (CAL_LINK && calEl) {
  calFallback && (calFallback.style.display = "none");
  /* Official Cal.com embed loader */
  (function (C, A, L) {
    let p = function (a, ar) { a.q.push(ar); };
    let d = C.document;
    C.Cal = C.Cal || function () {
      let cal = C.Cal;
      let ar = arguments;
      if (!cal.loaded) {
        cal.ns = {};
        cal.q = cal.q || [];
        d.head.appendChild(d.createElement("script")).src = A;
        cal.loaded = true;
      }
      if (ar[0] === L) {
        const api = function () { p(api, arguments); };
        const ns = ar[1];
        api.q = api.q || [];
        typeof ns === "string"
          ? (cal.ns[ns] = cal.ns[ns] || api) && p(cal.ns[ns], ar) && p(cal, ["initNamespace", ns])
          : p(cal, ar);
        return;
      }
      p(cal, ar);
    };
  })(window, "https://app.cal.com/embed/embed.js", "init");
  window.Cal("init", "demo", { origin: "https://cal.com" });
  window.Cal.ns.demo("inline", {
    elementOrSelector: "#cal-inline",
    config: { layout: "month_view" },
    calLink: CAL_LINK,
  });
}

// --- Contact form ---
const form = document.getElementById("contact");
const status = document.getElementById("form-status");

function setStatus(msg, kind) {
  status.textContent = msg;
  status.className = "form-status" + (kind ? " " + kind : "");
}

if (form) {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    // Honeypot — real users never fill this.
    if (form.elements["company_url"].value) return;

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const data = {
      name: form.elements["name"].value.trim(),
      agency: form.elements["agency"].value.trim(),
      email: form.elements["email"].value.trim(),
      message: form.elements["message"].value.trim(),
    };

    // Path A: a real POST endpoint is configured.
    if (FORM_ENDPOINT) {
      try {
        setStatus("Sending…", null);
        const res = await fetch(FORM_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error(res.status);
        form.reset();
        setStatus("Thanks — we'll be in touch within one business day.", "ok");
      } catch {
        setStatus(
          "Couldn't send automatically. Email us at " + CONTACT_EMAIL + ".",
          "err",
        );
      }
      return;
    }

    // Path B (default, honest): open the visitor's mail client pre-filled.
    const subject = `Casanext demo — ${data.name}${data.agency ? " · " + data.agency : ""}`;
    const body =
      `Name: ${data.name}\n` +
      `Agency: ${data.agency || "—"}\n` +
      `Email: ${data.email}\n\n` +
      `${data.message || "I'd like a demo."}`;
    window.location.href =
      `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}` +
      `&body=${encodeURIComponent(body)}`;
    setStatus("Opening your email client…", "ok");
  });
}
