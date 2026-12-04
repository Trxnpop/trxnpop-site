"""Industry landing pages and the homepage industry picker for trxnpop.com.

Data lives in content/industries.json (one entry per industry). build.py calls
industry_picker() to fill the homepage between the INDUSTRIES markers, and
industry_page() to write site/<slug>/index.html. Industry pages reuse the
homepage's shared sections (what you get, how it works, proof, FAQ, CTA), so
editing those on the homepage updates every industry page on the next build.
"""
import html
import json
import re
from pathlib import Path

ICON_SVG = ('<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{}</svg>')
ARROW = '<span class="arr" aria-hidden="true">→</span>'


def load_industries(path: Path):
    return json.loads(path.read_text())


def industry_facts(i):
    e = html.escape
    pains = "\n".join(
        f'          <div class="pain"><span class="k">Sound familiar?</span><p>{e(x)}</p></div>'
        for x in i["pains"])
    return (
        '        <div class="pains">\n' + pains + '\n        </div>\n'
        '        <div class="facts">\n'
        f'          <div><span class="k">Who we reach</span><p>{e(i["who"])}</p></div>\n'
        f'          <div><span class="k">What we talk about</span><p>{e(i["angle"])}</p></div>\n'
        f'          <div><span class="k">What lands on your calendar</span><p>{e(i["outcome"])}</p></div>\n'
        '        </div>\n'
        f'        <div class="opener"><span class="k">A first line we\'d write</span><q>{e(i["opener"])}</q></div>')


def industry_picker(inds):
    """Tabbed picker. Every panel is in the HTML, so search engines and no-JS visitors see all four."""
    e = html.escape
    tabs, panels = [], []
    for n, i in enumerate(inds):
        on = n == 0
        s = i["slug"]
        tabs.append(
            f'        <button class="pick" type="button" role="tab" id="tab-{s}" aria-controls="panel-{s}" '
            f'aria-selected="{"true" if on else "false"}" tabindex="{0 if on else -1}" data-tint="{i["tint"]}">'
            f'{ICON_SVG.format(i["icon"])}<span>{e(i["label"])}<br><small>{e(i["sub"])}</small></span></button>')
        panels.append(
            f'        <div class="panel" role="tabpanel" id="panel-{s}" aria-labelledby="tab-{s}"{"" if on else " hidden"}>\n'
            f'        <div class="panel-head"><h3>{e(i["head"])}</h3>'
            f'<a class="btn" href="/{s}/">More for {e(i["short"]).lower()} {ARROW}</a></div>\n'
            + industry_facts(i) + '\n        </div>')
    return (
        '<div class="picker reveal" role="tablist" aria-label="Pick your business">\n'
        + "\n".join(tabs) + '\n      </div>\n'
        f'      <div class="stage reveal" style="--tint:{inds[0]["tint"]}">\n'
        + "\n".join(panels) + '\n      </div>')


def _grab(index, pattern):
    m = re.search(pattern, index, re.S)
    return m.group(0) if m else ""


def industry_body(i, inds, index, calendly):
    e = html.escape
    shared = [_grab(index, p) for p in (
        r'<section id="what".*?</section>',
        r'<section id="how".*?</section>',
        r'<section class="proof".*?</section>',
        r'<section id="faq".*?</section>',
        r'<section class="cta-band".*?</section>',
    )]
    others = "\n".join(
        f'        <a href="/{o["slug"]}/"><b>{e(o["short"])}</b><span>{e(o["head"])}</span></a>'
        for o in inds if o["slug"] != i["slug"])
    hero = f"""  <section class="ind-hero" style="--tint:{i['tint']}" aria-labelledby="ind-title">
    <div class="hero-bg" aria-hidden="true"></div>
    <div class="wrap" style="position:relative">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> <span>{e(i['short'])}</span></nav>
      <p class="eyebrow">Trxnpop Genius for {e(i['short']).lower()}</p>
      <h1 id="ind-title">{e(i['h1'])}</h1>
      <p class="lede">{e(i['lede'])}</p>
      <div class="actions">
        <a class="btn pop" href="{calendly}">Book a 30-minute call {ARROW}</a>
        <a class="btn ghost" href="/#builder">Preview a site for your business</a>
      </div>
    </div>
  </section>

  <section aria-labelledby="fit-title">
    <div class="wrap">
      <div class="sec-head reveal">
        <h2 id="fit-title">{e(i['head'])}</h2>
        <p>Who we'd reach for you, what we'd talk about, and what you can expect on your calendar.</p>
      </div>
      <div class="stage reveal" style="--tint:{i['tint']}"><div class="panel">
{industry_facts(i)}
      </div></div>
    </div>
  </section>
"""
    tail = f"""
  <section aria-labelledby="others-title">
    <div class="wrap">
      <div class="sec-head reveal"><h2 id="others-title">Other businesses we work with.</h2><p>Same team, tuned to each market.</p></div>
      <div class="others reveal">
{others}
      </div>
    </div>
  </section>"""
    return hero + "\n  " + "\n\n  ".join(s for s in shared if s) + "\n" + tail
