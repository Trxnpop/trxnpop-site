// Reads a small business's homepage HTML (and some of its CSS) and pulls out its brand:
// name, logo, colors, tagline, description, services, location, phone and a hero photo.
// Pure string work, no network and no AI, so it costs nothing to run. Everything is
// best-effort: any field can come back empty and the page falls back to manual inputs.

const decode = (s) => String(s || "")
  .replace(/<[^>]*>/g, " ")
  .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;|&rsquo;|&#8217;/gi, "'")
  .replace(/&lsquo;|&#8216;/gi, "'").replace(/&ldquo;|&rdquo;|&#822[01];/gi, '"').replace(/&ndash;|&#8211;/gi, "-").replace(/&mdash;|&#8212;/gi, "-")
  .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/\s+/g, " ").trim();

function attr(tag, name) {
  const m = tag.match(new RegExp("\\s" + name + "\\s*=\\s*(\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
  return m ? (m[2] ?? m[3] ?? m[4] ?? "") : "";
}

function metas(html) {
  const out = {};
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const key = (attr(tag, "property") || attr(tag, "name") || attr(tag, "itemprop")).toLowerCase();
    if (key && !(key in out)) out[key] = decode(attr(tag, "content"));
  }
  return out;
}

function abs(u, base) {
  if (!u) return "";
  try { const x = new URL(decode(u).replace(/\s/g, "%20"), base); return /^https?:$/.test(x.protocol) ? x.href : ""; }
  catch { return ""; }
}

function jsonLd(html) {
  const items = [];
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1].trim());
      const walk = (o) => {
        if (Array.isArray(o)) return o.forEach(walk);
        if (o && typeof o === "object") { items.push(o); if (o["@graph"]) walk(o["@graph"]); }
      };
      walk(j);
    } catch { /* ignore broken JSON-LD */ }
  }
  return items;
}

// ---------- Colors ----------
function hexToRgb(h) {
  h = h.replace("#", "");
  if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split("").map((c) => c + c).join("");
  if (h.length === 8) h = h.slice(0, 6);
  if (h.length !== 6 || /[^0-9a-f]/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
const toHex = (r, g, b) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function parseColor(v) {
  v = v.trim().toLowerCase();
  if (v.startsWith("#")) return hexToRgb(v);
  const m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?/);
  if (m) { if (m[4] !== undefined && parseFloat(m[4]) < (m[4].endsWith("%") ? 50 : 0.5)) return null; return [+m[1], +m[2], +m[3]]; }
  return null;
}
// A "brand" color has real saturation and is neither near-white nor near-black.
// Default link/button colors that ship with WordPress themes and page builders, not the business's brand.
const THEME_DEFAULTS = new Set(["#2ea3f2", "#0073aa", "#007cba", "#006ba1", "#005a87", "#21759b", "#0274be", "#3a3a3a", "#1e73be", "#337ab7", "#428bca", "#007bff", "#0d6efd", "#23282d", "#00a0d2", "#e14d43", "#d54e21", "#61ce70", "#6ec1e4", "#54595f", "#7a7a7a", "#4054b2", "#23a455", "#cf2e2e", "#ff6900", "#fcb900", "#7bdcb5", "#00d084", "#8ed1fc", "#0693e3", "#abb8c3", "#eb144c", "#f78da7", "#9b51e0"]);
function isBrandy(rgb) { const [, s, l] = hsl(rgb); return s >= 0.28 && l >= 0.18 && l <= 0.78; }

export function pickColors(cssText, themeColor) {
  const counts = new Map();
  const add = (rgb, w) => { if (!rgb || !isBrandy(rgb)) return; const k = toHex(...rgb); if (THEME_DEFAULTS.has(k)) return; counts.set(k, (counts.get(k) || 0) + w); };
  // Colors used as backgrounds, buttons and links are stronger brand signals than ones used once in passing.
  for (const m of cssText.matchAll(/(background(?:-color)?|color|border(?:-color)?|fill|--[\w-]*(?:primary|brand|accent|main|theme)[\w-]*)\s*:\s*([^;}{]+)/gi)) {
    const prop = m[1].toLowerCase(), weight = prop.startsWith("--") ? 6 : prop.startsWith("background") ? 3 : 1;
    for (const c of m[2].match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) || []) add(parseColor(c), weight);
  }
  if (themeColor) add(parseColor(themeColor), 8);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  // Second color: the strongest one whose hue is clearly different from the first.
  const primary = ranked[0] || "";
  let secondary = "";
  if (primary) {
    const h0 = hsl(hexToRgb(primary))[0];
    secondary = ranked.find((k) => { const d = Math.abs(hsl(hexToRgb(k))[0] - h0); return Math.min(d, 360 - d) > 35; }) || "";
  }
  return { primary, secondary, candidates: ranked.slice(0, 6) };
}

// ---------- Text ----------
const JUNK = /^(who we are|about|our story|our mission|our work|our clients|our partners|our locations|locations|industries|markets|latest news|recent posts|follow|connect with us|let's talk|get started|why us|meet the team|leadership|home|menu|search|skip to|close|toggle|cart|login|log in|sign in|sign up|contact( us)?|about( us)?|blog|news|careers|faq|privacy|terms|cookie|copyright|follow us|get in touch|call (us|now)|learn more|read more|submit|send|subscribe|welcome|our services|services|what we do|testimonials?|reviews?|our team|gallery|portfolio|projects|request a quote|get a quote|free estimate|\d+)$/i;

const SVC = /\b(install|repair|service|services|maintenance|construction|build|remodel|electric|plumb|hvac|heating|cooling|roof|paint|concrete|excavat|landscap|design|engineer|fabricat|weld|solar|lighting|wiring|controls?|automation|generator|fire|security|cabling|network|cloud|cyber|backup|help ?desk|support|managed|it\b|consult|staffing|recruit|placement|search|hiring|payroll|tax|account|bookkeep|audit|advis|planning|legal|law|litigation|estate|insurance|marketing|training|inspection|testing|commercial|industrial|residential|tenant|retrofit|upgrade|emergency)/i;
const PLACE = /^(state|city|county) of\b|^locations?\b/i, PLACE2 = /,\s*[A-Z]{2}$|^[A-Z][a-z]+,\s*[A-Z][a-z]+$/;
const shouty = (t) => t === t.toUpperCase() && t.split(" ").length <= 3;
function headings(html, level) {
  return [...html.matchAll(new RegExp(`<h${level}\\b[^>]*>([\\s\\S]*?)<\\/h${level}>`, "gi"))].map((m) => decode(m[1])).filter((t) => t && t.length <= 120);
}

function cleanName(s) {
  return decode(s).split(/\s+[|\u2013\u2014-]\s+|\s*[|•·:]\s*/)[0].replace(/\b(home|homepage|welcome)\b/gi, "").replace(/\s{2,}/g, " ").trim();
}

export function parseBrand(html, baseUrl, cssText = "") {
  const head = (html.match(/<head[\s\S]*?<\/head>/i) || [html])[0];
  const body = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>|<svg[\s\S]*?<\/svg>/gi, " ");
  const meta = metas(head + html.slice(0, 200000));
  const ld = jsonLd(html);
  const org = ld.find((o) => /Organization|LocalBusiness|Contractor|Service|Store|Corporation|ProfessionalService|Electrician|Plumber|HVAC|Roofing|Employment|Agency|Accounting/i.test([].concat(o["@type"] || []).join(" "))) || {};
  const host = new URL(baseUrl).hostname.replace(/^www\./, "");

  // Name
  const title = decode((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
  let name = decode(org.name) || meta["og:site_name"] || meta["application-name"] || cleanName(title) || "";
  // The words that spell the domain ("Straight Talk CPAs" for straighttalkcpas.com) beat a generic page title.
  const label = host.split(".")[0].toLowerCase().replace(/[^a-z0-9]/g, "");
  const text = decode(title + " . " + (meta["og:description"] || "") + " . " + (meta["description"] || "") + " . " + body.slice(0, 200000));
  let spelled = "";
  if (label.length >= 4) {
    const words = text.split(/[^A-Za-z0-9&'.-]+/).filter((w) => /[a-z0-9]/i.test(w));
    for (let n = 0; n < words.length && !spelled; n++) {
      let acc = "";
      for (let k = n; k < Math.min(n + 6, words.length); k++) {
        acc += words[k].toLowerCase().replace(/[^a-z0-9]/g, "");
        if (acc === label) { spelled = words.slice(n, k + 1).join(" ").replace(/[.,]+$/, ""); break; }
        if (!label.startsWith(acc)) break;
      }
    }
  }
  const generic = (x) => !x || /\b(services?|solutions|home|welcome|official|company|best|top|leading)\b/i.test(x) && !x.toLowerCase().replace(/[^a-z0-9]/g, "").includes(label);
  if (spelled && /[A-Z]/.test(spelled) && generic(name)) name = spelled;
  if (!name || name.length > 60) name = host.split(".")[0].replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  // Logo: what the home link in the header shows (an <img> or an inline <svg>), then an <img> that
  // calls itself a logo, then JSON-LD, then big icons.
  const imgSrc = (tag) => { const src = attr(tag, "src"); return abs(src && !src.startsWith("data:") ? src : (attr(tag, "data-src") || attr(tag, "data-lazy-src") || (attr(tag, "srcset").split(/\s+/)[0])), baseUrl); };
  const NOTLOGO = /footer|partner|client|award|badge|bbb|google|facebook|yelp|angi|homeadvisor|houzz|aicpa|soc-?2|iso-?\d|certif|accredit|member|microsoft|cisco|vmware|amazon|aws|inc-?5000|best-?of|seal|trust/;
  let logo = "";
  const raw = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ");
  const top = (raw.match(/<header\b[\s\S]*?<\/header>/i) || [raw.slice(raw.search(/<body\b/i) + 1, raw.search(/<body\b/i) + 40000)])[0];
  const origin = new URL(baseUrl).origin.replace(/\/\/www\./, "//");
  for (const m of top.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    let href = attr("<a" + m[1] + ">", "href");
    try { href = new URL(href, baseUrl).href.replace(/\/\/www\./, "//").replace(/[?#].*$/, ""); } catch (e) { continue; }
    if (href.replace(/\/$/, "") !== origin && !/rel=["']?home/i.test(m[1])) continue;
    const img = (m[2].match(/<img\b[^>]*>/i) || [])[0];
    if (img && !NOTLOGO.test(imgSrc(img).toLowerCase())) { logo = imgSrc(img); break; }
    const svg = (m[2].match(/<svg\b[\s\S]*?<\/svg>/i) || [])[0];
    if (svg && svg.length < 60000 && !/<use\b/i.test(svg) && /viewBox/i.test(svg) && (svg.match(/<(path|polygon|rect|circle|text)\b/gi) || []).length >= 2) {
      let clean = svg.replace(/<(script|foreignObject)[\s\S]*?<\/\1>/gi, "").replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/(href|xlink:href)\s*=\s*["'](?!#)[^"']*["']/gi, "");
      if (!/xmlns=/.test(clean)) clean = clean.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
      logo = "data:image/svg+xml," + encodeURIComponent(clean.replace(/\s+/g, " "));
      break;
    }
  }
  if (!logo) for (const tag of body.match(/<img\b[^>]*>/gi) || []) {
    const hay = [attr(tag, "class"), attr(tag, "id"), attr(tag, "alt"), attr(tag, "src"), attr(tag, "data-src")].join(" ").toLowerCase();
    if (/logo|brand/.test(hay) && !NOTLOGO.test(hay)) { logo = imgSrc(tag); if (logo) break; }
  }
  if (!logo) logo = abs(typeof org.logo === "string" ? org.logo : org.logo?.url, baseUrl);
  const icons = (head.match(/<link\b[^>]*>/gi) || []).filter((t) => /icon/i.test(attr(t, "rel")));
  const bigIcon = icons.find((t) => /apple-touch-icon/i.test(attr(t, "rel"))) || icons.sort((a, b) => (parseInt(attr(b, "sizes")) || 0) - (parseInt(attr(a, "sizes")) || 0))[0];
  const icon = bigIcon ? abs(attr(bigIcon, "href"), baseUrl) : abs("/favicon.ico", baseUrl);

  // Words
  const h1 = headings(body, 1).find((t) => t.length > 12 && !JUNK.test(t) && !shouty(t) && t.toLowerCase() !== name.toLowerCase()) || "";
  const description = meta["og:description"] || meta["description"] || decode(org.description) || "";
  const ogt = meta["og:title"] ? decode(meta["og:title"]) : "";
  const tagline = h1 || (ogt && cleanName(ogt).toLowerCase() !== name.toLowerCase() && !/^home\b/i.test(ogt) ? ogt.replace(new RegExp("\\s*[|\\-\u2013\u2014]\\s*" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*$", "i"), "") : "");
  const seen = new Set();
  const services = [];
  const pushSvc = (t) => {
    t = t.replace(/[:.!]+$/, "").trim();
    const k = t.toLowerCase();
    if (t.length < 3 || t.length > 48 || JUNK.test(t) || PLACE.test(t) || PLACE2.test(t) || seen.has(k) || k.includes(name.toLowerCase()) || /\b(hq|headquarters|office|branch)\b/i.test(t) || /[?]|\b(we|our|you|your|why|how|who)\b/i.test(t) || t.split(" ").length > 6) return;
    if (/\b(stories|partners|customers|clients|case stud(y|ies)|resources|insights|news|events|careers)$/i.test(t) || services.some((x) => k.startsWith(x.toLowerCase() + " "))) return;
    seen.add(k); services.push(t);
  };
  const offers = [].concat(org.hasOfferCatalog?.itemListElement || [], org.makesOffer || []);
  offers.forEach((o) => pushSvc(decode(o.name || o.itemOffered?.name || "")));
  // Headings that follow a "Services / What we do / Capabilities" heading come first.
  const all = [...body.matchAll(/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ lvl: +m[1], t: decode(m[2]) }));
  const at = all.findIndex((h) => /services|what we do|capabilities|solutions|specialt|expertise|we offer|how we help/i.test(h.t));
  if (at >= 0) {
    for (const h of all.slice(at + 1, at + 14)) { if (h.lvl <= all[at].lvl) break; pushSvc(h.t); }
  }
  if (services.length < 3) {
    // Skip headings inside a "Locations / Offices / Service area" section: those are place names.
    const loc = /locations?|offices|where we (work|serve)|service areas?|areas? we serve/i;
    const keep = [];
    for (let n = 0, skipLvl = 0; n < all.length; n++) {
      const h = all[n];
      if (skipLvl && h.lvl > skipLvl) continue;
      skipLvl = loc.test(h.t) ? h.lvl : 0;
      if (!skipLvl) keep.push(h);
    }
    const before = services.length;
    const cand = [3, 2, 4].flatMap((l) => keep.filter((h) => h.lvl === l).map((h) => h.t));
    // Prefer headings that read like a service; fall back to any heading when too few do.
    const sv = cand.filter((t) => SVC.test(t));
    (sv.length >= 3 ? sv : cand).forEach(pushSvc);
    if (services.length - before < 2 && sv.length) { services.length = before; sv.forEach(pushSvc); }
  }
  // Menu items under a "Services" nav entry, as a last resort.
  if (services.length < 3) {
    const nav = (body.match(/<nav[\s\S]*?<\/nav>/i) || [""])[0];
    [...nav.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map((m) => decode(m[1])).forEach(pushSvc);
  }

  // Location and phone
  const addr = [].concat(org.address || [])[0] || {};
  let city = decode(addr.addressLocality || "");
  let region = decode(addr.addressRegion || "");
  if (!city) {
    const m = decode(body).match(/\b((?:(?:St|Ft|Mt)\.? )?[A-Z][a-zA-Z]+(?: [A-Z][a-zA-Z]+)?),\s*(A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\s+\d{5}\b/);
    if (m) { city = m[1]; region = region || m[2]; }
  }
  const tel = (body.match(/href\s*=\s*["']tel:([^"']+)["']/i) || [])[1] || decode(org.telephone || "");
  const phone = decode(tel).replace(/^\+?1[\s.-]?/, "").replace(/[^\d]/g, "").replace(/^(\d{3})(\d{3})(\d{4}).*/, "($1) $2-$3");

  const image = abs(meta["og:image"] || meta["og:image:url"] || meta["twitter:image"] || [].concat(org.image || [])[0]?.url || [].concat(org.image || [])[0], baseUrl);
  // Photos from the page itself, hero and banner images first. Their share image often has words on it.
  const photos = [], seenP = new Set();
  const addPhoto = (src, pri) => {
    if (!src || src.startsWith("data:") || /\.svg(\?|$)|logo|icon|avatar|badge|award|partner|sprite|placeholder|blank|pixel|spinner|loader|emoji|gravatar/i.test(src)) return;
    const a = abs(src, baseUrl); if (!a || seenP.has(a) || a === logo) return;
    seenP.add(a); photos.push({ a, pri });
  };
  for (const tag of raw.match(/<img\b[^>]*>/gi) || []) {
    const hay = [attr(tag, "class"), attr(tag, "id"), attr(tag, "alt"), attr(tag, "src")].join(" ").toLowerCase();
    const set = (attr(tag, "srcset") || attr(tag, "data-srcset")).split(",").map((x) => x.trim().split(/\s+/)).filter((x) => x[0]);
    const big = set.sort((x, y) => (parseInt(y[1]) || 0) - (parseInt(x[1]) || 0))[0];
    const src = (big && big[0]) || attr(tag, "data-src") || attr(tag, "data-lazy-src") || attr(tag, "src");
    const w = parseInt(attr(tag, "width")) || (big && parseInt(big[1])) || 0;
    addPhoto(src, /hero|banner|slide|cover|masthead|header|jumbo|featured/.test(hay) ? 3 : w >= 900 ? 2 : 1);
  }
  for (const m of raw.slice(0, 120000).matchAll(/background(?:-image)?\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) addPhoto(m[1].replace(/&quot;|&#039;/g, ""), 2);
  const pagePhotos = photos.sort((x, y) => y.pri - x.pri).slice(0, 6).map((x) => x.a);
  const themeColor = meta["theme-color"] || meta["msapplication-tilecolor"] || "";
  const inlineCss = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n")
    + "\n" + (html.match(/style\s*=\s*"[^"]*"/gi) || []).join(";");
  const colors = pickColors(inlineCss + "\n" + cssText, themeColor);

  return {
    url: baseUrl, host, name: name.slice(0, 60), logo, icon,
    tagline: tagline.slice(0, 120), description: description.slice(0, 260),
    services: services.slice(0, 6), city, region, phone: phone.length === 14 ? phone : "",
    image, photos: pagePhotos, colors
  };
}

// Stylesheet URLs worth fetching for colors: same-site first, skip big frameworks and fonts.
export function stylesheetUrls(html, baseUrl, max = 3) {
  const host = new URL(baseUrl).hostname.replace(/^www\./, "");
  return (html.match(/<link\b[^>]*>/gi) || [])
    .filter((t) => /stylesheet/i.test(attr(t, "rel")))
    .map((t) => abs(attr(t, "href"), baseUrl))
    .filter((u) => u && !/fonts\.googleapis|font-?awesome|bootstrap(\.min)?\.css|jquery|slick|swiper|animate(\.min)?\.css|dashicons|block-library/i.test(u))
    .sort((a, b) => (new URL(b).hostname.includes(host) ? 1 : 0) - (new URL(a).hostname.includes(host) ? 1 : 0))
    .slice(0, max);
}
