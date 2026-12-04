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


  /* ---------- Live preview builder ----------
     Everything happens in the browser with textContent (no HTML from the visitor is ever rendered).
     Nothing is sent anywhere unless the visitor submits the free mockup form. */
  const mock = $("#mock");
  if (mock) {
    const T = {
      trades: { tag: "Commercial contractor", head: (c) => c ? `${c}'s commercial work, done right and on schedule.` : "Commercial work done right, on schedule.",
        sub: "Tenant improvements, service contracts and emergency calls for property managers and general contractors.", cta: "Request a walkthrough", band: "Have a project coming up?",
        services: [["Tenant improvements", "Fast turnarounds for new tenants"], ["Service contracts", "Planned maintenance that prevents surprises"], ["Design-build", "One team from drawings to punch list"], ["Emergency service", "Someone answers, day or night"]] },
      staffing: { tag: "Recruiting & staffing", head: (c) => c ? `The right people for ${c} teams, faster.` : "The right people, faster.",
        sub: "Contract, contract-to-hire and direct placement for teams that can't afford an empty seat.", cta: "Tell us about a role", band: "Hiring this quarter?",
        services: [["Contract staffing", "Coverage in days, not weeks"], ["Direct hire", "Vetted finalists, not stacks of resumes"], ["Executive search", "Quiet, thorough, confidential"], ["Workforce planning", "Get ahead of next year's hiring"]] },
      msp: { tag: "Managed IT", head: (c) => c ? `IT that just works for ${c} businesses.` : "IT that just works.",
        sub: "Help desk, security and cloud for growing offices, with a real person who picks up the phone.", cta: "Book an IT assessment", band: "Tired of IT surprises?",
        services: [["Managed IT", "Proactive support, flat monthly fee"], ["Cybersecurity", "Backups, MFA and training that stick"], ["Microsoft 365 & cloud", "Set up right the first time"], ["Help desk", "Answers in minutes, not days"]] },
      pro: { tag: "Advisory & finance", head: (c) => c ? `Clear numbers for ${c} founders who want to grow.` : "Clear numbers. Better decisions.",
        sub: "Fractional finance, accounting and advisory for companies that have outgrown spreadsheets.", cta: "Schedule a consult", band: "Ready for numbers you can trust?",
        services: [["Fractional CFO", "Senior finance without the full-time cost"], ["Bookkeeping & tax", "Closed books, every month"], ["Forecasting", "See cash problems before they happen"], ["Board reporting", "Decks your investors actually read"]] },
      other: { tag: "Local business", head: (c) => c ? `${c}'s go-to team for getting it done.` : "The team you call when it has to be done right.",
        sub: "Tell people what you do, who it's for, and why they should pick you. We'll write it for you.", cta: "Get in touch", band: "Let's talk about your project.",
        services: [["Your main service", "What customers hire you for most"], ["Your second service", "The upsell that keeps them coming back"], ["Your guarantee", "Why choosing you is a safe bet"], ["Your service area", "Where you work and how fast you respond"]] }
    };
    const nameIn = $("#b-name"), indIn = $("#b-ind"), cityIn = $("#b-city");
    const val = (name) => (document.querySelector(`input[name="${name}"]:checked`) || {}).value;
    const clean = (s) => s.replace(/\s+/g, " ").trim();
    let last = "";
    function render() {
      const name = clean(nameIn.value) || "Your Business", city = clean(cityIn.value), t = T[indIn.value] || T.other;
      const color = val("b-color") || "#1F3DD1", style = val("b-style") || "clean";
      $("#m-name").textContent = name;
      $("#m-url").textContent = "www." + (name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "") || "yourbusiness") + ".com";
      $("#m-tag").textContent = t.tag + (city ? " · " + city : "");
      $("#m-head").textContent = t.head(city);
      $("#m-sub").textContent = t.sub;
      $("#m-cta").textContent = t.cta;
      $("#m-band-text").textContent = t.band;
      $$("#m-services > div").forEach((d, i) => { d.querySelector("b").textContent = t.services[i][0]; d.querySelector("small").textContent = t.services[i][1]; });
      mock.style.setProperty("--mc", color);
      mock.className = "mock style-" + style;
      const key = [indIn.value, color, style].join("|");
      if (key !== last && last && !calm) { mock.classList.remove("pulse"); void mock.offsetWidth; mock.classList.add("pulse"); }
      last = key;
      // Carry the choices into the mockup request.
      $("#mk-business").value = clean(nameIn.value); $("#mk-industry").value = indIn.options[indIn.selectedIndex].text;
      $("#mk-city").value = city; $("#mk-color").value = color; $("#mk-style").value = style;
    }
    $("#b-controls").addEventListener("input", render);
    $("#b-controls").addEventListener("change", render);
    // Picking an industry in the picker above presets the builder.
    $$('.pick[role="tab"]').forEach((t) => t.addEventListener("click", () => { indIn.value = t.id.replace("tab-", ""); render(); }));
    const v = params.get("v");
    if (v && T[v]) indIn.value = v;
    render();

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
        mmsg.textContent = "Got it. Your free mockup is on its way within one business day.";
        mf.reset(); render();
      } catch (err) {
        mmsg.textContent = "That didn't go through. Please email hello@trxnpop.com with your website and we'll send your mockup.";
      } finally { mbtn.disabled = false; mbtn.textContent = "Get my free mockup"; }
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
