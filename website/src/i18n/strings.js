// All translatable copy. EN is canonical; DE/FR/IT are full translations.
// Values may contain inline HTML (rendered with set:html) where the original
// markup had <br>, <span class="grad">, links or <b>.
// Product-mock proper nouns / numbers (names, "CHF 97M", portal brands,
// "CampOne", "Casanext") are intentionally kept identical across locales.

export const LOCALES = ["en", "de", "fr", "it"];
export const LOCALE_LABEL = { en: "EN", de: "DE", fr: "FR", it: "IT" };
export const LOCALE_PATH = { en: "/", de: "/de/", fr: "/fr/", it: "/it/" };

export const T = {
  en: {
    htmlLang: "en",
    metaTitle: "Casanext — the platform that already knows what to do next",
    metaDesc:
      "An AI-native real-estate platform for Swiss brokers, agencies, developers and property managers. Built around AI from day one, not retrofitted. From the team behind CampOne — live in production.",
    ogTitle: "Casanext — the platform that already knows what to do next",
    ogDesc:
      "AI-native from line one. From the team behind CampOne, live in production. Book a demo.",

    navWhy: "Why Casanext",
    navPlatform: "Platform",
    navProof: "Proof",
    navTrust: "Swiss & honest",
    navLogin: "Log in",
    navBook: "Book a demo",

    heroPill: "From the team behind CampOne — live in production",
    heroTitle: 'The real-estate platform that already knows<br /><span class="grad">what to do next.</span>',
    heroSub:
      "Most tools added AI last year. Casanext was built around it from day one — so instead of a chatbot stapled to a dashboard, you get a copilot that actually knows your listings, your pipeline, and what needs to happen before you do. Solo broker or multi-branch agency, same thing.",
    heroCtaPrimary: "Book a demo",
    heroCtaSecondary: "Why brokers switch",
    heroFineprint: "Not a retrofit. Built AI-native from line one.",

    panelTab: "Pipeline · today",
    k1l: "pipeline value",
    k2l: "viewings this week",
    k3l: "mandates expiring",
    r1: "Familie Brunner → Zürich 4.5-rm",
    r1t: "Offer",
    r2: "Mandat Bühler — quarterly report due",
    r2t: "Action",
    r3: "Léa Dubois — viewing Thu 18:30",
    r3t: "Booked",
    float1: "14 hours / week back on selling, not admin",
    float2: "Live since day one — not a slide deck",

    proofLabel: "Proof, not promises",
    proofLine:
      'Built by the team behind <a href="https://campone.ch" target="_blank" rel="noopener"><b>CampOne</b></a> — a platform that\'s <b>live, in production, and used every day</b>. We ship software that real operators depend on, then we keep it running. Casanext is that same discipline, pointed at Swiss real estate.',

    whyEyebrow: "Why brokers choose Casanext",
    whyH2: "Four reasons it's a different decision.",
    whyP:
      "Not a feature list — the things that actually change whether your agency wins more mandates and loses less time.",
    why1H: "A team that ships, and keeps it running",
    why1P:
      "CampOne is live in production and in daily use. We don't demo vapourware — we run software people depend on. You're buying a track record, not a roadmap.",
    why2H: "Your data stays in Switzerland",
    why2P:
      "Client PII never leaves the country — AI runs on Swiss-hosted infrastructure by default. A real answer when an owner asks where their data lives.",
    why3H: "Honest engineering",
    why3P:
      "Every screen is either wired end-to-end or it plainly tells you what to connect. No button that fakes success. The demo is the product.",
    why4H: "Priced like a tool, not a tax",
    why4P:
      "A flat subscription. No commission on your closings, no usage surprises. Your success is yours.",

    platEyebrow: "The platform",
    platH2: "One platform for the whole listing lifecycle.",
    platP:
      "Not just a CRM. Manage, publish, market and win mandates — for independent brokers, multi-branch agencies, new-construction developers and property managers. AI runs through all of it.",
    pf1H: "Manage",
    pf1P: "CRM, pipeline, viewings, mandates, documents, live analytics — the daily broker workflow, fast on real volume.",
    pf2H: "Publish everywhere",
    pf2P: "One SwissRETS/IDX gateway to 20+ portals and your own site — plus vacancy import from property-management systems.",
    pf3H: "Agency websites",
    pf3P: "Themeable, responsive, multilingual sites driven by your live listings — SEO built in, edited in the browser.",
    pf4H: "Project marketing",
    pf4P: "New-construction microsites with a live unit-availability grid and analytics, linked straight to the project.",
    pf5H: "Win mandates",
    pf5P: "Owner lead-gen: valuation widgets, guides, email funnels and dormant-contact reactivation — not just deal management.",
    pf6H: "Connect",
    pf6P: "One adapter layer: portals, mail, valuation (IAZI), media / 360°, e-signature — each one real, or honestly marked.",

    coEyebrow: "AI-native, not bolted on",
    coH2: 'The copilot runs the flow. <span class="grad">You keep the judgement.</span>',
    coP:
      "Every workflow flows through the copilot — it isn't a chat box in the corner. It watches the whole pipeline and proposes the next move: chase a cold lead, send a viewing slot, flag a stale listing, file the owner report that's due. It drafts; nothing leaves your agency until you say so.",
    coT1: "Full flow, full copilot — every screen, not a side panel",
    coT2: "Any model — Infomaniak, Anthropic, OpenAI — switch in one click",
    coT3: "Any integration — one adapter layer for portals, mail, valuation, e-sign",
    coT4: "For anyone — a solo broker or a multi-branch agency",
    coT5: "Draft-only by default; auto-send is opt-in, per rule",
    coQHead: "Suggested actions",
    coQBadge: "awaiting you",
    coQ1b: "Follow up",
    coQ1: "Markus Keller — silent 9 days",
    coQ2b: "Reprice",
    coQ2: "Wollishofen 3.5-rm — 0 viewings / 21d",
    coQ3b: "Owner report",
    coQ3: "Mandat Bühler — due in 14d",
    coQDraft: "draft ready",
    coQCta: "Review & approve",

    trEyebrow: "Swiss & honest",
    trH2: "What you see is what works.",
    trP:
      "Two commitments we don't move on: your clients' data stays in Switzerland, and nothing in the product pretends to work when it doesn't.",
    trC1H: "Real, end-to-end",
    trC1a: "All CRUD: properties, contacts, leads, viewings, documents",
    trC1b: "Drafting, translation, capture, matching — live",
    trC1c: "Unified inbox, real reporting, document upload",
    trC1d: "Swiss-hosted by default; pick your model provider",
    trC2H: "Honestly marked",
    trC2a: "Listing portals — connect with your own publisher account",
    trC2b: "Gmail / Microsoft 365 / IMAP — connect to enable",
    trC2c: "Valuation, e-signature, accounting — your partner keys",
    trC2d: "Shown as “configure,” never a fake success",

    s1l: "a week back, per broker",
    s2l: "data residency, by default",
    s3l: "commission on your deals",
    s4l: "track record, not a pitch",

    bkEyebrow: "See it for yourself",
    bkH2: "Book a demo on real data.",
    bkP:
      "A seeded environment — full portfolio, real pipeline, every feature live. Pick a time, or send us a note and we'll come to you.",
    bkCalTitle: "Pick a time",
    calLoading: "Loading calendar…",
    calFallback:
      "Calendar not configured yet — use the form and we'll send you a link within one business day.",
    slotChoose: "Pick a day and a time",
    slotBtn: "Request this slot",
    slotHint:
      "We'll confirm your slot by email within one business day — nothing is stored here.",
    slotConfirm:
      "Opening your email — send it and we'll confirm within one business day.",
    fTitle: "Or send a message",
    fName: "Name",
    fNamePh: "Sophie Müller",
    fAgency: "Agency",
    fAgencyPh: "Alpine Immobilien AG",
    fEmail: "Email",
    fEmailPh: "sophie@agency.ch",
    fMsg: "What would you like to see?",
    fMsgPh: "We manage ~60 listings and want to cut admin time.",
    fSubmit: "Send message",
    fNote:
      'Submitting opens your email client pre-filled — nothing is stored on this page. Prefer email? <a href="mailto:hello@casanext.ch">hello@casanext.ch</a>',

    ftTag: "The real-estate platform Swiss brokers actually want to use.",
    ftCol1: "Product",
    ftCol2: "Proof",
    ftCol3: "Company",
    ftContact: "Contact",
    ftMade: "Made in Switzerland · data stays in CH",

    rSending: "Sending…",
    rThanks: "Thanks — we'll be in touch within one business day.",
    rErr: "Couldn't send automatically. Email us at hello@casanext.ch.",
    rOpening: "Opening your email client…",
    rMailSubject: "Casanext demo",
    rMailName: "Name",
    rMailAgency: "Agency",
    rMailEmail: "Email",
    rMailDefault: "I'd like a demo.",

    chatLauncher: "Ask",
    chatTitle: "Casanext assistant",
    chatIntro: "Hi — I can walk you through this page. What would you like to know?",
    chatPh: "Ask about the product, data, pricing…",
    chatSend: "Send",
    chatClose: "Close",
    chatJump: "Take me there",
    chatFallback:
      "I can point you to the right part of this page — pick a topic above, or reach the team at hello@casanext.ch.",
    qpWhat: "What does it do?",
    qpAI: "How is the AI different?",
    qpData: "Is my data safe?",
    qpPrice: "How is it priced?",
    qpLang: "Which languages?",
    qpDemo: "Book a demo",
    aLang:
      "The product and this site are in German, French, Italian and English — switch any time from the top of the page.",
    aDemo:
      "Happy to — let's set it up right here.",
    bkAskName: "Great. What's your name?",
    bkAskEmail: "Thanks, {name}. What's the best email to reach you?",
    bkBadEmail: "Hmm, that doesn't look like an email — could you re-enter it?",
    bkAskWhen:
      "Any preferred day/time or context for the demo? (type “skip” to leave it open)",
    bkConfirm:
      "All set. Tap below to send your demo request — it opens your mail app, nothing is stored here.",
    bkSendBtn: "Send demo request",
    bkOpened:
      "Your mail app is open — send the message and we'll confirm a slot within one business day.",
    bkCalOpening: "Opening the booking calendar…",
    bkSkip: "skip",
  },

  de: {
    htmlLang: "de",
    metaTitle: "Casanext — die Plattform, die schon weiss, was als Nächstes zu tun ist",
    metaDesc:
      "Eine KI-native Immobilien-Plattform für Schweizer Makler, Agenturen, Entwickler und Verwaltungen. Von Grund auf um KI herum gebaut, nicht nachgerüstet. Vom Team hinter CampOne — produktiv im Einsatz.",
    ogTitle: "Casanext — die Plattform, die schon weiss, was als Nächstes zu tun ist",
    ogDesc:
      "KI-nativ ab der ersten Zeile. Vom Team hinter CampOne, produktiv im Einsatz. Demo buchen.",

    navWhy: "Warum Casanext",
    navPlatform: "Plattform",
    navProof: "Beleg",
    navTrust: "Schweizerisch & ehrlich",
    navLogin: "Anmelden",
    navBook: "Demo buchen",

    heroPill: "Vom Team hinter CampOne — produktiv im Einsatz",
    heroTitle: 'Die Immobilien-Plattform, die schon weiss,<br /><span class="grad">was als Nächstes zu tun ist.</span>',
    heroSub:
      "Die meisten Tools haben letztes Jahr KI nachgerüstet. Casanext wurde von Tag eins um sie herum gebaut — statt eines Chatbots, der an ein Dashboard geklebt ist, erhalten Sie einen Copiloten, der Ihre Objekte, Ihre Pipeline und das, was ansteht, kennt, bevor Sie es tun. Einzelmakler oder Agentur mit mehreren Filialen — dasselbe.",
    heroCtaPrimary: "Demo buchen",
    heroCtaSecondary: "Warum Makler wechseln",
    heroFineprint: "Keine Nachrüstung. KI-nativ ab der ersten Zeile.",

    panelTab: "Pipeline · heute",
    k1l: "Pipeline-Wert",
    k2l: "Besichtigungen diese Woche",
    k3l: "auslaufende Mandate",
    r1: "Familie Brunner → Zürich 4.5-Zi.",
    r1t: "Angebot",
    r2: "Mandat Bühler — Quartalsbericht fällig",
    r2t: "Aktion",
    r3: "Léa Dubois — Besichtigung Do 18:30",
    r3t: "Gebucht",
    float1: "14 Stunden / Woche zurück fürs Verkaufen statt Admin",
    float2: "Seit Tag eins live — kein Foliensatz",

    proofLabel: "Belege, keine Versprechen",
    proofLine:
      'Gebaut vom Team hinter <a href="https://campone.ch" target="_blank" rel="noopener"><b>CampOne</b></a> — einer Plattform, die <b>live, produktiv und täglich im Einsatz</b> ist. Wir liefern Software, auf die sich echte Anwender verlassen, und betreiben sie weiter. Casanext ist dieselbe Disziplin, gerichtet auf den Schweizer Immobilienmarkt.',

    whyEyebrow: "Warum Makler Casanext wählen",
    whyH2: "Vier Gründe, warum es eine andere Entscheidung ist.",
    whyP:
      "Keine Funktionsliste — die Dinge, die wirklich darüber entscheiden, ob Ihre Agentur mehr Mandate gewinnt und weniger Zeit verliert.",
    why1H: "Ein Team, das liefert — und es am Laufen hält",
    why1P:
      "CampOne ist produktiv und täglich im Einsatz. Wir zeigen keine Luftschlösser — wir betreiben Software, auf die sich Menschen verlassen. Sie kaufen eine Erfolgsbilanz, keine Roadmap.",
    why2H: "Ihre Daten bleiben in der Schweiz",
    why2P:
      "Personenbezogene Kundendaten verlassen das Land nie — die KI läuft standardmässig auf Schweizer Infrastruktur. Eine echte Antwort, wenn ein Eigentümer fragt, wo seine Daten liegen.",
    why3H: "Ehrliche Technik",
    why3P:
      "Jede Ansicht ist entweder durchgängig verdrahtet oder sagt klar, was zu verbinden ist. Kein Button, der Erfolg vortäuscht. Die Demo ist das Produkt.",
    why4H: "Bepreist wie ein Werkzeug, nicht wie eine Steuer",
    why4P:
      "Ein fixes Abonnement. Keine Provision auf Ihre Abschlüsse, keine Nutzungsüberraschungen. Ihr Erfolg gehört Ihnen.",

    platEyebrow: "Die Plattform",
    platH2: "Eine Plattform für den ganzen Vermarktungszyklus.",
    platP:
      "Nicht nur ein CRM. Verwalten, publizieren, vermarkten und Mandate gewinnen — für Einzelmakler, Agenturen mit mehreren Filialen, Neubau-Entwickler und Immobilienverwaltungen. KI durchgängig in allem.",
    pf1H: "Verwalten",
    pf1P: "CRM, Pipeline, Besichtigungen, Mandate, Dokumente, Live-Auswertungen — der tägliche Maklerablauf, schnell bei echtem Volumen.",
    pf2H: "Überall publizieren",
    pf2P: "Ein SwissRETS/IDX-Gateway zu 20+ Portalen und Ihrer eigenen Website — plus Leerstands-Import aus Verwaltungssystemen.",
    pf3H: "Agentur-Websites",
    pf3P: "Themenfähige, responsive, mehrsprachige Seiten aus Ihren Live-Objekten — SEO integriert, im Browser bearbeitbar.",
    pf4H: "Projektvermarktung",
    pf4P: "Neubau-Microsites mit Live-Verfügbarkeitsraster der Einheiten und Analytics, direkt mit dem Projekt verknüpft.",
    pf5H: "Mandate gewinnen",
    pf5P: "Eigentümer-Leadgenerierung: Bewertungs-Widgets, Ratgeber, E-Mail-Funnel und Reaktivierung ruhender Kontakte — nicht nur Abschlussverwaltung.",
    pf6H: "Verbinden",
    pf6P: "Eine Adapterschicht: Portale, Mail, Bewertung (IAZI), Medien / 360°, E-Signatur — jeweils echt oder ehrlich gekennzeichnet.",

    coEyebrow: "KI-nativ, nicht aufgesetzt",
    coH2: 'Der Copilot führt den Ablauf. <span class="grad">Sie behalten das Urteil.</span>',
    coP:
      "Jeder Arbeitsablauf läuft durch den Copiloten — er ist keine Chatbox in der Ecke. Er beobachtet die gesamte Pipeline und schlägt den nächsten Schritt vor: einen kalten Lead nachfassen, einen Besichtigungstermin senden, ein stehengebliebenes Objekt markieren, den fälligen Eigentümerbericht erstellen. Er entwirft; nichts verlässt Ihre Agentur, bis Sie es freigeben.",
    coT1: "Voller Ablauf, voller Copilot — jede Ansicht, kein Seitenpanel",
    coT2: "Jedes Modell — Infomaniak, Anthropic, OpenAI — Wechsel mit einem Klick",
    coT3: "Jede Integration — eine Adapterschicht für Portale, Mail, Bewertung, E-Signatur",
    coT4: "Für alle — vom Einzelmakler bis zur Agentur mit mehreren Filialen",
    coT5: "Standardmässig nur Entwurf; automatisches Senden ist optional, pro Regel",
    coQHead: "Vorgeschlagene Aktionen",
    coQBadge: "wartet auf Sie",
    coQ1b: "Nachfassen",
    coQ1: "Markus Keller — 9 Tage still",
    coQ2b: "Neu bepreisen",
    coQ2: "Wollishofen 3.5-Zi. — 0 Besichtigungen / 21 T.",
    coQ3b: "Eigentümerbericht",
    coQ3: "Mandat Bühler — fällig in 14 T.",
    coQDraft: "Entwurf bereit",
    coQCta: "Prüfen & freigeben",

    trEyebrow: "Schweizerisch & ehrlich",
    trH2: "Was Sie sehen, funktioniert auch.",
    trP:
      "Zwei Zusagen, von denen wir nicht abrücken: Die Daten Ihrer Kunden bleiben in der Schweiz, und nichts im Produkt tut so, als würde es funktionieren, wenn es das nicht tut.",
    trC1H: "Echt, durchgängig",
    trC1a: "Vollständiges CRUD: Objekte, Kontakte, Leads, Besichtigungen, Dokumente",
    trC1b: "Entwürfe, Übersetzung, Erfassung, Matching — live",
    trC1c: "Vereinte Inbox, echte Auswertungen, Dokument-Upload",
    trC1d: "Standardmässig in der Schweiz gehostet; Modellanbieter frei wählbar",
    trC2H: "Ehrlich gekennzeichnet",
    trC2a: "Listing-Portale — mit Ihrem eigenen Publisher-Konto verbinden",
    trC2b: "Gmail / Microsoft 365 / IMAP — zum Aktivieren verbinden",
    trC2c: "Bewertung, E-Signatur, Buchhaltung — Ihre Partner-Schlüssel",
    trC2d: "Als „konfigurieren“ ausgewiesen, nie ein vorgetäuschter Erfolg",

    s1l: "pro Woche zurück, pro Makler",
    s2l: "Datenstandort, standardmässig",
    s3l: "Provision auf Ihre Abschlüsse",
    s4l: "Erfolgsbilanz, kein Pitch",

    bkEyebrow: "Überzeugen Sie sich selbst",
    bkH2: "Demo mit echten Daten buchen.",
    bkP:
      "Eine vorbefüllte Umgebung — volles Portfolio, echte Pipeline, jede Funktion live. Termin wählen oder uns eine Nachricht schicken, dann kommen wir zu Ihnen.",
    bkCalTitle: "Termin wählen",
    calLoading: "Kalender wird geladen…",
    calFallback:
      "Kalender noch nicht eingerichtet — nutzen Sie das Formular, wir senden Ihnen innerhalb eines Werktags einen Link.",
    slotChoose: "Tag und Uhrzeit wählen",
    slotBtn: "Diesen Termin anfragen",
    slotHint:
      "Wir bestätigen Ihren Termin per E-Mail innerhalb eines Werktags — hier wird nichts gespeichert.",
    slotConfirm:
      "E-Mail wird geöffnet — senden Sie sie, wir bestätigen innerhalb eines Werktags.",
    fTitle: "Oder eine Nachricht senden",
    fName: "Name",
    fNamePh: "Sophie Müller",
    fAgency: "Agentur",
    fAgencyPh: "Alpine Immobilien AG",
    fEmail: "E-Mail",
    fEmailPh: "sophie@agentur.ch",
    fMsg: "Was möchten Sie sehen?",
    fMsgPh: "Wir verwalten ~60 Objekte und wollen Admin-Zeit senken.",
    fSubmit: "Nachricht senden",
    fNote:
      'Beim Senden öffnet sich Ihr E-Mail-Programm vorausgefüllt — auf dieser Seite wird nichts gespeichert. Lieber per E-Mail? <a href="mailto:hello@casanext.ch">hello@casanext.ch</a>',

    ftTag: "Die Immobilien-Plattform, die Schweizer Makler wirklich nutzen wollen.",
    ftCol1: "Produkt",
    ftCol2: "Beleg",
    ftCol3: "Unternehmen",
    ftContact: "Kontakt",
    ftMade: "Hergestellt in der Schweiz · Daten bleiben in der CH",

    rSending: "Wird gesendet…",
    rThanks: "Danke — wir melden uns innerhalb eines Werktags.",
    rErr: "Automatisches Senden fehlgeschlagen. Schreiben Sie an hello@casanext.ch.",
    rOpening: "E-Mail-Programm wird geöffnet…",
    rMailSubject: "Casanext Demo",
    rMailName: "Name",
    rMailAgency: "Agentur",
    rMailEmail: "E-Mail",
    rMailDefault: "Ich hätte gerne eine Demo.",

    chatLauncher: "Fragen",
    chatTitle: "Casanext-Assistent",
    chatIntro: "Hallo — ich führe Sie durch diese Seite. Was möchten Sie wissen?",
    chatPh: "Fragen zu Produkt, Daten, Preis…",
    chatSend: "Senden",
    chatClose: "Schliessen",
    chatJump: "Dorthin springen",
    chatFallback:
      "Ich verweise Sie gern auf den passenden Teil dieser Seite — wählen Sie oben ein Thema oder schreiben Sie an hello@casanext.ch.",
    qpWhat: "Was kann es?",
    qpAI: "Was ist an der KI anders?",
    qpData: "Sind meine Daten sicher?",
    qpPrice: "Wie ist die Preisgestaltung?",
    qpLang: "Welche Sprachen?",
    qpDemo: "Demo buchen",
    aLang:
      "Das Produkt und diese Seite gibt es auf Deutsch, Französisch, Italienisch und Englisch — oben jederzeit umschaltbar.",
    aDemo: "Gerne — richten wir das gleich hier ein.",
    bkAskName: "Gern. Wie heissen Sie?",
    bkAskEmail: "Danke, {name}. Unter welcher E-Mail erreichen wir Sie am besten?",
    bkBadEmail:
      "Das sieht nicht nach einer E-Mail aus — bitte nochmals eingeben?",
    bkAskWhen:
      "Bevorzugter Tag/Zeit oder Kontext für die Demo? („skip“ eingeben, um es offen zu lassen)",
    bkConfirm:
      "Bereit. Tippen Sie unten, um Ihre Demo-Anfrage zu senden — es öffnet Ihr E-Mail-Programm, hier wird nichts gespeichert.",
    bkSendBtn: "Demo-Anfrage senden",
    bkOpened:
      "Ihr E-Mail-Programm ist offen — senden Sie die Nachricht, wir bestätigen einen Termin innerhalb eines Werktags.",
    bkCalOpening: "Buchungskalender wird geöffnet…",
    bkSkip: "skip",
  },

  fr: {
    htmlLang: "fr",
    metaTitle: "Casanext — la plateforme qui sait déjà quoi faire ensuite",
    metaDesc:
      "Une plateforme immobilière nativement IA pour courtiers, agences, promoteurs et gérances suisses. Conçue autour de l'IA dès le premier jour, pas rajoutée après. De l'équipe derrière CampOne — en production.",
    ogTitle: "Casanext — la plateforme qui sait déjà quoi faire ensuite",
    ogDesc:
      "Nativement IA dès la première ligne. De l'équipe derrière CampOne, en production. Réservez une démo.",

    navWhy: "Pourquoi Casanext",
    navPlatform: "Plateforme",
    navProof: "Preuve",
    navTrust: "Suisse & honnête",
    navLogin: "Se connecter",
    navBook: "Réserver une démo",

    heroPill: "De l'équipe derrière CampOne — en production",
    heroTitle: 'La plateforme immobilière qui sait déjà<br /><span class="grad">quoi faire ensuite.</span>',
    heroSub:
      "La plupart des outils ont ajouté l'IA l'an dernier. Casanext a été conçu autour d'elle dès le premier jour — au lieu d'un chatbot collé à un tableau de bord, vous avez un copilote qui connaît vraiment vos biens, votre pipeline et ce qui doit arriver avant même vous. Courtier indépendant ou agence multi-sites, c'est pareil.",
    heroCtaPrimary: "Réserver une démo",
    heroCtaSecondary: "Pourquoi les courtiers changent",
    heroFineprint: "Pas un rajout. Nativement IA dès la première ligne.",

    panelTab: "Pipeline · aujourd'hui",
    k1l: "valeur du pipeline",
    k2l: "visites cette semaine",
    k3l: "mandats qui expirent",
    r1: "Famille Brunner → Zurich 4,5 p.",
    r1t: "Offre",
    r2: "Mandat Bühler — rapport trimestriel dû",
    r2t: "Action",
    r3: "Léa Dubois — visite jeu. 18h30",
    r3t: "Réservé",
    float1: "14 heures / semaine récupérées pour vendre, pas l'admin",
    float2: "En ligne dès le premier jour — pas un diaporama",

    proofLabel: "Des preuves, pas des promesses",
    proofLine:
      'Conçu par l\'équipe derrière <a href="https://campone.ch" target="_blank" rel="noopener"><b>CampOne</b></a> — une plateforme <b>en ligne, en production et utilisée chaque jour</b>. Nous livrons des logiciels dont dépendent de vrais opérateurs, puis nous les maintenons. Casanext, c\'est la même rigueur, appliquée à l\'immobilier suisse.',

    whyEyebrow: "Pourquoi les courtiers choisissent Casanext",
    whyH2: "Quatre raisons qui en font une décision différente.",
    whyP:
      "Pas une liste de fonctionnalités — les choses qui changent vraiment si votre agence gagne plus de mandats et perd moins de temps.",
    why1H: "Une équipe qui livre et qui maintient",
    why1P:
      "CampOne est en production et utilisé chaque jour. Nous ne faisons pas de démo creuse — nous exploitons des logiciels dont les gens dépendent. Vous achetez un historique, pas une feuille de route.",
    why2H: "Vos données restent en Suisse",
    why2P:
      "Les données personnelles des clients ne quittent jamais le pays — l'IA tourne par défaut sur une infrastructure hébergée en Suisse. Une vraie réponse quand un propriétaire demande où sont ses données.",
    why3H: "Une ingénierie honnête",
    why3P:
      "Chaque écran est soit câblé de bout en bout, soit il indique clairement ce qu'il faut connecter. Aucun bouton qui simule un succès. La démo est le produit.",
    why4H: "Tarifé comme un outil, pas comme un impôt",
    why4P:
      "Un abonnement fixe. Aucune commission sur vos transactions, aucune surprise d'usage. Votre succès vous appartient.",

    platEyebrow: "La plateforme",
    platH2: "Une plateforme pour tout le cycle de commercialisation.",
    platP:
      "Pas juste un CRM. Gérer, publier, commercialiser et gagner des mandats — pour courtiers indépendants, agences multi-sites, promoteurs de neuf et gérances. L'IA partout dedans.",
    pf1H: "Gérer",
    pf1P: "CRM, pipeline, visites, mandats, documents, analyses en direct — le travail quotidien du courtier, rapide sur du volume réel.",
    pf2H: "Publier partout",
    pf2P: "Une passerelle SwissRETS/IDX vers 20+ portails et votre propre site — plus l'import des vacances depuis les logiciels de gérance.",
    pf3H: "Sites d'agence",
    pf3P: "Sites thématisables, responsives, multilingues alimentés par vos annonces en direct — SEO intégré, édition dans le navigateur.",
    pf4H: "Commercialisation de projets",
    pf4P: "Microsites de neuf avec grille de disponibilité des lots en direct et analytics, reliés directement au projet.",
    pf5H: "Gagner des mandats",
    pf5P: "Génération de leads propriétaires : widgets d'estimation, guides, tunnels e-mail et réactivation des contacts dormants — pas seulement la gestion d'affaires.",
    pf6H: "Connecter",
    pf6P: "Une couche d'adaptateurs : portails, mail, estimation (IAZI), médias / 360°, signature — chacun réel, ou honnêtement signalé.",

    coEyebrow: "Nativement IA, pas rajouté",
    coH2: 'Le copilote mène le flux. <span class="grad">Vous gardez le jugement.</span>',
    coP:
      "Chaque flux passe par le copilote — ce n'est pas une fenêtre de chat dans un coin. Il surveille tout le pipeline et propose le prochain pas : relancer un lead froid, envoyer un créneau de visite, signaler un bien qui stagne, produire le rapport propriétaire dû. Il rédige ; rien ne quitte votre agence tant que vous ne l'avez pas dit.",
    coT1: "Flux complet, copilote complet — chaque écran, pas un panneau latéral",
    coT2: "N'importe quel modèle — Infomaniak, Anthropic, OpenAI — bascule en un clic",
    coT3: "N'importe quelle intégration — une couche d'adaptateurs pour portails, mail, estimation, signature",
    coT4: "Pour tous — du courtier seul à l'agence multi-sites",
    coT5: "Brouillon uniquement par défaut ; l'envoi auto est opt-in, par règle",
    coQHead: "Actions suggérées",
    coQBadge: "en attente de vous",
    coQ1b: "Relancer",
    coQ1: "Markus Keller — silencieux 9 jours",
    coQ2b: "Réajuster le prix",
    coQ2: "Wollishofen 3,5 p. — 0 visite / 21 j",
    coQ3b: "Rapport propriétaire",
    coQ3: "Mandat Bühler — dû dans 14 j",
    coQDraft: "brouillon prêt",
    coQCta: "Vérifier & valider",

    trEyebrow: "Suisse & honnête",
    trH2: "Ce que vous voyez, c'est ce qui marche.",
    trP:
      "Deux engagements sur lesquels nous ne cédons pas : les données de vos clients restent en Suisse, et rien dans le produit ne fait semblant de marcher quand ce n'est pas le cas.",
    trC1H: "Réel, de bout en bout",
    trC1a: "Tout le CRUD : biens, contacts, leads, visites, documents",
    trC1b: "Rédaction, traduction, capture, mise en relation — en direct",
    trC1c: "Boîte unifiée, vrais rapports, dépôt de documents",
    trC1d: "Hébergé en Suisse par défaut ; choisissez votre fournisseur de modèle",
    trC2H: "Honnêtement signalé",
    trC2a: "Portails d'annonces — connectez votre propre compte éditeur",
    trC2b: "Gmail / Microsoft 365 / IMAP — connecter pour activer",
    trC2c: "Estimation, signature électronique, comptabilité — vos clés partenaires",
    trC2d: "Affiché comme « à configurer », jamais un faux succès",

    s1l: "par semaine récupérées, par courtier",
    s2l: "résidence des données, par défaut",
    s3l: "de commission sur vos affaires",
    s4l: "un historique, pas un pitch",

    bkEyebrow: "Voyez par vous-même",
    bkH2: "Réservez une démo sur de vraies données.",
    bkP:
      "Un environnement pré-rempli — portefeuille complet, vrai pipeline, chaque fonction en direct. Choisissez un créneau, ou écrivez-nous et nous venons à vous.",
    bkCalTitle: "Choisir un créneau",
    calLoading: "Chargement du calendrier…",
    calFallback:
      "Calendrier pas encore configuré — utilisez le formulaire, nous vous envoyons un lien sous un jour ouvré.",
    slotChoose: "Choisissez un jour et une heure",
    slotBtn: "Demander ce créneau",
    slotHint:
      "Nous confirmons votre créneau par e-mail sous un jour ouvré — rien n'est stocké ici.",
    slotConfirm:
      "Ouverture de l'e-mail — envoyez-le, nous confirmons sous un jour ouvré.",
    fTitle: "Ou envoyez un message",
    fName: "Nom",
    fNamePh: "Sophie Müller",
    fAgency: "Agence",
    fAgencyPh: "Alpine Immobilien AG",
    fEmail: "E-mail",
    fEmailPh: "sophie@agence.ch",
    fMsg: "Que souhaitez-vous voir ?",
    fMsgPh: "Nous gérons ~60 biens et voulons réduire le temps admin.",
    fSubmit: "Envoyer le message",
    fNote:
      'L\'envoi ouvre votre messagerie pré-remplie — rien n\'est stocké sur cette page. Plutôt par e-mail ? <a href="mailto:hello@casanext.ch">hello@casanext.ch</a>',

    ftTag: "La plateforme immobilière que les courtiers suisses veulent vraiment utiliser.",
    ftCol1: "Produit",
    ftCol2: "Preuve",
    ftCol3: "Entreprise",
    ftContact: "Contact",
    ftMade: "Conçu en Suisse · les données restent en CH",

    rSending: "Envoi…",
    rThanks: "Merci — nous revenons vers vous sous un jour ouvré.",
    rErr: "Envoi automatique impossible. Écrivez-nous à hello@casanext.ch.",
    rOpening: "Ouverture de votre messagerie…",
    rMailSubject: "Démo Casanext",
    rMailName: "Nom",
    rMailAgency: "Agence",
    rMailEmail: "E-mail",
    rMailDefault: "Je souhaite une démo.",

    chatLauncher: "Poser",
    chatTitle: "Assistant Casanext",
    chatIntro: "Bonjour — je vous guide sur cette page. Que souhaitez-vous savoir ?",
    chatPh: "Posez une question : produit, données, prix…",
    chatSend: "Envoyer",
    chatClose: "Fermer",
    chatJump: "M'y emmener",
    chatFallback:
      "Je peux vous orienter vers la bonne partie de cette page — choisissez un sujet ci-dessus ou écrivez à hello@casanext.ch.",
    qpWhat: "Que fait-il ?",
    qpAI: "En quoi l'IA diffère ?",
    qpData: "Mes données sont-elles sûres ?",
    qpPrice: "Quel est le tarif ?",
    qpLang: "Quelles langues ?",
    qpDemo: "Réserver une démo",
    aLang:
      "Le produit et ce site sont en allemand, français, italien et anglais — changez à tout moment en haut de la page.",
    aDemo: "Avec plaisir — organisons cela ici même.",
    bkAskName: "Avec plaisir. Quel est votre nom ?",
    bkAskEmail:
      "Merci, {name}. Quelle est la meilleure adresse e-mail pour vous joindre ?",
    bkBadEmail:
      "Cela ne ressemble pas à un e-mail — pouvez-vous le ressaisir ?",
    bkAskWhen:
      "Un jour/horaire ou un contexte pour la démo ? (tapez « skip » pour laisser ouvert)",
    bkConfirm:
      "C'est prêt. Touchez ci-dessous pour envoyer votre demande de démo — votre messagerie s'ouvre, rien n'est stocké ici.",
    bkSendBtn: "Envoyer la demande de démo",
    bkOpened:
      "Votre messagerie est ouverte — envoyez le message, nous confirmons un créneau sous un jour ouvré.",
    bkCalOpening: "Ouverture du calendrier de réservation…",
    bkSkip: "skip",
  },

  it: {
    htmlLang: "it",
    metaTitle: "Casanext — la piattaforma che sa già cosa fare dopo",
    metaDesc:
      "Una piattaforma immobiliare nativa IA per mediatori, agenzie, sviluppatori e amministrazioni svizzere. Costruita attorno all'IA dal primo giorno, non aggiunta dopo. Dal team dietro CampOne — in produzione.",
    ogTitle: "Casanext — la piattaforma che sa già cosa fare dopo",
    ogDesc:
      "Nativo IA dalla prima riga. Dal team dietro CampOne, in produzione. Prenota una demo.",

    navWhy: "Perché Casanext",
    navPlatform: "Piattaforma",
    navProof: "Prove",
    navTrust: "Svizzero & onesto",
    navLogin: "Accedi",
    navBook: "Prenota una demo",

    heroPill: "Dal team dietro CampOne — in produzione",
    heroTitle: 'La piattaforma immobiliare che sa già<br /><span class="grad">cosa fare dopo.</span>',
    heroSub:
      "La maggior parte degli strumenti ha aggiunto l'IA l'anno scorso. Casanext è stato costruito attorno a essa dal primo giorno — invece di un chatbot incollato a una dashboard, hai un copilota che conosce davvero i tuoi immobili, la tua pipeline e cosa deve succedere prima ancora di te. Mediatore singolo o agenzia con più filiali, è lo stesso.",
    heroCtaPrimary: "Prenota una demo",
    heroCtaSecondary: "Perché i mediatori cambiano",
    heroFineprint: "Non un'aggiunta. Nativo IA dalla prima riga.",

    panelTab: "Pipeline · oggi",
    k1l: "valore della pipeline",
    k2l: "visite questa settimana",
    k3l: "mandati in scadenza",
    r1: "Famiglia Brunner → Zurigo 4,5 loc.",
    r1t: "Offerta",
    r2: "Mandato Bühler — rapporto trimestrale dovuto",
    r2t: "Azione",
    r3: "Léa Dubois — visita gio 18:30",
    r3t: "Prenotato",
    float1: "14 ore / settimana di nuovo per vendere, non per l'admin",
    float2: "Online dal primo giorno — non una presentazione",

    proofLabel: "Prove, non promesse",
    proofLine:
      'Costruito dal team dietro <a href="https://campone.ch" target="_blank" rel="noopener"><b>CampOne</b></a> — una piattaforma <b>online, in produzione e usata ogni giorno</b>. Realizziamo software su cui contano operatori veri, poi lo manteniamo. Casanext è la stessa disciplina, applicata all\'immobiliare svizzero.',

    whyEyebrow: "Perché i mediatori scelgono Casanext",
    whyH2: "Quattro motivi per cui è una decisione diversa.",
    whyP:
      "Non un elenco di funzioni — le cose che cambiano davvero se la tua agenzia vince più mandati e perde meno tempo.",
    why1H: "Un team che consegna e lo tiene in funzione",
    why1P:
      "CampOne è in produzione e in uso quotidiano. Non mostriamo fumo — gestiamo software su cui le persone contano. Compri un track record, non una roadmap.",
    why2H: "I tuoi dati restano in Svizzera",
    why2P:
      "I dati personali dei clienti non lasciano mai il paese — l'IA gira per impostazione predefinita su infrastruttura ospitata in Svizzera. Una risposta vera quando un proprietario chiede dove sono i suoi dati.",
    why3H: "Ingegneria onesta",
    why3P:
      "Ogni schermata è collegata end-to-end oppure dice chiaramente cosa connettere. Nessun pulsante che finge un successo. La demo è il prodotto.",
    why4H: "Prezzo da strumento, non da tassa",
    why4P:
      "Un abbonamento fisso. Nessuna commissione sulle tue chiusure, nessuna sorpresa d'uso. Il tuo successo è tuo.",

    platEyebrow: "La piattaforma",
    platH2: "Una piattaforma per tutto il ciclo di commercializzazione.",
    platP:
      "Non solo un CRM. Gestire, pubblicare, commercializzare e vincere mandati — per mediatori singoli, agenzie con più filiali, sviluppatori di nuove costruzioni e amministrazioni immobiliari. L'IA dentro a tutto.",
    pf1H: "Gestire",
    pf1P: "CRM, pipeline, visite, mandati, documenti, analisi in tempo reale — il lavoro quotidiano del mediatore, veloce su volumi reali.",
    pf2H: "Pubblicare ovunque",
    pf2P: "Un gateway SwissRETS/IDX verso 20+ portali e il tuo sito — più l'import degli sfitti dai gestionali immobiliari.",
    pf3H: "Siti d'agenzia",
    pf3P: "Siti personalizzabili, responsive, multilingue alimentati dai tuoi immobili live — SEO integrata, modificabili nel browser.",
    pf4H: "Marketing di progetto",
    pf4P: "Microsite per nuove costruzioni con griglia di disponibilità delle unità in tempo reale e analytics, collegati al progetto.",
    pf5H: "Vincere mandati",
    pf5P: "Lead generation proprietari: widget di valutazione, guide, funnel e-mail e riattivazione dei contatti dormienti — non solo gestione delle trattative.",
    pf6H: "Connettere",
    pf6P: "Un solo strato di adattatori: portali, mail, valutazione (IAZI), media / 360°, firma — ciascuno reale, oppure onestamente segnalato.",

    coEyebrow: "Nativo IA, non aggiunto sopra",
    coH2: 'Il copilota guida il flusso. <span class="grad">Tu mantieni il giudizio.</span>',
    coP:
      "Ogni flusso passa per il copilota — non è una chat in un angolo. Osserva l'intera pipeline e propone la prossima mossa: ricontattare un lead freddo, inviare uno slot di visita, segnalare un immobile fermo, preparare il rapporto al proprietario in scadenza. Redige; nulla lascia la tua agenzia finché non lo dici tu.",
    coT1: "Flusso completo, copilota completo — ogni schermata, non un pannello laterale",
    coT2: "Qualsiasi modello — Infomaniak, Anthropic, OpenAI — cambio con un clic",
    coT3: "Qualsiasi integrazione — un solo strato di adattatori per portali, mail, valutazione, firma",
    coT4: "Per chiunque — dal mediatore singolo all'agenzia con più filiali",
    coT5: "Solo bozza per impostazione predefinita; l'invio automatico è opt-in, per regola",
    coQHead: "Azioni suggerite",
    coQBadge: "in attesa di te",
    coQ1b: "Ricontatta",
    coQ1: "Markus Keller — silenzio da 9 giorni",
    coQ2b: "Riprezza",
    coQ2: "Wollishofen 3,5 loc. — 0 visite / 21 g",
    coQ3b: "Rapporto proprietario",
    coQ3: "Mandato Bühler — dovuto tra 14 g",
    coQDraft: "bozza pronta",
    coQCta: "Rivedi & approva",

    trEyebrow: "Svizzero & onesto",
    trH2: "Ciò che vedi è ciò che funziona.",
    trP:
      "Due impegni su cui non transigiamo: i dati dei tuoi clienti restano in Svizzera e nulla nel prodotto finge di funzionare quando non lo fa.",
    trC1H: "Reale, end-to-end",
    trC1a: "Tutto il CRUD: immobili, contatti, lead, visite, documenti",
    trC1b: "Redazione, traduzione, acquisizione, abbinamento — live",
    trC1c: "Casella unificata, reportistica reale, upload documenti",
    trC1d: "Ospitato in Svizzera per impostazione predefinita; scegli il fornitore del modello",
    trC2H: "Onestamente segnalato",
    trC2a: "Portali di annunci — collega il tuo account editore",
    trC2b: "Gmail / Microsoft 365 / IMAP — connetti per attivare",
    trC2c: "Valutazione, firma elettronica, contabilità — le tue chiavi partner",
    trC2d: "Mostrato come «configura», mai un finto successo",

    s1l: "a settimana recuperate, per mediatore",
    s2l: "residenza dei dati, per impostazione",
    s3l: "di commissione sui tuoi affari",
    s4l: "un track record, non un pitch",

    bkEyebrow: "Guarda tu stesso",
    bkH2: "Prenota una demo su dati veri.",
    bkP:
      "Un ambiente precaricato — portafoglio completo, pipeline reale, ogni funzione live. Scegli un orario, oppure scrivici e veniamo da te.",
    bkCalTitle: "Scegli un orario",
    calLoading: "Caricamento calendario…",
    calFallback:
      "Calendario non ancora configurato — usa il modulo e ti inviamo un link entro un giorno lavorativo.",
    slotChoose: "Scegli giorno e ora",
    slotBtn: "Richiedi questo orario",
    slotHint:
      "Confermiamo il tuo orario via e-mail entro un giorno lavorativo — qui non si salva nulla.",
    slotConfirm:
      "Apertura e-mail — invialo, confermiamo entro un giorno lavorativo.",
    fTitle: "Oppure invia un messaggio",
    fName: "Nome",
    fNamePh: "Sophie Müller",
    fAgency: "Agenzia",
    fAgencyPh: "Alpine Immobilien AG",
    fEmail: "E-mail",
    fEmailPh: "sophie@agenzia.ch",
    fMsg: "Cosa vorresti vedere?",
    fMsgPh: "Gestiamo ~60 immobili e vogliamo ridurre il tempo admin.",
    fSubmit: "Invia messaggio",
    fNote:
      'L\'invio apre il tuo client e-mail precompilato — nulla viene salvato su questa pagina. Preferisci l\'e-mail? <a href="mailto:hello@casanext.ch">hello@casanext.ch</a>',

    ftTag: "La piattaforma immobiliare che i mediatori svizzeri vogliono davvero usare.",
    ftCol1: "Prodotto",
    ftCol2: "Prove",
    ftCol3: "Azienda",
    ftContact: "Contatto",
    ftMade: "Realizzato in Svizzera · i dati restano in CH",

    rSending: "Invio…",
    rThanks: "Grazie — ti ricontattiamo entro un giorno lavorativo.",
    rErr: "Invio automatico non riuscito. Scrivici a hello@casanext.ch.",
    rOpening: "Apertura del client e-mail…",
    rMailSubject: "Demo Casanext",
    rMailName: "Nome",
    rMailAgency: "Agenzia",
    rMailEmail: "E-mail",
    rMailDefault: "Vorrei una demo.",

    chatLauncher: "Chiedi",
    chatTitle: "Assistente Casanext",
    chatIntro: "Ciao — ti guido in questa pagina. Cosa vuoi sapere?",
    chatPh: "Chiedi di prodotto, dati, prezzo…",
    chatSend: "Invia",
    chatClose: "Chiudi",
    chatJump: "Portami lì",
    chatFallback:
      "Posso indirizzarti alla parte giusta di questa pagina — scegli un tema sopra o scrivi a hello@casanext.ch.",
    qpWhat: "Cosa fa?",
    qpAI: "In cosa è diversa l'IA?",
    qpData: "I miei dati sono al sicuro?",
    qpPrice: "Come è il prezzo?",
    qpLang: "Quali lingue?",
    qpDemo: "Prenota una demo",
    aLang:
      "Il prodotto e questo sito sono in tedesco, francese, italiano e inglese — cambia quando vuoi in alto nella pagina.",
    aDemo: "Volentieri — organizziamola qui.",
    bkAskName: "Volentieri. Come ti chiami?",
    bkAskEmail: "Grazie, {name}. Qual è la migliore e-mail per contattarti?",
    bkBadEmail: "Non sembra un'e-mail — puoi reinserirla?",
    bkAskWhen:
      "Un giorno/orario o contesto per la demo? (scrivi “skip” per lasciare aperto)",
    bkConfirm:
      "Pronto. Tocca qui sotto per inviare la richiesta di demo — si apre il client e-mail, qui non si salva nulla.",
    bkSendBtn: "Invia richiesta demo",
    bkOpened:
      "Il client e-mail è aperto — invia il messaggio, confermiamo uno slot entro un giorno lavorativo.",
    bkCalOpening: "Apertura del calendario di prenotazione…",
    bkSkip: "skip",
  },
};
