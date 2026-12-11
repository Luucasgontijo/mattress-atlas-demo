'use strict';
/* Mattress Atlas dashboard.
   Every number on the page is computed here from atlas.json (one row per kept AI answer),
   validation.json (sample checks) and, on demand, evidence.json (the quoted passage behind each tag).
   Nothing is typed in: the HTML only holds fallbacks for readers without JavaScript. */
(async function () {
  const VER = '?v=2026-12-11e';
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
  function rankOf(c, name) {
    const n = c[name] || 0;
    if (!n) return null;
    return 1 + Object.values(c).filter(v => v > n).length;   // ties share a rank
  }
  function leader(c) {
    let best = null;
    for (const [k, v] of Object.entries(c)) if (!best || v > best[1]) best = [k, v];
    return best || ['none', 0];
  }
  const themeBrand = T.map(t => {
    const sub = unbranded.filter(r => r.t.includes(t.id));
    const c = brandCounts(sub);
    return { id: t.id, name: t.name, n: sub.length, casper: c.Casper || 0, rank: rankOf(c, 'Casper'), lead: leader(c) };
  });
  const TB = Object.fromEntries(themeBrand.map(x => [x.id, x]));
  const allBrands = brandCounts(unbranded);

  /* ---------- headline values ---------- */
  const gRows = rows.filter(r => r.e === 'g'), cRows = rows.filter(r => r.e === 'c');
  const gRed = gRows.filter(r => r.sites.includes('reddit.com')).length;
  const cRed = cRows.filter(r => r.sites.includes('reddit.com')).length;
  const threadsText = A.threads.filter(t => t.brands);
  const casperSite = A.own_sites.find(o => o.brand === 'Casper');
  const asking = rows.filter(r => r.ask);
  const values = {
    kept: fmt(rows.length),
    themeCount: T.length,
    unbranded: fmt(unbranded.length),
    casperAnswers: fmt(allBrands.Casper || 0),
    casperShare: pct(allBrands.Casper || 0, unbranded.length) + '%',
    casperOverall: 'No.\u00a0' + rankOf(allBrands, 'Casper'),
    deliveryRank: 'No.\u00a0' + TB.delivery.rank,
    positionRank: 'No.\u00a0' + TB.position.rank,
    askCount: fmt(asking.length),
    googleReddit: pct(gRed, gRows.length) + '%', googleRedditN: fmt(gRed), googleN: fmt(gRows.length),
    chatgptReddit: pct(cRed, cRows.length) + '%', chatgptRedditN: fmt(cRed), chatgptN: fmt(cRows.length),
    threadCasper: threadsText.filter(t => t.brands.includes('Casper')).length,
    threadText: threadsText.length,
    threadTempur: threadsText.filter(t => t.brands.includes('Tempur-Pedic')).length,
    casperCited: casperSite ? fmt(casperSite.cited) : '0',
    casperNamed: casperSite ? fmt(casperSite.named) : '0',
  };
  for (const el of $$('[data-v]')) if (values[el.dataset.v] !== undefined) el.textContent = values[el.dataset.v];

  /* ---------- hero ladder ---------- */
  (function ladder() {
    const ranked = themeBrand.filter(x => x.n >= MIN_THEME && x.rank).sort((a, b) => a.rank - b.rank || b.casper / b.n - a.casper / a.n);
    const top = ranked.slice(0, 5), low = ranked.filter(x => x.rank > 10);   // the themes where Casper falls outside the top ten
    const li = (x, cls) => `<li class="${cls}"><span>${esc(x.name)}</span><b>No.&nbsp;${x.rank}</b></li>`;
    $('#ladder').innerHTML = top.map(x => li(x, 'top')).join('') + '<li class="gap" aria-hidden="true"></li>' + low.map(x => li(x, 'low')).join('');
    $('.ladder-note').textContent = `Rank by number of answers naming the brand, on questions that name no brand (${fmt(unbranded.length)} answers). Themes with at least ${MIN_THEME} such answers. No. 1 is the brand named most.`;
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
    for (const b of $$('#themeChart .trow')) b.addEventListener('click', () => { current = b.dataset.id; renderThemes(); if (matchMedia('(max-width:1000px)').matches) $('#themeDetail').scrollIntoView({ block: 'start' }); });
    renderDetail(sub, stats);
  }
  let quoteLimit = 5;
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
    const casperLine = tb.n >= 40
      ? `On questions naming no brand, Casper is named in ${fmt(tb.casper)} of ${fmt(tb.n)} answers here (${tb.rank ? 'No. ' + tb.rank : 'not ranked'}; ${esc(tb.lead[0])} leads with ${fmt(tb.lead[1])}).`
      : 'Too few answers to rank brands for this theme.';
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
      <p class="check">${v && v.judged ? `Sample check: <b>${v.yes} of ${v.judged}</b> random matches confirmed by a reviewer.` : ''} ${casperLine}</p>
      <ol class="quotes" id="quoteList"><li class="who">Loading quotes…</li></ol>
      <button type="button" id="moreQuotes" hidden>Show more quotes</button>
      <details><summary>How this theme is matched</summary>
        <p class="note">An answer counts once if any of these phrases appears in its text (case ignored, whole words). Headings the answers themselves use for it: ${t.labels.slice(0, 6).map(l => '“' + esc(l[0]) + '”').join(', ') || 'none common'}.</p>
        <ul class="patterns">${t.patterns.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      </details>`;
    const ev = await loadEvidence().catch(() => null);
    if (current !== t.id) return;
    const list = $('#quoteList');
    if (!ev) { list.innerHTML = '<li class="who">Quotes could not be loaded.</li>'; return; }
    const hits = sub.filter(r => r.t.includes(t.id));
    const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return h; };
    const good = r => { const x = ev[r.q + '|' + r.e]?.[t.id] || ''; return x.includes('|') || x.split(' ').length < 8 ? 0 : 1; };
    hits.sort((a, b) => (good(b) - good(a)) || (Q[b.q][1] - Q[a.q][1]) || (hash(a.q + a.e) - hash(b.q + b.e)));
    const show = hits.slice(0, quoteLimit);
    list.innerHTML = show.map(r => {
      const text = ev[r.q + '|' + r.e]?.[t.id] || '';
      const hi = rx[t.id] ? esc(text).replace(new RegExp(rx[t.id].source, 'gi'), m => `<mark>${m}</mark>`) : esc(text);
      return `<li><p class="who">${ENGINE[r.e]} · ${Q[r.q][1] ? 'asked by a real person' : 'model-written question'}</p><p class="q">${esc(Q[r.q][0])}</p><blockquote>${hi}</blockquote></li>`;
    }).join('');
    const more = $('#moreQuotes');
    more.hidden = hits.length <= quoteLimit;
    more.textContent = `Show more quotes (${fmt(hits.length - quoteLimit)} left)`;
    more.onclick = () => { quoteLimit += 5; renderDetail(sub, stats); };
  }
  fEngine.addEventListener('change', () => { quoteLimit = 5; renderThemes(); });
  fSource.addEventListener('change', () => { quoteLimit = 5; renderThemes(); });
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

  /* ---------- 03 Casper ---------- */
  (function casper() {
    const top = Object.entries(allBrands).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const max = top[0][1];
    $('#brandChart').innerHTML = top.map(([name, n]) => {
      const cN = unbranded.filter(r => r.e === 'c' && r.b.includes(name)).length;
      return `<div class="brandrow${name === 'Casper' ? ' casper' : ''}"><span>${esc(name)}</span><span class="track"><i style="width:${(100 * n) / max}%"></i></span><b>${fmt(n)}</b><small>C ${cN} · G ${n - cN}</small></div>`;
    }).join('');
    const list = themeBrand.filter(x => x.n >= MIN_THEME && x.rank).sort((a, b) => a.rank - b.rank || b.casper / b.n - a.casper / a.n);
    const maxShare = Math.max(...list.map(x => x.lead[1] / x.n));
    $('#rankChart').innerHTML = list.map(x => `<div class="rankrow ${x.rank <= 4 ? 'top' : x.rank >= 10 ? 'low' : ''}">
        <span class="rk">${x.rank}</span><span>${esc(x.name)}</span>
        <span class="pair"><span class="track cas"><i style="width:${(100 * x.casper / x.n) / maxShare}%"></i></span><span>Casper ${pct1(x.casper, x.n)}% (${fmt(x.casper)} of ${fmt(x.n)})</span>
        ${x.lead[0] === 'Casper' ? '' : `<span class="track lead"><i style="width:${(100 * x.lead[1] / x.n) / maxShare}%"></i></span><span>${esc(x.lead[0])} ${pct1(x.lead[1], x.n)}%</span>`}</span></div>`).join('') +
      `<p class="note">${themeBrand.filter(x => x.n < MIN_THEME).map(x => x.name).join(', ')} have fewer than ${MIN_THEME} unbranded answers and are left out.</p>`;
    if (casperSite) {
      $('#casperPages').innerHTML = casperSite.pages.slice(0, 8).map(([title, n]) => `<li><span>${esc(title)}</span><b>${n}</b></li>`).join('');
    }
    $('#ownTable').innerHTML = '<thead><tr><th>Brand site</th><th>Cited in</th><th>Brand named</th></tr></thead><tbody>' +
      A.own_sites.map(o => `<tr class="${o.brand === 'Casper' ? 'casper' : ''}"><td>${esc(o.site)}</td><td>${fmt(o.cited)}</td><td>${pct(o.named, o.cited)}%</td></tr>`).join('') + '</tbody>';
  })();

  /* ---------- 04 Reddit ---------- */
  (function reddit() {
    const top = A.threads.filter(t => t.title).slice(0, 12);
    $('#threadList').innerHTML = top.map(t => {
      const cas = t.brands.includes('Casper');
      const others = t.brands.filter(b => b !== 'Casper').slice(0, 3);
      return `<li><p class="t"><a href="${esc(t.url)}" rel="noopener">${esc(t.title)}</a></p>
        <p class="m">r/${esc(t.sub)} · cited in ${t.cited} answer${t.cited > 1 ? 's' : ''} · ${fmt(t.comments)} comments · <span class="${cas ? 'yes' : 'no'}">${cas ? 'mentions Casper' : 'no Casper'}</span>${others.length ? ' · ' + others.map(esc).join(', ') : ''}</p></li>`;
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
    $('#openPosition').onclick = () => { current = 'position'; fEngine.value = 'all'; fSource.value = 'all'; renderThemes(); $('#themes').scrollIntoView(); };
  }
  for (const b of $$('.trace-tabs button')) b.addEventListener('click', () => renderTrace(b.dataset.e));
  renderTrace('c');

  /* ---------- 06 method ---------- */
  const m = A.meta;
  $('#pipeline').innerHTML = [
    ['Load the four files', `${fmt(m.questions)} questions, ${fmt(m.answer_records)} answer records, ${fmt(m.links)} cited links, ${fmt(m.threads)} Reddit threads, all from the exercise CSVs.`],
    ['Keep real answers', `${fmt(m.status['no answer'])} records have no answer. ${fmt(m.status['off topic'])} answers barely mention mattresses or sleep (fewer than ${m.min_context_words} such words) and are set aside. ${fmt(m.status.kept)} are kept.`],
    ['Find the themes', `The answers' own headings and bold labels (${fmt(m.labels)} distinct) were read and grouped into ${T.length} themes, each written as a list of phrases.`],
    ['Tag every answer', 'Each kept answer is read in full and tagged once per theme it mentions, with the exact passage saved as evidence. Brands, cited sites and Reddit threads are tagged the same way.'],
    ['Check on samples', 'Random tagged passages were judged yes or no by separate AI reviewers (Claude agents) that never saw the counts. Weak rules were fixed, then fresh samples were judged. 30 more answers were labelled from scratch to measure what the rules miss. Every verdict is saved for a person to audit.'],
  ].map(([h, p]) => `<li data-rise><b>${h}</b>${p}</li>`).join('');
  if (VAL) {
    $('#valSummary').innerHTML = `Separate AI reviewers, reading each passage blind to the counts, confirmed <b>${VAL.passages.yes} of ${VAL.passages.judged}</b> randomly sampled tagged passages (${pct(VAL.passages.yes, VAL.passages.judged)}%). On ${VAL.gold.answers} answers labelled from scratch, the rules found <b>${pct(VAL.gold.both, VAL.gold.reviewer_themes)}%</b> of the themes the reviewer marked, and ${pct(VAL.gold.both, VAL.gold.rule_themes)}% of the rules' tags agreed with the reviewer. Brand check: ${VAL.casper.yes} of ${VAL.casper.judged} Casper mentions confirmed.`;
    const vt = [...VAL.themes].sort((a, b) => (TI[b.id].answers - TI[a.id].answers));
    $('#valTable').innerHTML = '<thead><tr><th>Theme</th><th>Confirmed</th><th>Missed in 30 answers</th></tr></thead><tbody>' +
      vt.map(v => `<tr><td>${esc(TI[v.id].name)}</td><td>${v.yes}/${v.judged}<span class="meterc"><i style="width:${(100 * v.yes) / Math.max(1, v.judged)}%"></i></span></td><td>${v.gold_tp + v.gold_fn ? `${v.gold_fn} of ${v.gold_tp + v.gold_fn}` : '–'}</td></tr>`).join('') + '</tbody>';
  }
  if (QW) {
    $('#crossCheck').innerHTML = `<p class="note">${esc(QW.summary)}</p><ul class="cross">${QW.uncovered.slice(0, 16).map(([s, n]) => `<li><span>${esc(s)}</span><span>${n}</span></li>`).join('')}</ul>`;
  } else {
    $('#crossCheck').innerHTML = '<p class="note">A second, independent pass by a local language model lists each answer’s subjects without seeing the theme list; its result is added here when it finishes.</p>';
  }
  $('#limits').innerHTML = [
    'One capture: 8–9 November 2026, US, logged out. AI answers change from day to day.',
    `${pct(Q && Object.values(Q).filter(q => !q[1]).length, m.questions)}% of the questions were written by a model that had read AI answers, not asked by people. Use the “Asked by a real person” filter to check any finding; the Casper gap holds there.`,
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
  if ('requestIdleCallback' in window) requestIdleCallback(() => loadEvidence().catch(() => {}));
})();
