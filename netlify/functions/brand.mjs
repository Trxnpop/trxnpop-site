// GET /api/brand?url=example.com
// Fetches a business's public homepage and returns its brand details as JSON for the
// preview builder on trxnpop.com. Free to run: one page plus up to three stylesheets,
// parsed with plain string matching (no AI calls, no paid services).
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { parseBrand, stylesheetUrls } from "./parse-brand.mjs";

const UA = "Mozilla/5.0 (compatible; TrxnpopPreview/1.0; +https://trxnpop.com/)";
const MAX_HTML = 1_500_000, MAX_CSS = 400_000, TIMEOUT = 6000;

// Only public internet addresses: never localhost, private ranges or cloud metadata.
function privateIp(ip) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80")) return true;
    const m = v.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return m ? privateIp(m[1]) : false;
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

async function assertPublic(u) {
  if (!/^https?:$/.test(u.protocol)) throw new Error("Only http and https sites can be read.");
  if (u.port && !["80", "443"].includes(u.port)) throw new Error("That address isn't a normal website.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) throw new Error("That address isn't public.");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error("That address isn't public.");
}

async function get(url, max, accept) {
  let u = new URL(url);
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(u);
    const res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT), headers: { "user-agent": UA, accept } });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { u = new URL(res.headers.get("location"), u); continue; }
    if (!res.ok) throw new Error(`The site answered ${res.status}.`);
    const reader = res.body.getReader(), chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length; chunks.push(value);
      if (size > max) { reader.cancel(); break; }
    }
    return { url: u.href, text: new TextDecoder().decode(Buffer.concat(chunks)), type: res.headers.get("content-type") || "" };
  }
  throw new Error("Too many redirects.");
}

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": status === 200 ? "public, max-age=3600" : "no-store", "x-robots-tag": "noindex" }
});

// GET /api/brand?img=<url>: passes a logo through so the page can read its colors
// (browsers won't let a page read pixels from another site's image).
async function image(src) {
  let u;
  try { u = new URL(src); } catch { return new Response("Bad image address", { status: 400 }); }
  try {
    let res;
    for (let hop = 0; ; hop++) {
      if (hop > 3) throw new Error("Too many redirects.");
      await assertPublic(u);
      res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(TIMEOUT), headers: { "user-agent": UA, accept: "image/*" } });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) { u = new URL(res.headers.get("location"), u); continue; }
      break;
    }
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !/^image\//i.test(type)) return new Response("Not an image", { status: 422 });
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 2_000_000) return new Response("Image too large", { status: 413 });
    return new Response(buf, { headers: { "content-type": type, "cache-control": "public, max-age=86400", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", "x-content-type-options": "nosniff" } });
  } catch { return new Response("Image unavailable", { status: 422 }); }
}

export default async (req) => {
  const q = new URL(req.url).searchParams;
  if (q.get("img")) return image(q.get("img"));
  let raw = (q.get("url") || "").trim();
  if (!raw || raw.length > 300) return json({ error: "Enter your website address." }, 400);
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  let target;
  try { target = new URL(raw); } catch { return json({ error: "That doesn't look like a website address." }, 400); }
  try {
    let page;
    try { page = await get(target.href, MAX_HTML, "text/html,application/xhtml+xml"); }
    catch (e) {
      if (target.protocol !== "https:") throw e;
      target.protocol = "http:"; // some small-business sites still have no working https
      page = await get(target.href, MAX_HTML, "text/html,application/xhtml+xml");
    }
    if (!/html|xml|text\/plain/i.test(page.type) && page.type) return json({ error: "That address isn't a web page." }, 422);
    const sheets = stylesheetUrls(page.text, page.url);
    const css = await Promise.all(sheets.map((s) => get(s, MAX_CSS, "text/css").then((r) => r.text).catch(() => "")));
    return json(parseBrand(page.text, page.url, css.join("\n")));
  } catch (e) {
    const msg = e?.name === "TimeoutError" ? "That site took too long to answer." : (e?.message || "We couldn't read that site.");
    return json({ error: msg }, 422);
  }
};

export const config = { path: "/api/brand" };
