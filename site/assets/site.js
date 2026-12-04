/* trxnpop.com effects: scroll reveals, the industry picker, the morning brief,
   card spotlights, button bursts, the contact form, and the optional weekday accent.
   Everything degrades to a plain, fully visible page without JS or with reduced motion. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const root = document.documentElement;
  root.classList.add("js");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;
  const params = new URLSearchParams(location.search);

  /* ---------- Weekday accent (off unless switched on) ----------
     Layout, logo, fonts and buttons never move; only the accent color and the day chip change.
     Switch it on for everyone by setting data-weekday="on" on <html>.
     Preview it any time with ?day=mon … ?day=fri (or ?day=today). */
  const DAYS = {
    mon: { name: "Monday",    pop: "#FF4A1C", text: "#C2380F", dark: "#FF7A52" },
    tue: { name: "Tuesday",   pop: "#FFB020", text: "#8A5A00", dark: "#FFC24D" },
    wed: { name: "Wednesday", pop: "#35D49A", text: "#0B7A4B", dark: "#45E0A6" },
    thu: { name: "Thursday",  pop: "#7C9CFF", text: "#2F50C8", dark: "#9DB4FF" },
    fri: { name: "Friday",    pop: "#FF6FB5", text: "#B0216B", dark: "#FF8CC4" }
  };
  const keys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  let dayKey = params.get("day");
  if (dayKey === "today" || (!dayKey && root.dataset.weekday === "on")) dayKey = keys[new Date().getDay()];
  const day = DAYS[dayKey];
  if (day) {
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.style.setProperty("--pop", day.pop);
    root.style.setProperty("--pop-text", dark ? day.dark : day.text);
    const chip = $("#day-chip");
    if (chip) { chip.textContent = day.name + " edition"; chip.hidden = false; }
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", day.pop);
  }

  /* ---------- Morning brief: today's weekday, items arrive one by one ---------- */
  const brief = $("#brief");
  if (brief) {
    const d = new Date(), wd = d.getDay();
    const label = (wd === 0 || wd === 6) ? "Mon" : d.toLocaleDateString("en-US", { weekday: "short" });
    const bd = $("#brief-day");
    if (bd) bd.textContent = label + " · 7:30 AM";
    const items = $$(".brief-item", brief);
    if (calm) items.forEach((el) => el.classList.add("in"));
    else items.forEach((el, i) => setTimeout(() => el.classList.add("in"), 900 + i * 450));
  }

  /* ---------- Scroll reveals ---------- */
  const revealEls = $$(".reveal");
  if ("IntersectionObserver" in window && !calm) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));
  } else revealEls.forEach((el) => el.classList.add("in"));

  /* ---------- Industry picker ---------- */
  const picker = $(".picker");
  if (picker) {
    const tabs = $$('[role="tab"]', picker), stage = $(".stage");
    function select(tab, focus) {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", on);
        t.tabIndex = on ? 0 : -1;
        const p = document.getElementById(t.getAttribute("aria-controls"));
        p.hidden = !on;
        if (on) {
          stage.style.setProperty("--tint", t.dataset.tint);
          p.classList.remove("enter"); void p.offsetWidth; if (!calm) p.classList.add("enter");
        }
      });
      if (focus) tab.focus();
    }
    // Links like /?v=staffing open that industry (the query string and UTM tags stay as they are).
    const v = params.get("v"), vt = v && document.getElementById("tab-" + v);
    if (vt) select(vt);
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (e) => {
        const n = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (n) { e.preventDefault(); select(tabs[(i + n + tabs.length) % tabs.length], true); }
        if (e.key === "Home") { e.preventDefault(); select(tabs[0], true); }
        if (e.key === "End") { e.preventDefault(); select(tabs[tabs.length - 1], true); }
      });
    });
  }

  /* ---------- Card spotlight + gentle tilt on the brief ---------- */
  if (fine && !calm) {
    $$(".cap").forEach((c) => c.addEventListener("pointermove", (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty("--x", (e.clientX - r.left) + "px");
      c.style.setProperty("--y", (e.clientY - r.top) + "px");
    }));
    const orb = $(".orb");
    if (orb) window.addEventListener("pointermove", (e) => {
      orb.style.translate = ((e.clientX / innerWidth - 0.5) * 40).toFixed(1) + "px " + ((e.clientY / innerHeight - 0.5) * 40).toFixed(1) + "px";
    }, { passive: true });
  }

  /* ---------- Steps: the line fills as they come into view ---------- */
  // (handled by .reveal + .in; the ::before line keys off .in)

  /* ---------- Pop burst on orange buttons ---------- */
  function pop(x, y) {
    if (calm) return;
    for (let i = 0; i < 14; i++) {
      const d = document.createElement("span");
      d.className = "burst-dot" + (i % 4 === 0 ? " ink" : "");
      const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.4, dist = 40 + Math.random() * 50;
      d.style.left = x + "px"; d.style.top = y + "px";
      d.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      d.style.setProperty("--dy", Math.sin(ang) * dist + "px");
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 750);
    }
  }
  $$(".btn.pop").forEach((b) => b.addEventListener("click", (e) => {
    const r = b.getBoundingClientRect();
    pop(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
  }));

  /* ---------- Analytics: count booking clicks as leads ---------- */
  $$('a[href*="calendly.com"]').forEach((a) => a.addEventListener("click", () => {
    if (window.gtag) gtag("event", "generate_lead", { method: "calendly", page: location.pathname });
  }));

  /* ---------- Links that preselect the contact form's type ---------- */
  $$("a[data-type]").forEach((a) => a.addEventListener("click", () => {
    const sel = $("#f-type");
    if (sel) sel.value = a.dataset.type;
  }));


  /* ---------- Live redesign preview ----------
     The visitor enters their website. /api/brand (a free Netlify Function, no AI) reads it and returns
     their name, logo, colors, headline, services, city, phone and photo. Everything they see is set with
     textContent or as an image URL, never as HTML. If their site can't be read, they fill it in by hand. */
  const rd = $("#rd");
  if (rd) {
    const IND = {
      trades: { label: "Commercial contractor or trade", head: (n, c) => `Commercial work in ${c || "your area"}, done right and on schedule.`, sub: "Tenant improvements, service contracts and emergency calls for property managers and general contractors.", cta: "Request a walkthrough", band: "Have a project coming up?", svcs: ["Tenant improvements", "Service contracts", "Design-build", "Emergency service"], buyer: "Facilities director, regional property group", why: "replied about after-hours service calls and wants pricing for three buildings", warm: "A general contractor asked whether you can take on a project starting in March." },
      staffing: { label: "Recruiting or staffing firm", head: (n, c) => `The right people for ${c || "your"} teams, faster.`, sub: "Contract, contract-to-hire and direct placement for teams that can't afford an empty seat.", cta: "Tell us about a role", band: "Hiring this quarter?", svcs: ["Contract staffing", "Direct hire", "Executive search", "Workforce planning"], buyer: "VP of Operations, growing manufacturer", why: "has had two roles open for six weeks and wants to talk through options", warm: "An HR manager asked whether you cover second-shift roles." },
      msp: { label: "MSP or IT services", head: (n, c) => `IT that just works for ${c || "local"} businesses.`, sub: "Help desk, security and cloud for growing offices, with a real person who picks up the phone.", cta: "Book an IT assessment", band: "Tired of IT surprises?", svcs: ["Managed IT", "Cybersecurity", "Microsoft 365 & cloud", "Help desk"], buyer: "Office manager, 45-person law firm", why: "their IT contract renews in February and they want a second opinion", warm: "A practice owner asked whether you handle email security." },
      pro: { label: "Professional services", head: (n, c) => `Clear numbers for founders who want to grow.`, sub: "Fractional finance, accounting and advisory for companies that have outgrown spreadsheets.", cta: "Schedule a consult", band: "Ready for numbers you can trust?", svcs: ["Fractional CFO", "Bookkeeping & tax", "Forecasting", "Board reporting"], buyer: "CEO, Series A software company", why: "is building a board deck and needs a finance lead", warm: "A founder asked whether you work with companies under 30 people." },
      other: { label: "Something else", head: (n, c) => `${n || "Your business"}: the team ${c ? c + " " : ""}calls when it has to be done right.`, sub: "Tell people what you do, who it's for, and why they should pick you.", cta: "Get in touch", band: "Let's talk about your project.", svcs: ["Your main service", "Your second service", "Your guarantee", "Your service area"], buyer: "Owner, local business", why: "replied to Monday's note and wants to talk next week", warm: "A prospect asked about your availability this month." }
    };
    const st = { brand: null, ind: "trades", color: "", colors: [], style: "modern", name: "", head: "", headEdited: false };
    const clean = (x) => String(x || "").replace(/\s+/g, " ").trim();

    // ---- color helpers ----
    const rgbOf = (hex) => { const h = hex.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
    const lum = (hex) => { const c = rgbOf(hex).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    const textOn = (hex) => (lum(hex) > .38 ? "#111111" : "#FFFFFF");
    const hueOf = (hex) => { const [r, g, b] = rgbOf(hex).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
    const satOf = (hex) => { const [r, g, b] = rgbOf(hex).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); };
    const toHex = (r, g, b) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
    // A darker shade so white text on the main color stays readable.
    function deepen(hex) { let [r, g, b] = rgbOf(hex); while (lum(toHex(r, g, b)) > .2 && r + g + b > 30) { r *= .9; g *= .9; b *= .9; } return toHex(r, g, b); }

    // Read the logo's own colors through our image pass-through (pixels from another site can't be read directly).
    function logoColors(src) {
      return new Promise((resolve) => {
        if (!src) return resolve([]);
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const c = document.createElement("canvas"), w = (c.width = 64), h = (c.height = Math.max(8, Math.round(64 * img.naturalHeight / Math.max(1, img.naturalWidth))));
            const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
            const d = x.getImageData(0, 0, w, h).data, bins = new Map();
            for (let i = 0; i < d.length; i += 4) {
              if (d[i + 3] < 160) continue;
              const hex = toHex(d[i] & 0xF0 | 8, d[i + 1] & 0xF0 | 8, d[i + 2] & 0xF0 | 8), s = satOf(hex), l = lum(hex);
              if (s < .3 || l > .7 || l < .02) continue;
              bins.set(hex, (bins.get(hex) || 0) + 1);
            }
            resolve([...bins.entries()].sort((a, b) => b[1] - a[1]).filter((e) => e[1] > 6).map((e) => e[0]).slice(0, 4));
          } catch (e) { resolve([]); }
        };
        img.onerror = () => resolve([]);
        img.src = src.startsWith("data:image/svg+xml,") ? src : "/api/brand?img=" + encodeURIComponent(src);
        setTimeout(() => resolve([]), 5000);
      });
    }
    // Keep colors that are clearly different from each other.
    function distinct(list) { const out = []; list.forEach((c) => { if (c && !out.some((o) => { const d = Math.abs(hueOf(o) - hueOf(c)); return Math.min(d, 360 - d) < 18 && Math.abs(lum(o) - lum(c)) < .12; })) out.push(c); }); return out; }

    // ---- render ----
    function render(swap) {
      const b = st.brand || {}, t = IND[st.ind], name = clean(st.name) || "Your Business";
      const city = clean(b.city), region = clean(b.region);
      const p = st.color || "#1F3DD1";
      const s2 = st.colors.find((c) => c !== p && Math.min(Math.abs(hueOf(c) - hueOf(p)), 360 - Math.abs(hueOf(c) - hueOf(p))) > 35) || (lum(p) > .3 ? "#111318" : "#FFFFFF");
      const pDeep = lum(p) > .2 ? deepen(p) : p;
      rd.style.setProperty("--p", pDeep); rd.style.setProperty("--pi", textOn(pDeep));
      rd.style.setProperty("--s", s2); rd.style.setProperty("--si", textOn(s2));
      rd.className = "rd st-" + st.style + (swap && !calm ? " swap" : "");
      $("#rd-url").textContent = b.host || (name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "") || "yourbusiness") + ".com";
      const logo = $("#rd-logo"), mono = $("#rd-mono"), nm = $("#rd-name");
      if (b.logo && !st.logoFailed) { logo.src = b.logo; logo.alt = name; logo.hidden = false; mono.hidden = true; nm.hidden = !(logo.complete && logo.naturalWidth && logo.naturalWidth / logo.naturalHeight <= 1.6); }
      else { logo.hidden = true; mono.hidden = false; nm.hidden = false; mono.textContent = name.charAt(0).toUpperCase(); }
      nm.textContent = name;
      $("#rd-call").textContent = b.phone ? "Call " + b.phone : t.cta;
      $("#rd-kicker").textContent = city ? `${name} · ${city}${region ? ", " + region : ""}` : name;
      $("#rd-head").textContent = clean(st.head) || t.head(name, city);
      $("#rd-sub").textContent = clean(b.description) || t.sub;
      $("#rd-cta").textContent = t.cta;
      const hero = $("#rd-hero"), bg = $("#rd-bg");
      if (st.photo) { bg.style.backgroundImage = `url("${st.photo.replace(/["\\]/g, "")}")`; hero.classList.remove("nophoto"); }
      else hero.classList.add("nophoto");
      const strip = $("#rd-strip"); strip.textContent = "";
      [city ? `Serving ${city}${region ? ", " + region : ""} and nearby` : "", b.phone ? b.phone : "", "Fast, friendly response"].filter(Boolean).forEach((x) => { const sp = document.createElement("span"); sp.textContent = x; strip.appendChild(sp); });
      const own = (st.svcs || "").split("\n").map(clean).filter(Boolean), svcs = (own.length ? own : b.services && b.services.length >= 3 ? b.services : t.svcs).slice(0, 6), box = $("#rd-svcs");
      box.textContent = "";
      svcs.forEach((x) => { const d = document.createElement("div"); d.className = "rd-svc"; const i = document.createElement("i"); i.textContent = x.charAt(0).toUpperCase(); const bb = document.createElement("b"); bb.textContent = x; d.append(i, bb); box.appendChild(d); });
      $("#rd-band").textContent = t.band;
      $("#rd-band-cta").textContent = b.phone ? b.phone : t.cta;
      $("#rd-foot-name").textContent = "© " + new Date().getFullYear() + " " + name;
      $("#rd-foot-info").textContent = [city && (city + (region ? ", " + region : "")), b.phone].filter(Boolean).join(" · ");
      // A morning brief written for them.
      $("#bg-k").textContent = "Example · " + name + "'s morning brief";
      $("#bg-1").textContent = "Thu 10:00 · " + t.buyer + (city ? " in " + city : "") + ".";
      $("#bg-1b").textContent = "Booked on your calendar. They " + t.why + ".";
      $("#bg-2").textContent = "Warm, needs you: " + t.warm + " A draft reply is ready for your OK.";
      // Carry it all into the free mockup request.
      $("#mk-business").value = clean(st.name); $("#mk-industry").value = t.label; $("#mk-city").value = city;
      $("#mk-color").value = p; $("#mk-style").value = st.style; $("#mk-site").value = b.url || "";
      // Color chips
      const chips = $("#t-colors"); chips.textContent = "";
      distinct([...st.colors, "#1F3DD1", "#0B7A4B", "#C2380F", "#14161B"]).slice(0, 7).forEach((c) => {
        const btn = document.createElement("button"); btn.type = "button"; btn.style.setProperty("--c", c); btn.setAttribute("aria-label", "Use color " + c);
        btn.setAttribute("aria-pressed", c === p); btn.addEventListener("click", () => { st.color = c; render(true); }); chips.appendChild(btn);
      });
      if (swap && !calm) setTimeout(() => rd.classList.remove("swap"), 700);
    }
    $("#rd-logo").addEventListener("error", () => { st.logoFailed = true; render(); });
    // A square mark (icon, not a wordmark) gets the business name beside it.
    $("#rd-logo").addEventListener("load", (e) => { const im = e.target; if (!im.hidden) $("#rd-name").hidden = im.naturalWidth / Math.max(1, im.naturalHeight) > 1.6; });

    // Score every industry; the name and description count double because service lists drift ("Technology Solutions").
    const IND_RX = {
      staffing: /staffing|recruit|talent|placement|hiring|temp\b|workforce|headhunt|executive search/g,
      msp: /managed it|it services|it support|cyber|\bmsp\b|help ?desk|managed services|microsoft 365|it solutions|it consulting/g,
      pro: /\bcfo\b|accounting|\bcpa|bookkeep|\btax|consult|advis|financ|\blaw\b|legal|attorney/g,
      trades: /electric|hvac|mechanical|plumb|roof|concrete|construct|contractor|builder|excavat|paving|fire protection|low.voltage|welding|steel|drywall|paint|fabricat/g
    };
    function guessIndustry(b) {
      const strong = [b.name, b.tagline, b.description].join(" ").toLowerCase(), weak = (b.services || []).join(" ").toLowerCase();
      let best = "other", top = 0;
      for (const [k, rx] of Object.entries(IND_RX)) {
        const n = 2 * (strong.match(rx) || []).length + (weak.match(rx) || []).length;
        if (n > top) { top = n; best = k; }
      }
      return best;
    }
    const startEl = $("#b-start"), status = $("#b-status"), err = $("#b-error"), result = $("#b-result");
    function steps(n) { $$("li", status).forEach((li) => { const k = +li.dataset.s; li.classList.toggle("on", k <= n); li.classList.toggle("done", k < n); }); }
    async function apply(b) {
      st.brand = b; st.name = b.name || ""; st.head = b.tagline || ""; st.ind = guessIndustry(b); st.logoFailed = false;
      steps(1);
      const fromLogo = await logoColors(b.logo || b.icon);
      steps(2);
      st.colors = distinct([...fromLogo, ...((b.colors && b.colors.candidates) || [])]);
      st.color = st.colors[0] || "#1F3DD1";
      // Use their og:image as the hero photo only when it's a real photo (wide), not their logo.
      st.photo = "";
      if (b.image && b.image !== b.logo && b.image !== b.icon && !/logo|icon|favicon/i.test(b.image)) {
        await new Promise((res) => { const im = new Image(); im.onload = () => { if (im.naturalWidth >= 600 && im.naturalWidth / im.naturalHeight > 1.25) st.photo = b.image; res(); }; im.onerror = res; im.src = b.image; setTimeout(res, 4000); });
      }
      steps(3);
      $("#t-name").value = st.name; $("#t-head").value = st.head; st.svcs = (b.services && b.services.length >= 3 ? b.services.slice(0, 6) : []).join("\n"); $("#t-svcs").value = st.svcs; $("#t-ind").value = st.ind;
      const found = [b.logo && "logo", st.colors.length && "colors", b.services && b.services.length >= 3 && "services", b.tagline && "headline", b.city && "location", b.phone && "phone", st.photo && "photo"].filter(Boolean);
      $("#b-found").textContent = found.length ? "Pulled from your site: " + found.join(", ") : "";
      render(true);
      result.hidden = false; steps(4);
      setTimeout(() => { status.hidden = true; }, 600);
      result.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    }
    startEl.addEventListener("submit", async (e) => {
      e.preventDefault();
      const url = clean($("#b-url").value);
      err.hidden = true;
      if (!url || !/\./.test(url)) { err.hidden = false; err.textContent = "Enter your website address, like yourbusiness.com."; return; }
      status.hidden = false; steps(0);
      const btn = startEl.querySelector("button"); btn.disabled = true;
      try {
        const res = await fetch("/api/brand?url=" + encodeURIComponent(url));
        const data = await res.json().catch(() => ({ error: "We couldn't read that site." }));
        if (!res.ok || data.error) throw new Error(data.error || "We couldn't read that site.");
        if (window.gtag) gtag("event", "preview_built", { host: data.host });
        await apply(data);
      } catch (ex) {
        status.hidden = true; err.hidden = false;
        err.textContent = (ex.message || "We couldn't read that site.") + " You can still build a preview: fill in your details on the right.";
        st.brand = { url: /^https?:/i.test(url) ? url : "https://" + url, host: url.replace(/^https?:\/\//i, "").replace(/\/.*$/, "") };
        st.colors = []; st.color = "#1F3DD1"; st.photo = ""; result.hidden = false; render(true);
      } finally { btn.disabled = false; }
    });
    $("#b-manual").addEventListener("click", () => { st.brand = {}; st.svcs = ""; $("#t-svcs").value = ""; st.colors = []; st.color = "#1F3DD1"; st.photo = ""; result.hidden = false; render(true); $("#t-name").focus(); });
    $("#t-name").addEventListener("input", (e) => { st.name = e.target.value; render(); });
    $("#t-head").addEventListener("input", (e) => { st.head = e.target.value; render(); });
    $("#t-svcs").addEventListener("input", (e) => { st.svcs = e.target.value; render(); });
    $("#t-ind").addEventListener("change", (e) => { st.ind = e.target.value; render(true); });
    $$("#t-style button").forEach((b) => b.addEventListener("click", () => { st.style = b.dataset.v; $$("#t-style button").forEach((x) => x.setAttribute("aria-pressed", x === b)); render(true); }));
    // Picking an industry in the picker above, or arriving with ?v=, presets the fallback copy.
    const v = params.get("v"); if (v && IND[v]) st.ind = v;
    $$('.pick[role="tab"]').forEach((t) => t.addEventListener("click", () => { const k = t.id.replace("tab-", ""); if (IND[k] && !st.brand) st.ind = k; }));
    window.__trxnPreview = apply; // lets us demo with saved results

    const mf = $("#mockup-form"), mmsg = $("#mockup-msg"), mbtn = mf.querySelector('button[type="submit"]');
    mf.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = $("#mk-email").value.trim();
      mmsg.hidden = false;
      if (!/^\S+@\S+\.\S+$/.test(email)) { mmsg.textContent = "Please add a valid email so we can send your mockup."; return; }
      mbtn.disabled = true; mbtn.textContent = "Sending…";
      try {
        const res = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(mf)).toString() });
        if (!res.ok) throw new Error("HTTP " + res.status);
        if (window.gtag) gtag("event", "generate_lead", { form_name: "mockup", visitor_type: $("#mk-industry").value });
        mmsg.textContent = "Got it. Your mockup and buyer list are on the way within one business day.";
        $("#mk-email").value = "";
      } catch (err2) {
        mmsg.textContent = "That didn't go through. Please email hello@trxnpop.com with your website and we'll send your mockup.";
      } finally { mbtn.disabled = false; mbtn.textContent = "Send me the real mockup"; }
    });
  }

  /* ---------- Contact form (Netlify Forms; falls back to email) ---------- */
  const form = $("#contact-form");
  if (form) {
    const msg = $("#form-msg"), sendBtn = form.querySelector('button[type="submit"]');
    const note = (html, bad) => { msg.hidden = false; msg.style.background = bad ? "color-mix(in srgb, var(--pop) 14%, transparent)" : ""; msg.innerHTML = html; };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("#f-name").value.trim(), email = $("#f-email").value.trim();
      if (!name || !/^\S+@\S+\.\S+$/.test(email)) { note("Please add your name and a valid email address so we can reply.", true); return; }
      sendBtn.disabled = true; sendBtn.textContent = "Sending…";
      try {
        const res = await fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form)).toString() });
        if (!res.ok) throw new Error("HTTP " + res.status);
        form.reset();
        if (window.gtag) gtag("event", "generate_lead", { form_name: "contact", visitor_type: $("#f-type").value });
        note("<strong>Thanks, " + name.replace(/[<>&"]/g, "") + ".</strong> Your note is in. We'll get back to you within one business day.");
      } catch (err) {
        const body = `Name: ${name}\nCompany: ${$("#f-company").value}\nEmail: ${email}\nBusiness: ${$("#f-type").value}\n\n${$("#f-msg").value}`;
        note('We couldn\'t send that just now. Please email it to <strong>hello@trxnpop.com</strong>. <button type="button" id="copy-req">Copy message</button>', true);
        $("#copy-req").addEventListener("click", async () => {
          try { await navigator.clipboard.writeText(body); $("#copy-req").textContent = "Copied"; }
          catch { $("#copy-req").textContent = "Copy failed"; }
        });
      } finally { sendBtn.disabled = false; sendBtn.textContent = "Send"; }
    });
  }
})();
