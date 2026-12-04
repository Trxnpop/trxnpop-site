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
