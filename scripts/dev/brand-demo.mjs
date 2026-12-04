// Dev only: show the trxnpop.com preview builder running on a real site, without a deploy.
// In a real business's own tab (so its logo and photo load), run:
//   (await import(<blob of this file>)).demo(sha)
// It parses the page with the same parser /api/brand uses, swaps the tab's content for our homepage at that
// commit, answers the builder's /api/brand call with that result, and builds the redesign.
export async function demo(sha) {
  const raw = (p) => fetch(`https://raw.githubusercontent.com/Trxnpop/trxnpop-site/${sha}/${p}`).then((r) => r.text());
  const blobImport = async (p) => import(URL.createObjectURL(new Blob([await raw(p)], { type: "text/javascript" })));
  const { run } = await blobImport("scripts/dev/brand-harness.mjs");
  const r = await run(sha);
  // The logo pass-through doesn't exist here, so hand the builder the logo colors read in this tab.
  const fromLogo = (r.logoColors || []).filter((c) => /^#/.test(c));
  r.colors = r.colors || {};
  r.colors.candidates = [...fromLogo, ...(r.colors.candidates || [])];
  const page = new DOMParser().parseFromString(await raw("site/index.html"), "text/html");
  page.querySelectorAll("script").forEach((s) => s.remove());
  document.documentElement.replaceChildren(page.head, page.body);
  document.documentElement.className = "js";
  const realFetch = window.fetch.bind(window);
  window.fetch = (u, o) => (String(u).startsWith("/api/brand?url=")
    ? Promise.resolve(new Response(JSON.stringify(r), { headers: { "content-type": "application/json" } }))
    : realFetch(u, o));
  await blobImport("site/assets/site.js").catch(async () => { (0, eval)(await raw("site/assets/site.js")); });
  document.querySelector("#builder").scrollIntoView();
  document.querySelector("#b-url").value = location.hostname.replace(/^www\./, "");
  document.querySelector("#b-start").requestSubmit();
  return { name: r.name, logo: r.logo.slice(0, 80), colors: r.colors.candidates.slice(0, 4), services: r.services };
}
