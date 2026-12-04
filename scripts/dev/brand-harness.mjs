// Dev only: run the brand parser inside a real site's own tab to check what /api/brand would return.
// In the browser console on the site:  (await import(<blob of this file>)).run(sha)
export async function run(sha) {
  const src = await (await fetch(`https://raw.githubusercontent.com/Trxnpop/trxnpop-site/${sha}/netlify/functions/parse-brand.mjs`)).text();
  const m = await import(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
  const html = await (await fetch(location.href)).text();
  const urls = m.stylesheetUrls(html, location.href);
  const css = (await Promise.all(urls.map((u) => fetch(u).then((r) => r.text()).catch(() => "")))).join("\n");
  const r = m.parseBrand(html, location.href, css);
  r.logoColors = await new Promise((resolve) => {
    const src2 = r.logo || r.icon; if (!src2) return resolve([]);
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => { try {
      const c = document.createElement("canvas"), w = (c.width = 64), h = (c.height = Math.max(8, Math.round(64 * img.naturalHeight / Math.max(1, img.naturalWidth))));
      const x = c.getContext("2d"); x.drawImage(img, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data, bins = new Map();
      const hex = (a, b, c2) => "#" + [a, b, c2].map((v) => v.toString(16).padStart(2, "0")).join("");
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 160) continue;
        const R = d[i] & 0xF0 | 8, G = d[i + 1] & 0xF0 | 8, B = d[i + 2] & 0xF0 | 8, mx = Math.max(R, G, B) / 255, mn = Math.min(R, G, B) / 255, l = (mx + mn) / 2;
        const s = mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1));
        if (s < .3 || l > .85 || l < .08) continue;
        const k = hex(R, G, B); bins.set(k, (bins.get(k) || 0) + 1);
      }
      resolve([...bins.entries()].sort((a, b) => b[1] - a[1]).filter((e) => e[1] > 6).map((e) => e[0]).slice(0, 4));
    } catch (e) { resolve(["ERR " + e.message]); } };
    img.onerror = () => resolve(["LOADERR"]); img.src = src2; setTimeout(() => resolve(["TIMEOUT"]), 6000);
  });
  r.imgSize = await new Promise((res) => { if (!r.image) return res(""); const im = new Image(); im.onload = () => res(im.naturalWidth + "x" + im.naturalHeight); im.onerror = () => res("err"); im.src = r.image; setTimeout(() => res("timeout"), 5000); });
  return r;
}
