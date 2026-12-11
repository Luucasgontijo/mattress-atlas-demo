'use strict';
/* Mattress Atlas dashboard.
   Every number on the page is computed here from atlas.json (one row per kept AI answer),
   validation.json (sample checks) and, on demand, evidence.json (the quoted passage behind each tag).
   Nothing is typed in: the HTML only holds fallbacks for readers without JavaScript. */
(async function () {
  const VER = '?v=2026-12-11o';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const fmt = n => Number(n).toLocaleString('en-US');
  const pct = (n, d) => (d ? Math.round((100 * n) / d) : 0);
  const pct1 = (n, d) => (d ? (Math.round((1000 * n) / d) / 10).toFixed(1) : '0');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ENGINE = { c: 'ChatGPT', g: 'Google AI Overview' };
  const MIN_THEME = 200; // themes with fewer unbranded answers are too small to rank brands

  let A, VAL, QW;
  try {
    [A, VAL, QW] = await Promise.all([
      fetch('atlas.json' + VER).then(r => r.json()),
      fetch('validation.json' + VER).then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch('qwen.json' + VER).then(r => (r.ok ? r.json() : null)).catch(() => null),
    ]);
  } catch (e) {
    $('#themeScope').textContent = 'The data file could not be loaded. Reload the page to try again.';
    return;
  }
  let EV = null;
  const loadEvidence = () => (EV ? Promise.resolve(EV) : fetch('evidence.json' + VER).then(r => r.json()).then(d => (EV = d)));

  const Q = A.questions;                      // id -> [text, human, question themes, where it came from, reddit url, names a brand]
  const T = A.themes;
  const TI = Object.fromEntries(T.map(t => [t.id, t]));
  const rows = A.rows.map(r => ({ q: r[0], e: r[1], t: r[2], f: r[3], b: r[4], s: r[5], ask: r[6], at: r[7], img: r[8], sites: r[9], rd: r[10] }));
  const unbranded = rows.filter(r => !Q[r.q][5]);
  const rx = {};
  for (const t of T) {
    try { rx[t.id] = new RegExp('(?<![\\w-])(?:' + t.patterns.join('|') + ')(?![\\w])', 'gi'); } catch (e) { rx[t.id] = null; }
  }
  const valOf = id => (VAL ? VAL.themes.find(v => v.id === id) : null);

  /* ---------- brand counting ---------- */
  function brandCounts(sub) {
    const c = {};
    for (const r of sub) for (const b of r.b) c[b] = (c[b] || 0) + 1;
    return c;
  }
  const ranked = c => Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const themeBrand = T.map(t => {
    const sub = unbranded.filter(r => r.t.includes(t.id));
    const top = ranked(brandCounts(sub));
    return { id: t.id, name: t.name, n: sub.length, top, lead: top[0] || ['none', 0], second: top[1] || ['none', 0] };
  });
  const TB = Object.fromEntries(themeBrand.map(x => [x.id, x]));
  const allBrands = brandCounts(unbranded);

  /* ---------- headline values ---------- */
  const gRows = rows.filter(r => r.e === 'g'), cRows = rows.filter(r => r.e === 'c');
  const gRed = gRows.filter(r => r.sites.includes('reddit.com')).length;
  const cRed = cRows.filter(r => r.sites.includes('reddit.com')).length;
  const threadsText = A.threads.filter(t => t.brands);
  const asking = rows.filter(r => r.ask);
  // how often each theme is raised when the question never mentioned it
  const unprompted = T.map(t => {
    const hit = rows.filter(r => r.t.includes(t.id));
    return { id: t.id, name: t.name, n: hit.length, asked: t.asked_q, u: hit.filter(r => !Q[r.q][2].includes(t.id)).length };
  });
  const UP = Object.fromEntries(unprompted.map(x => [x.id, x]));
  const brandList = ranked(allBrands);
  const siteCited = A.own_sites.reduce((n, o) => n + o.cited, 0), siteNamed = A.own_sites.reduce((n, o) => n + o.named, 0);
  const subCount = ranked(threadsText.reduce((c, t) => (c[t.sub] = (c[t.sub] || 0) + 1, c), {}));
  const threadBrandCount = ranked(threadsText.reduce((c, t) => { for (const b of t.brands) c[b] = (c[b] || 0) + 1; return c; }, {}));
  const values = {
    kept: fmt(rows.length),
    themeCount: T.length,
    unbranded: fmt(unbranded.length),
    pressureQ: fmt(UP.pressure.asked), pressureA: fmt(UP.pressure.n),
    positionQ: fmt(UP.position.asked), positionA: fmt(UP.position.n),
    askCount: fmt(asking.length), askShare: pct(asking.length, rows.length) + '%',
    noBrandShare: pct(unbranded.filter(r => !r.b.length).length, unbranded.length) + '%',
    topBrand: brandList[0][0], topBrandShare: pct(brandList[0][1], unbranded.length) + '%',
    siteCited: fmt(siteCited), siteNamedShare: pct(siteNamed, siteCited) + '%',
    googleReddit: pct(gRed, gRows.length) + '%', googleRedditN: fmt(gRed), googleN: fmt(gRows.length),
    chatgptReddit: pct(cRed, cRows.length) + '%', chatgptRedditN: fmt(cRed), chatgptN: fmt(cRows.length),
    threadText: threadsText.length,
    threadTopSub: subCount[0][0], threadTopSubN: fmt(subCount[0][1]),
    threadBrands: threadBrandCount.slice(0, 3).map(([b, n]) => `${b} (${n})`).join(', '),
  };
  for (const el of $$('[data-v]')) if (values[el.dataset.v] !== undefined) el.textContent = values[el.dataset.v];

  /* ---------- hero ladder ---------- */
  (function ladder() {
    const MIN = 400;   // big themes only, so a share is not built on a handful of answers
    const list = unprompted.filter(x => x.n >= MIN).sort((a, b) => b.u / b.n - a.u / a.n).slice(0, 6);
    $('#ladder').innerHTML = list.map(x => `<li class="top"><span>${esc(x.name)}<small>${fmt(x.n)} answers · ${fmt(x.asked)} questions ask</small></span><b>${pct(x.u, x.n)}%</b></li>`).join('');
    $('.ladder-note').textContent = `Share of the answers raising each theme where the question never mentioned it. Themes in at least ${MIN} answers.`;
  })();

  /* ---------- 01 theme list ---------- */
  const fEngine = $('#fEngine'), fSource = $('#fSource');
  let current = 'position';
  function subset() {
    return rows.filter(r => (fEngine.value === 'all' || r.e === fEngine.value) &&
      (fSource.value === 'all' || (fSource.value === 'human' ? Q[r.q][1] : !Q[r.q][1])));
  }
  function renderThemes() {
    const sub = subset();
    const sc = sub.filter(r => r.e === 'c'), sg = sub.filter(r => r.e === 'g');
    const both = fEngine.value === 'all';
    const stats = T.map(t => ({ t, n: sub.filter(r => r.t.includes(t.id)).length,
      c: sc.filter(r => r.t.includes(t.id)).length, g: sg.filter(r => r.t.includes(t.id)).length }))
      .sort((a, b) => b.n - a.n);
    $('#themeScope').textContent = `${fmt(sub.length)} answers in view · ${both ? `${fmt(sc.length)} ChatGPT, ${fmt(sg.length)} Google` : ENGINE[fEngine.value]} · ${fSource.options[fSource.selectedIndex].text.toLowerCase()}`;
    const legend = `<p class="legend"><span><i class="bar"></i>Share of answers that bring the theme up</span>${both ? '<span><i></i>ChatGPT</span><span><i class="g"></i>Google</span>' : ''}</p>`;
    $('#themeChart').innerHTML = legend + stats.map(s => {
      const share = pct1(s.n, sub.length);
      const ticks = both ? `<span class="tick" style="left:${(100 * s.c) / Math.max(1, sc.length)}%" title="ChatGPT ${pct(s.c, sc.length)}%"></span><span class="tick g" style="left:${(100 * s.g) / Math.max(1, sg.length)}%" title="Google ${pct(s.g, sg.length)}%"></span>` : '';
      return `<button class="trow" role="listitem" data-id="${s.t.id}" aria-pressed="${s.t.id === current}" aria-label="${esc(s.t.name)}: ${share}% of answers, ${fmt(s.n)} answers">
        <span class="tname">${esc(s.t.name)}</span><span class="track"><i style="width:${share}%"></i>${ticks}</span><span class="tval">${Math.round(share)}%</span></button>`;
    }).join('');
    for (const b of $$('#themeChart .trow')) b.addEventListener('click', () => { current = b.dataset.id; quotePage = 1; renderThemes(); if (matchMedia('(max-width:1000px)').matches) $('#themeDetail').scrollIntoView({ block: 'start' }); });
    renderDetail(sub, stats);
  }
  /* Numbered pages: first, last and the pages around the current one, so a list never grows. */
  function pager(nav, page, pages, go, info) {
    nav.hidden = pages <= 1;
    if (pages <= 1) { nav.innerHTML = ''; return; }
    const keep = new Set([1, pages, page - 1, page, page + 1]);
    if (page <= 3) [2, 3, 4].forEach(n => keep.add(n));
    if (page >= pages - 2) [pages - 1, pages - 2, pages - 3].forEach(n => keep.add(n));
    const nums = [...keep].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
    const btn = (n, k, label, text) => `<button type="button" data-p="${n}" data-k="${k}" aria-label="${label}"${k === 'num' && n === page ? ' aria-current="page"' : ''}${n < 1 || n > pages ? ' disabled' : ''}>${text}</button>`;
    let html = btn(page - 1, 'prev', 'Previous page', '‹'), last = 0;
    for (const n of nums) { if (n - last > 1) html += '<span class="gap" aria-hidden="true">…</span>'; html += btn(n, 'num', `Page ${n} of ${pages}`, n); last = n; }
    nav.innerHTML = html + btn(page + 1, 'next', 'Next page', '›') + `<span class="info">${info}</span>`;
    nav.onclick = e => {
      const b = e.target.closest('button[data-p]');
      if (!b || b.disabled) return;
      const k = b.dataset.k;
      go(+b.dataset.p);
      const again = (k !== 'num' && nav.querySelector(`[data-k="${k}"]:not([disabled])`)) || nav.querySelector('[aria-current="page"]');
      if (again) again.focus({ preventScroll: true });
    };
  }
  let quotePage = 1;
  async function renderDetail(sub, stats) {
    const t = TI[current];
    const s = stats.find(x => x.t.id === current);
    const rank = stats.indexOf(s) + 1;
    const notAsked = sub.filter(r => !Q[r.q][2].includes(t.id));
    const raised = notAsked.filter(r => r.t.includes(t.id)).length;
    const askedBack = sub.filter(r => r.at.includes(t.id)).length;
    const sc = sub.filter(r => r.e === 'c'), sg = sub.filter(r => r.e === 'g');
    const v = valOf(t.id);
    const tb = TB[t.id];
    const brandLine = tb.n >= 40 && tb.top.length
      ? `Brands named most here, on questions naming no brand (${fmt(tb.n)} answers): ${tb.top.slice(0, 3).map(([b, n]) => `${esc(b)} ${fmt(n)}`).join(', ')}.`
      : 'Too few answers to compare brands for this theme.';
    $('#themeDetail').innerHTML = `
      <p class="eyebrow">Theme ${rank} of ${T.length}</p>
      <h3>${esc(t.name)}</h3>
      <p class="def">${esc(t.plain)}</p>
      <div class="facts">
        <div><b>${pct(s.n, sub.length)}%</b>of answers in view (${fmt(s.n)})</div>
        <div><b>${pct(s.c, sc.length)}% · ${pct(s.g, sg.length)}%</b>ChatGPT · Google</div>
        <div><b>${pct(raised, notAsked.length)}%</b>of answers to questions that never mention it bring it up anyway</div>
        <div><b>${fmt(askedBack)}</b>answers ask the shopper about it</div>
      </div>
      <p class="check">${v && v.judged ? `Sample check: <b>${v.yes} of ${v.judged}</b> random matches confirmed by a reviewer.` : ''} ${brandLine}</p>
      <details><summary>How this theme is matched</summary>
        <p class="note">An answer counts once if any of these phrases appears in its text (case ignored, whole words). Headings the answers themselves use for it: ${t.labels.slice(0, 6).map(l => '“' + esc(l[0]) + '”').join(', ') || 'none common'}.</p>
        <ul class="patterns">${t.patterns.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      </details>
      <ol class="quotes" id="quoteList" tabindex="0" aria-label="Quotes for this theme"><li class="who">Loading quotes…</li></ol>
      <nav class="pager" id="quotePager" aria-label="Quote pages" hidden></nav>`;
    const ev = await loadEvidence().catch(() => null);
    if (current !== t.id) return;
    const list = $('#quoteList');
    if (!ev) { list.innerHTML = '<li class="who">Quotes could not be loaded.</li>'; return; }
    const hits = sub.filter(r => r.t.includes(t.id));
    const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; };
    const good = r => { const x = ev[r.q + '|' + r.e]?.[t.id] || ''; return x.includes('|') || x.split(' ').length < 8 ? 0 : 1; };
    hits.sort((a, b) => (good(b) - good(a)) || (Q[b.q][1] - Q[a.q][1]) || (hash(a.q + a.e) - hash(b.q + b.e)));
    const per = 5, pages = Math.ceil(hits.length / per), nav = $('#quotePager');
    const quote = r => {
      const text = ev[r.q + '|' + r.e]?.[t.id] || '';
      const hi = rx[t.id] ? esc(text).replace(new RegExp(rx[t.id].source, 'gi'), m => `<mark>${m}</mark>`) : esc(text);
      return `<li><p class="who">${ENGINE[r.e]} · ${Q[r.q][1] ? 'asked by a real person' : 'model-written question'}</p><p class="q">${esc(Q[r.q][0])}</p><blockquote>${hi}</blockquote></li>`;
    };
    const show = p => {
      quotePage = Math.min(Math.max(1, p), Math.max(1, pages));
      const from = (quotePage - 1) * per;
      list.innerHTML = hits.slice(from, from + per).map(quote).join('') || '<li class="who">No answer in this view raises this theme.</li>';
      pager(nav, quotePage, pages, go, `Quotes ${fmt(from + 1)}–${fmt(Math.min(from + per, hits.length))} of ${fmt(hits.length)}`);
    };
    const go = p => { show(p); list.scrollTop = 0; };
    show(quotePage);
  }
  fEngine.addEventListener('change', () => { quotePage = 1; renderThemes(); });
  fSource.addEventListener('change', () => { quotePage = 1; renderThemes(); });
  renderThemes();

  /* ---------- 02 asks ---------- */
  (function asks() {
    const c = {};
    for (const r of asking) for (const t of r.at) c[t] = (c[t] || 0) + 1;
    const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const max = top[0][1];
    $('#askChart').innerHTML = top.map(([id, n], i) => `<div class="hbar${i === 0 ? ' lead' : ''}"><span>${esc(TI[id].name)}</span><span class="track"><i style="width:${(100 * n) / max}%"></i></span><b>${fmt(n)}</b></div>`).join('');
    const ac = asking.filter(r => r.e === 'c').length, ag = asking.filter(r => r.e === 'g').length;
    const ask = VAL && VAL.asks ? ` Sample check: ${VAL.asks.yes} of ${VAL.asks.judged} random asks confirmed.` : '';
    $('#askEngines').textContent = `Answers that ask the shopper something, by theme of the question asked. ChatGPT asks in ${pct(ac, cRows.length)}% of its answers (${fmt(ac)}), Google in ${pct(ag, gRows.length)}% (${fmt(ag)}).${ask}`;
    const ex = A.asks.examples;
    $('#askQuotes').innerHTML = top.slice(0, 5).filter(([id]) => ex[id]).map(([id]) => {
      const [q, e, text] = ex[id];
      return `<div class="askq" data-rise><p class="who">${esc(e)} · asks about ${esc(TI[id].name.toLowerCase())}</p><p class="q">Shopper asked: ${esc(Q[q][0])}</p><blockquote>${esc(text)}</blockquote></div>`;
    }).join('');
  })();

  /* ---------- 03 brands ---------- */
  (function brands() {
    const top = brandList.slice(0, 12);
    const max = top[0][1];
    $('#brandChart').innerHTML = top.map(([name, n]) => {
      const cN = unbranded.filter(r => r.e === 'c' && r.b.includes(name)).length;
      return `<div class="brandrow"><span>${esc(name)}</span><span class="track"><i style="width:${(100 * n) / max}%"></i></span><b>${fmt(n)}</b><small>C ${cN} · G ${n - cN}</small></div>`;
    }).join('');
    const list = themeBrand.filter(x => x.n >= MIN_THEME && x.lead[1]).sort((a, b) => b.n - a.n);
    const maxShare = Math.max(...list.map(x => x.lead[1] / x.n));
    const leadRow = x => `<div class="leadrow">
        <span>${esc(x.name)}<small>${fmt(x.n)} answers</small></span>
        <span class="pair"><span class="track lead1"><i style="width:${(100 * x.lead[1] / x.n) / maxShare}%"></i></span><span><b>${esc(x.lead[0])}</b> ${pct1(x.lead[1], x.n)}%</span>
        <span class="track lead2"><i style="width:${(100 * x.second[1] / x.n) / maxShare}%"></i></span><span>${esc(x.second[0])} ${pct1(x.second[1], x.n)}%</span></span></div>`;
    const LEAD_PER = 7, leadPages = Math.ceil(list.length / LEAD_PER), chart = $('#leaderChart');
    let leadPage = 1;
    const renderLead = p => { const from = (p - 1) * LEAD_PER; chart.innerHTML = list.slice(from, from + LEAD_PER).map(leadRow).join(''); return from; };
    const showLead = p => {
      leadPage = p;
      const from = renderLead(p);
      chart.scrollTop = 0;
      pager($('#leaderPager'), p, leadPages, showLead, `Subjects ${from + 1}–${Math.min(from + LEAD_PER, list.length)} of ${list.length}, largest first`);
    };
    // On phones the chart is held at its tallest page, so the page buttons never move.
    const fitLead = () => {
      let max = 0;
      chart.style.setProperty('--lead-min', '0px');
      for (let p = 1; p <= leadPages; p++) { renderLead(p); max = Math.max(max, Math.ceil(chart.getBoundingClientRect().height)); }
      chart.style.setProperty('--lead-min', max + 'px');
      showLead(leadPage);
    };
    fitLead();
    let fitTimer;
    addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitLead, 150); }, { passive: true });
    $('#leaderNote').textContent = `Left out, under ${MIN_THEME} answers: ${themeBrand.filter(x => x.n < MIN_THEME).map(x => x.name).join(', ')}.`;
    const pages = A.own_sites.flatMap(o => o.pages.map(([title, n]) => [title, n, o.site])).sort((a, b) => b[1] - a[1]).slice(0, 8);
    $('#sitePages').innerHTML = pages.map(([title, n, site]) => `<li><span>${esc(title)}<small>${esc(site)}</small></span><b>${n}</b></li>`).join('');
    $('#ownTable').innerHTML = '<thead><tr><th>Brand site</th><th>Cited in</th><th>Brand named</th></tr></thead><tbody>' +
      A.own_sites.map(o => `<tr><td>${esc(o.site)}</td><td>${fmt(o.cited)}</td><td>${pct(o.named, o.cited)}%</td></tr>`).join('') + '</tbody>';
  })();

  /* ---------- 04 Reddit ---------- */
  (function reddit() {
    const top = A.threads.filter(t => t.title).slice(0, 12);
    $('#threadList').innerHTML = top.map(t => {
      const bs = (t.brands || []).slice(0, 4);
      return `<li><p class="t"><a href="${esc(t.url)}" rel="noopener">${esc(t.title)}</a></p>
        <p class="m">r/${esc(t.sub)} · cited in ${t.cited} answer${t.cited > 1 ? 's' : ''} · ${fmt(t.comments)} comments · ${bs.length ? 'brands discussed: ' + bs.map(esc).join(', ') : 'no brand named'}</p></li>`;
    }).join('');
  })();

  /* ---------- 05 trace ---------- */
  function renderTrace(e) {
    const tr = A.trace[e], qid = A.trace.q, q = Q[qid];
    const row = rows.find(r => r.q === qid && r.e === e);
    for (const b of $$('.trace-tabs button')) b.setAttribute('aria-selected', b.dataset.e === e);
    $('#stepQuestion').innerHTML = `<p class="who">${esc(q[3])} · ${q[1] ? 'asked by a real person' : 'model-written'}</p>
      <p style="font-family:var(--display);font-size:22px;line-height:1.2">${esc(q[0])}</p>
      <p>The question itself mentions: </p><ul class="tags">${q[2].map(id => `<li>${esc(TI[id].name)}</li>`).join('') || '<li>no theme</li>'}</ul>
      <p>It names no brand, so this answer also counts in the brand charts.</p>`;
    const rawHtml = esc(tr.raw.slice(0, 1600)).replace(/!\[[\s\S]*?\]\([^)]*\)/g, m => `<span class="img">${m.slice(0, 70)}…</span>`);
    $('#stepAnswer').innerHTML = `<p class="who">${ENGINE[e]} · ${fmt(tr.raw.length)} characters as captured</p><pre class="raw">${rawHtml}${tr.raw.length > 1600 ? '\n…' : ''}</pre>
      <p>Images, citation chips, link addresses and shopping cards are removed. The whole remaining text is read, not a sample.</p>`;
    const hit = (tr.hits.position || [])[0];
    let passage = '';
    if (hit) {
      const i = tr.clean.toLowerCase().indexOf(hit.toLowerCase());
      const a = Math.max(0, tr.clean.lastIndexOf('\n', i) + 1), b = tr.clean.indexOf('\n', i);
      passage = tr.clean.slice(a, b < 0 ? undefined : b).replace(/[*#]/g, '').trim();
    }
    const hl = esc(passage).replace(new RegExp(esc(hit || '###').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), m => `<mark>${m}</mark>`);
    $('#stepRule').innerHTML = `<p>Each of the ${T.length} themes is a list of phrases. Sleeping position matched <b>“${esc(hit || '')}”</b> in this line:</p>
      <blockquote style="margin:0 0 12px;padding-left:14px;border-left:3px solid var(--coral);font-size:16px">${hl}</blockquote>
      <p>All themes this answer was tagged with:</p><ul class="tags">${row.t.map(id => `<li class="${id === 'position' ? 'on' : ''}">${esc(TI[id].name)}</li>`).join('')}</ul>
      <p>${row.ask ? 'It ends by asking the shopper a question, so it also counts in the asks chart.' : 'It does not end with a question to the shopper.'}</p>`;
    const pos = rows.filter(r => r.t.includes('position')).length;
    const firmQ = rows.filter(r => Q[r.q][2].includes('firmness') && !Q[r.q][2].includes('position'));
    const firmPos = firmQ.filter(r => r.t.includes('position')).length;
    $('#stepCount').innerHTML = `<p class="bignum">${fmt(pos)}</p><p>answers out of ${fmt(rows.length)} bring up sleeping position, counted once per answer. This one is among them.</p>
      <p>The question asked about firmness and said nothing about how anyone sleeps. Of the ${fmt(firmQ.length)} answers to firmness questions like that, <b>${fmt(firmPos)} (${pct(firmPos, firmQ.length)}%)</b> bring up sleeping position anyway.</p>
      <button type="button" class="textbtn" id="openPosition">Open Sleeping position in the theme list</button>`;
    $('#openPosition').onclick = () => { current = 'position'; quotePage = 1; fEngine.value = 'all'; fSource.value = 'all'; renderThemes(); $('#themes').scrollIntoView(); };
  }
  for (const b of $$('.trace-tabs button')) b.addEventListener('click', () => renderTrace(b.dataset.e));
  renderTrace('c');

  /* ---------- 06 method ---------- */
  const m = A.meta;
  $('#pipeline').innerHTML = [
    ['Load the four files', `${fmt(m.questions)} questions, ${fmt(m.answer_records)} answer records, ${fmt(m.links)} cited links, ${fmt(m.threads)} Reddit threads, all from the exercise CSVs.`],
    ['First pass in n8n', 'On the MacBook, an n8n workflow indexes every answer in PostgreSQL, cuts the text into chunks and sends each chunk to a local model (Qwen 2.5 7B, through LiteLLM), which names the buying subjects in it. A checkpoint is saved after every chunk. It reads every word with a model, so a full run takes many hours. Its findings are compared with the themes below.'],
    ['Keep real answers', `${fmt(m.status['no answer'])} records have no answer. ${fmt(m.status['off topic'])} answers barely mention mattresses or sleep (fewer than ${m.min_context_words} such words) and are set aside. ${fmt(m.status.kept)} are kept.`],
    ['Find the themes', `The answers' own headings and bold labels (${fmt(m.labels)} distinct) were read and grouped into ${T.length} themes, each written as a list of phrases.`],
    ['Tag every answer', 'Each kept answer is read in full and tagged once per theme it mentions, with the exact passage saved as evidence. Brands, cited sites and Reddit threads are tagged the same way.'],
    ['Check on samples', 'Random tagged passages were judged yes or no by separate AI reviewers (Claude agents) that never saw the counts. Weak rules were fixed, then fresh samples were judged. 30 more answers were labelled from scratch to measure what the rules miss. Every verdict is saved for a person to audit.'],
  ].map(([h, p]) => `<li data-rise><b>${h}</b>${p}</li>`).join('');
  if (VAL) {
    $('#valSummary').innerHTML = `Separate AI reviewers, reading each passage blind to the counts, confirmed <b>${VAL.passages.yes} of ${VAL.passages.judged}</b> randomly sampled tagged passages (${pct(VAL.passages.yes, VAL.passages.judged)}%). On ${VAL.gold.answers} answers labelled from scratch, the rules found <b>${pct(VAL.gold.both, VAL.gold.reviewer_themes)}%</b> of the themes the reviewer marked, and ${pct(VAL.gold.both, VAL.gold.rule_themes)}% of the rules' tags agreed with the reviewer. ${VAL.brands ? `Brand check: ${VAL.brands.yes} of ${VAL.brands.judged} sampled brand mentions confirmed, 2 for each of the ${VAL.brands.count} brands named most.` : ''}`;
    const vt = [...VAL.themes].sort((a, b) => (TI[b.id].answers - TI[a.id].answers));
    $('#valTable').innerHTML = '<thead><tr><th>Theme</th><th>Confirmed</th><th>Missed in 30 answers</th></tr></thead><tbody>' +
      vt.map(v => `<tr><td>${esc(TI[v.id].name)}</td><td>${v.yes}/${v.judged}<span class="meterc"><i style="width:${(100 * v.yes) / Math.max(1, v.judged)}%"></i></span></td><td>${v.gold_tp + v.gold_fn ? `${v.gold_fn} of ${v.gold_tp + v.gold_fn}` : '–'}</td></tr>`).join('') + '</tbody>';
  }
  /* n8n discovery run: capture.json gains Qwen's findings when the MacBook publisher pushes a finished run */
  function n8nBlock(cap, help) {
    const d = cap && cap.analysis_run && cap.discovery && Array.isArray(cap.discovery.findings) ? cap.discovery : null;
    if (!d) {
      $('#n8nCheck').innerHTML = '<h4>1 · n8n discovery run (MacBook + Mac mini)</h4><p class="note">Still running, on two machines. n8n on the MacBook sends each answer chunk to Qwen 2.5 7B through LiteLLM and keeps every buying phrase it names. To finish sooner, the same model file on the Mac mini reads the queue from the other end, with the same prompt and the same word-for-word check, and saves into the same database (analysis/n8n_helper.py). When every chunk has a result, n8n proves nothing was skipped, its publisher pushes the results to capture.json and this box fills in on its own: how many of Qwen’s phrases fall under the 23 themes, and which ones do not.</p>';
      return;
    }
    const tests = T.flatMap(t => [rx[t.id] && new RegExp(rx[t.id].source, 'i'), t.aliases && new RegExp(t.aliases, 'i')]).filter(Boolean);   // rule or short alias, as in qwen_summary.py
    const phrases = d.findings.map(f => String(f.quote || '').trim()).filter(Boolean);
    // Qwen often names a brand or product ("Helix Midnight Luxe") as the subject. Those belong to the
    // Brands section, so they are counted apart. Names that are also ordinary words count only capitalized.
    const pat = n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-\s]+/g, '[-\\s]?');
    const names = [...A.brands.map(b => b.name), ...Object.keys(A.retail || {})];
    const common = new Set(['Bear', 'Owl', 'Plank', 'Titan', 'Birch', 'Emma', 'Spindle', 'Cocoon', 'Siena', 'Lull', 'Purple', 'Avocado', 'Big Fig', 'Vaya', 'Layla', 'Puffy']);
    const brandRx = [new RegExp(`\\b(?:${names.filter(n => !common.has(n)).map(pat).join('|')})s?\\b`, 'i'),   // "WinkBeds" too
      new RegExp(`\\b(?:${names.filter(n => common.has(n)).map(pat).join('|')})s?\\b`)];
    // A phrase that spells out a website the answers cite ("Sleepopolis", "Sleep Like the Dead") is a name too.
    const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const plain = new Set(['mattress', 'mattresses', 'sleep', 'pillow', 'bedding', 'reviews']);   // site names that are ordinary words
    const siteNames = new Set((A.sites || []).map(s => flat(s.site.replace(/^www\./, '').split('.')[0])).filter(n => n.length > 4 && !plain.has(n)));
    const isSite = ph => { const f = flat(ph); return siteNames.has(f) || siteNames.has('the' + f) || siteNames.has(f.replace(/^the/, '')); };
    const miss = {};
    let covered = 0, named = 0;
    for (const ph of phrases) {
      if (tests.some(r => r.test(ph))) covered++;
      else if (brandRx.some(r => r.test(ph)) || isSite(ph)) named++;
      else { const k = ph.toLowerCase().replace(/\s+/g, ' ').slice(0, 60); miss[k] = (miss[k] || 0) + 1; }
    }
    const helper = help && help.chunks ? ` n8n on the MacBook read ${fmt(d.chunks - help.chunks)} of them through LiteLLM; the Mac mini read the other ${fmt(help.chunks)} with the same model file, prompt and check, to finish sooner${help.test_chunks ? `; on ${fmt(help.test_chunks)} chunks read on both machines, ${fmt(help.test_identical)} came back identical and ${fmt(help.test_phrases_shared)} of the MacBook’s ${fmt(help.test_phrases_macbook)} phrases were named by both, since the same model on a different chip can word a phrase differently` : ''}.` : '';
    $('#n8nCheck').innerHTML = `<h4>1 · n8n discovery run (MacBook${help && help.chunks ? ' + Mac mini' : ''})</h4><p class="note">Qwen 2.5 7B${help && help.chunks ? '' : ', called by n8n through LiteLLM,'} read ${fmt(d.chunks)} chunks of ${fmt(d.answers)} answers and named ${fmt(phrases.length)} buying phrases found word for word in the text.${helper} <b>${pct(covered, phrases.length)}%</b> fall under one of the ${T.length} themes and <b>${pct(named, phrases.length)}%</b> are names: brands, products and stores, which the Brands section counts, or websites the answers cite, such as Sleepopolis. The rest is a long tail: no other phrase was named more than ${fmt(ranked(miss)[0]?.[1] || 0)} times. The most frequent of those:</p>
      <ul class="cross">${ranked(miss).slice(0, 12).map(([k, n]) => `<li><span>${esc(k)}</span><span>${fmt(n)}</span></li>`).join('')}</ul>`;
  }
  n8nBlock(null);
  const loadCapture = () => Promise.all([fetch('capture.json' + VER).then(r => r.json()),
    fetch('helper.json' + VER).then(r => (r.ok ? r.json() : null)).catch(() => null)]).then(([c, h]) => n8nBlock(c, h)).catch(() => {});
  if (QW) {
    $('#crossCheck').innerHTML = `<h4>2 · Second local-model pass (Mac mini)</h4><p class="note">${esc(QW.summary)}</p><ul class="cross">${QW.uncovered.slice(0, 16).map(([s, n]) => `<li><span>${esc(s)}</span><span>${n}</span></li>`).join('')}</ul>`;
  } else {
    $('#crossCheck').innerHTML = '<h4>2 · Second local-model pass (Mac mini)</h4><p class="note">The same model, run on the Mac mini, lists each whole answer’s subjects without seeing the theme list. Its result is added here when it finishes.</p>';
  }
  $('#limits').innerHTML = [
    'One capture: 8–9 November 2026, US, logged out. AI answers change from day to day.',
    `${pct(Q && Object.values(Q).filter(q => !q[1]).length, m.questions)}% of the questions were written by a model that had read AI answers, not asked by people. Use the “Asked by a real person” filter to check any finding; the main findings hold there.`,
    'Phrase rules miss paraphrases. On 30 answers labelled from scratch they found about 85% of themes; Spinal alignment and Delivery miss the most.',
    'The sample checks were made by AI reviewers, not people. Their verdicts are published in analysis/validation/ so a person can audit them.',
    'A brand counts when it is named anywhere in the answer, including product cards, not only when it is recommended.',
    'Counts show what AI says, not what buyers want, what they buy, or how often a question is searched.',
  ].map(s => `<li>${esc(s)}</li>`).join('');

  /* ---------- reveal and nav ---------- */
  window.atlasRise = true;
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
  // Anything already on screen shows at once, so the first screen never waits on the observer.
  for (const el of $$('[data-rise]')) (!io || el.getBoundingClientRect().top < innerHeight) ? el.classList.add('in') : io.observe(el);
  // Safety net: if the observer never fires (some embedded or background views), show everything.
  setTimeout(() => { if ($$('[data-rise].in').length < 3) document.documentElement.classList.toggle('js-rise', false); }, 3000);
  const links = $$('header nav a[href^="#"]');
  const nav = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => {
    if (en.isIntersecting) links.forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' }) : null;
  if (nav) for (const s of $$('main>section[id]')) nav.observe(s);
  if ('requestIdleCallback' in window) requestIdleCallback(() => { loadEvidence().catch(() => {}); loadCapture(); });
  else setTimeout(loadCapture, 1500);
})();
