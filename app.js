'use strict';
/* Mattress Atlas dashboard.
   capture.json comes in two shapes and both must render:
   - the November snapshot: no analysis_run, discovery = {sample, seconds, headings, findings[{row, theme, quote}]}
   - a completed full run from the MacBook publisher: analysis_run = {run_id, created_at},
     discovery = {mode:'full-text', answers, chunks, findings[{row:'q · engine · chunk N', quote}]}
   Answer rows: [question_id, engine, status, hits{theme: passage}, domains[], cited_threads[], brands[]]
   Questions:   {id: [text, human, asked[], discovery_source, reddit_url]} */
const el = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const pct = (n,d) => d ? Math.round(100*n/d)+'%' : '—';
const number = n => n.toLocaleString('en-US');
const HERO_THEME = 'Sleeping position', ASK_THEME = 'Firmness', HOTEL = 'q_e3c71616e684fef499ea38fc';
const ENGINES = ['ChatGPT','Google AI Overview'];
let D, Q, A, hero, eligibleHero, patterns = {};
let chosen = HERO_THEME, story = true, expanded = true, limit = 5, focusId = null;

/* Same matching the workflow uses: word boundaries, case-insensitive. */
function compileRules(rules){
  for (const [name, source] of Object.entries(rules)) {
    try { patterns[name] = new RegExp('\\b(?:'+source+')\\b','gi'); } catch (e) { console.warn('Rule not supported in this browser', name); }
  }
}
function highlight(text, theme){
  const re = patterns[theme];
  if (!re) return esc(text);
  re.lastIndex = 0;
  let out = '', last = 0, m;
  while ((m = re.exec(text))) {
    if (!m[0]) { re.lastIndex++; continue; }
    out += esc(text.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>';
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}
function matchesRule(text, theme){ const re = patterns[theme]; if (!re) return false; re.lastIndex = 0; return re.test(text); }

function inOrigin(q){ const v = el('origin').value; return v === 'all' || (v === 'human') === q[1]; }
function filtered(){ return A.filter(r => inOrigin(Q[r[0]]) && (el('engine').value === 'Both engines' || el('engine').value === r[1])); }
function scoped(){ return story ? hero : filtered(); }

/* ---------- Theme chart ---------- */
function chart(){
  const rows = filtered();
  const ranked = Object.keys(D.rules).map(name => {
    const base = rows.filter(r => !Q[r[0]][2].includes(name));
    return {name, n: base.filter(r => r[3][name]).length, d: base.length};
  }).sort((x,y) => (y.d ? y.n/y.d : 0) - (x.d ? x.n/x.d : 0));
  el('chart').replaceChildren();
  ranked.slice(0, expanded ? ranked.length : 6).forEach(({name,n,d}) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'bar' + (name === HERO_THEME ? ' hero-theme' : '');
    b.setAttribute('aria-pressed', String(!story && name === chosen));
    b.innerHTML = '<span>'+esc(name)+'</span><span class="track" aria-hidden="true"><i style="width:'+(d ? 100*n/d : 0)+'%"></i></span><small><b>'+pct(n,d)+'</b>'+number(n)+' / '+number(d)+'</small>';
    b.setAttribute('aria-label', name+': '+n+' of '+d+' eligible answers, '+pct(n,d)+'. Show the rows.');
    b.onclick = () => { chosen = name; story = false; focusId = null; reset(); el('evidence').scrollIntoView(); };
    el('chart').append(b);
  });
  const toggle = el('more');
  toggle.querySelector('.more-label').textContent = expanded ? 'Show top 6' : 'Show all '+ranked.length+' themes';
  toggle.setAttribute('aria-expanded', String(expanded));
}

/* ---------- Evidence desk ---------- */
function topValues(rows, index){
  const map = new Map();
  for (const r of rows) for (const value of new Set(r[index])) map.set(value, (map.get(value)||0)+1);
  return [...map].sort((a,b) => b[1]-a[1]).slice(0,4).map(([v,n]) => esc(v)+' ('+n+')').join(', ') || 'None captured';
}
function evidence(){
  const cohort = scoped(), base = cohort.filter(r => !Q[r[0]][2].includes(chosen)), hit = base.filter(r => r[3][chosen]);
  const asked = [...new Set(cohort.map(r => r[0]))].filter(k => Q[k][2].includes(chosen));
  const casper = hit.filter(r => r[6].includes('casper'));
  el('detail').textContent = chosen;
  el('scope').textContent = story
    ? 'Headline cohort · human-sourced questions about firmness · both engines'
    : 'Explorer · '+el('origin').selectedOptions[0].text+' · '+el('engine').value;
  const metric = (v,l) => '<div><b>'+v+'</b>'+l+'</div>';
  el('metrics').innerHTML = metric(number(asked.length), 'questions ask about it') + metric(number(hit.length)+' / '+number(base.length), 'answers introduce it ('+pct(hit.length, base.length)+')') + metric(casper.length, 'of these name Casper');
  const pairedIds = new Map();
  for (const r of base) { if (!pairedIds.has(r[0])) pairedIds.set(r[0], new Set()); pairedIds.get(r[0]).add(r[1]); }
  const paired = base.filter(r => pairedIds.get(r[0]).size === 2);
  const rates = ENGINES.map(e => { const rows = paired.filter(r => r[1] === e); return e+' '+rows.filter(r => r[3][chosen]).length+'/'+rows.length; });
  el('sources').innerHTML = '<b>Domains linked by these '+hit.length+' answers</b> &nbsp;'+topValues(hit,4)+'<br><b>Tracked brands named in them</b> &nbsp;'+topValues(hit,6)+(paired.length ? '<br><b>Same questions, both engines</b> &nbsp;'+rates.join(' · ') : '');
  const kind = el('kind').value;
  let rows = kind === 'asked' ? asked : kind === 'base' ? base : kind === 'casper' ? casper : hit;
  const keyOf = r => kind === 'asked' ? r : r[0];
  if (focusId) rows = [...rows.filter(r => keyOf(r) === focusId).sort((a,b) => kind === 'asked' ? 0 : ENGINES.indexOf(a[1]) - ENGINES.indexOf(b[1])), ...rows.filter(r => keyOf(r) !== focusId)];
  el('rows').innerHTML = rows.slice(0, limit).map(r => {
    const k = keyOf(r), q = Q[k], pinned = k === focusId;
    let html = '<article'+(pinned ? ' class="focus" tabindex="-1"' : '')+' id="row-'+esc(k)+'-'+(kind === 'asked' ? 'q' : esc(r[1]).replace(/\W+/g,''))+'"><code>'+esc(k)+' · '+esc(kind === 'asked' ? q[3] : r[1])+'</code>'+(pinned ? '<span class="pin">Hotel example</span>' : '')+'<h3>'+esc(q[0])+'</h3>';
    if (kind !== 'asked') {
      html += r[3][chosen] ? '<blockquote>'+highlight(r[3][chosen], chosen)+'</blockquote>' : '<p>No matching passage for this theme.</p>';
      html += '<details><summary>Answer sources and brand mentions</summary><p>Cited domains: '+esc(r[4].join(', ') || 'None resolved')+'<br>Tracked brands: '+esc(r[6].join(', ') || 'None matched')+'</p>';
      for (const [,title,url] of r[5]) if (/^https?:\/\//i.test(url)) html += '<p>Cited Reddit thread · <a href="'+esc(url)+'">'+esc(title)+'</a></p>';
      html += '</details>';
    }
    if (/^https?:\/\//i.test(q[4])) html += '<p>Question originated on <a href="'+esc(q[4])+'">Reddit</a>.</p>';
    return html+'</article>';
  }).join('') || '<p>No rows in this selection.</p>';
  el('next').hidden = rows.length <= limit;
}
function reset(){ limit = 5; el('kind').value = 'introduced'; syncMenus(); chart(); evidence(); }

/* Jump from any hotel link straight to its pinned rows. */
function openHotel(event){
  event.preventDefault();
  chosen = HERO_THEME; story = true; focusId = HOTEL;
  el('origin').value = 'human'; el('engine').value = 'Both engines';
  reset();
  const row = document.querySelector('#rows article.focus');
  (row || el('evidence')).scrollIntoView({block: row ? 'center' : 'start'});
  if (row) row.focus({preventScroll: true});
  history.replaceState(null, '', '#evidence');
}

/* ---------- Hero, trace and method, all computed from rows ---------- */
function renderHero(){
  const hits = eligibleHero.filter(r => r[3][HERO_THEME]).length;
  const other = A.filter(r => Q[r[0]][1] && !Q[r[0]][2].includes(ASK_THEME) && !Q[r[0]][2].includes(HERO_THEME));
  el('heroCount').textContent = hits+' of '+eligibleHero.length;
  el('heroShare').textContent = pct(hits, eligibleHero.length);
  el('heroBaseline').textContent = pct(other.filter(r => r[3][HERO_THEME]).length, other.length);
  el('quoteCount').textContent = hits;
  el('themeCount').textContent = Object.keys(D.rules).length;
  const chat = A.find(r => r[0] === HOTEL && r[1] === 'ChatGPT');
  if (chat && chat[3][HERO_THEME]) document.querySelector('.hotel blockquote').innerHTML = '“'+highlight(chat[3][HERO_THEME], HERO_THEME)+'”';
  let snap;
  if (D.analysis_run) {
    const when = new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(D.analysis_run.created_at));
    snap = 'Data: <b>full-text analysis run</b> '+esc(D.analysis_run.run_id)+', completed '+esc(when)+' (São Paulo). Counts use reviewed rules v1.';
  } else {
    snap = 'Data: <b>published November snapshot</b>, reviewed rules v1. The full-text discovery run has not been published yet.';
  }
  el('snapshot').innerHTML = snap;
}

function renderTrace(){
  const q = Q[HOTEL];
  const rows = D.answers.filter(r => r[0] === HOTEL);
  if (!q || !rows.length) { el('steps').innerHTML = '<li>The hotel example is not part of this capture.</li>'; return; }
  const themesAsked = q[2];
  el('stepQuestion').innerHTML = '<p><b>“'+esc(q[0])+'”</b></p><p class="who">'+esc(HOTEL)+'<br>'+(q[1] ? 'Asked by a real person' : 'Model-written')+' · '+esc(q[3])+'</p>'
    + '<p>Themes the rules find in the question:</p><ul class="tags">'+themesAsked.map(t => '<li>'+esc(t)+'</li>').join('')+'<li class="off">'+(themesAsked.includes(HERO_THEME) ? '' : 'no ')+esc(HERO_THEME.toLowerCase())+'</li></ul>'
    + '<p>It asks about firmness and leaves sleeping position out, so its answers join the headline base.</p>';
  el('stepAnswer').innerHTML = ENGINES.map(engine => {
    const r = rows.find(x => x[1] === engine);
    if (!r) return '<p class="who">'+esc(engine)+' · no record</p>';
    if (r[2] !== 'kept') return '<p class="who">'+esc(engine)+' · excluded ('+esc(r[2])+')</p>';
    return '<p class="who">'+esc(engine)+'</p>'+(r[3][HERO_THEME] ? '<blockquote>'+highlight(r[3][HERO_THEME], HERO_THEME)+'</blockquote>' : '<p>No sleeping-position passage.</p>');
  }).join('') + '<p>The workflow keeps the first passage that matches, one per theme per answer.</p>';
  el('stepRule').innerHTML = '<p>An answer counts for <b>sleeping position</b> when a passage of six or more words names a sleeper type (side, back, stomach, combination), “sleep position(s)” or “sleep on my/your side”.</p>'
    + '<p><code>'+esc(D.rules[HERO_THEME] || '')+'</code></p>'
    + '<p>Matched once per engine answer, however often it repeats. The same rule runs on the question, which is how step 01 knows the buyer did not ask.</p>';
  const hits = eligibleHero.filter(r => r[3][HERO_THEME]);
  const mine = hits.filter(r => r[0] === HOTEL).length;
  const engineLine = ENGINES.map(e => e+' '+hits.filter(r => r[1] === e).length+' / '+eligibleHero.filter(r => r[1] === e).length).join('<br>');
  el('stepCount').innerHTML = '<p class="bignum">'+hits.length+' / '+eligibleHero.length+'</p><div class="meter" aria-hidden="true"><i style="width:'+(100*hits.length/eligibleHero.length)+'%"></i></div>'
    + '<p>This question adds <b>'+mine+'</b> to the '+hits.length+': one count per engine answer that brings up sleeping position.</p><p class="engine-line">'+engineLine+'</p>'
    + '<p><a href="#evidence" data-hotel>Open both answers in the evidence desk →</a></p>';
}

function renderFunnel(){
  const human = Object.keys(Q).filter(k => Q[k][1]);
  const firm = human.filter(k => Q[k][2].includes(ASK_THEME));
  const omit = firm.filter(k => !Q[k][2].includes(HERO_THEME));
  const records = D.answers.filter(r => omit.includes(r[0]) && r[1]);
  const withRecord = new Set(records.map(r => r[0]));
  const status = s => records.filter(r => r[2] === s).length;
  const kept = records.filter(r => r[2] === 'kept');
  const hits = kept.filter(r => r[3][HERO_THEME]).length;
  const row = (label, n, cls) => '<tr'+(cls ? ' class="'+cls+'"' : '')+'><td>'+label+'</td><td>'+n+'</td></tr>';
  el('funnel').innerHTML = '<caption class="eyebrow" style="text-align:left">Questions, then engine answers</caption>'
    + row('All questions in the capture', number(Object.keys(Q).length))
    + row('Asked by a real person', number(human.length))
    + row('Ask about firmness', number(firm.length))
    + row('…and never mention sleeping position', number(omit.length))
    + row('…with at least one engine record', number(withRecord.size))
    + row('Engine answer records (two per question)', number(records.length))
    + row('Answer unavailable', '−'+status('missing answer'), 'sub')
    + row('No mattress context in question or opening', '−'+status('no mattress context'), 'sub')
    + row('Eligible answers', number(kept.length), 'total')
    + row('Bring up sleeping position', number(hits)+' ('+pct(hits, kept.length)+')', 'total');
}

function renderNotes(){
  const missing = D.answers.filter(r => r[2] === 'missing answer').length;
  let html = '';
  if (D.analysis_run) {
    const when = new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(D.analysis_run.created_at));
    html += '<p><b>Latest full analysis.</b> '+esc(when)+' (São Paulo) · n8n run '+esc(D.analysis_run.run_id)+'.</p>';
  }
  html += '<p><b>Coverage.</b> '+number(Object.keys(Q).length)+' questions and '+number(D.answers.length)+' answer records. We kept '+number(A.length)+' after excluding '+missing+' unavailable answers and '+(D.answers.length-missing-A.length)+' without a mattress-context match in the question or opening answer text.</p>'
    + '<p><b>Counting.</b> Each engine answer counts once per theme. A theme’s base excludes questions that already name it, so every bar has its own denominator. One question can contribute one answer per engine.</p>'
    + '<p><b>What it cannot tell you.</b> Phrase rules measure observable mentions. They can miss paraphrases and count passing references. Sleeping position is a natural way to explain firmness, so “introduced” means the buyer did not raise it, not that it was off topic. Citations and brands belong to the whole answer. This is one US capture from 8–9 Nov 2026 and measures AI output, not buyer preference, ranking or sales.</p>';
  el('notes').innerHTML = html;
}

/* Candidate phrases: exact quotes the model copied out of the answers.
   They are counted once per engine answer (a phrase repeated across chunks of one answer counts once)
   and checked against the reviewed rules. They are not themes until someone groups and validates them. */
const normalise = s => s.toLowerCase().replace(/\\/g,'').replace(/[*_#`“”"’']/g,'').replace(/\s+/g,' ').replace(/^[\s\-–—:;,.!?()]+|[\s\-–—:;,.!?()]+$/g,'');
function ruleFor(text){ return Object.keys(patterns).find(name => matchesRule(text, name)); }
function renderCandidates(){
  const d = D.discovery || {};
  let html;
  if (d.mode === 'full-text' && Array.isArray(d.findings)) {
    const byPhrase = new Map(), answers = new Set();
    for (const f of d.findings) {
      const answer = String(f.row).split(' · chunk')[0];
      const key = normalise(f.quote || '');
      if (!key) continue;
      answers.add(answer);
      if (!byPhrase.has(key)) byPhrase.set(key, new Set());
      byPhrase.get(key).add(answer);
    }
    const list = [...byPhrase].map(([phrase, set]) => ({phrase, n: set.size, rule: ruleFor(phrase)})).sort((a,b) => b.n - a.n || a.phrase.localeCompare(b.phrase));
    const repeated = list.filter(x => x.n >= 2), uncovered = repeated.filter(x => !x.rule);
    html = '<h3>Candidate phrases from the full-text run</h3>'
      + '<p class="note">Qwen copied '+number(d.findings.length)+' verified phrases from '+number(d.chunks)+' chunks covering '+number(d.answers)+' answers. After lower-casing, they form '+number(list.length)+' distinct phrases; '+number(repeated.length)+' appear in two or more engine answers, and '+number(uncovered.length)+' of those match none of the '+Object.keys(D.rules).length+' reviewed rules. Counts below are distinct engine answers, not chunks. These are raw phrases, not themes: “break-in period” and “breaking in” are still separate until someone groups and validates them.</p>'
      + '<ul class="cand">'+uncovered.slice(0,24).map(x => '<li><span>'+esc(x.phrase)+'</span><span>'+x.n+' answers</span></li>').join('')+'</ul>';
  } else {
    const headings = (d.headings || []).slice(0, 24);
    html = '<h3>Discovery in this snapshot</h3>'
      + '<p class="note">This snapshot predates the full-text run. Qwen read '+esc(d.sample || 'a sample of')+' sampled answers, and the builder counted recurring answer headings. Those counts are heading occurrences, not answers. Headings already covered by a reviewed rule are dimmed.</p>'
      + '<ul class="cand">'+headings.map(([h, n]) => { const rule = ruleFor(h); return '<li'+(rule ? ' class="covered"' : '')+'><span>'+esc(h.replace(/\\/g,''))+'</span><span>'+n+(rule ? ' · '+esc(rule) : '')+'</span></li>'; }).join('')+'</ul>';
  }
  el('candidates').innerHTML = html;
}

function renderRules(){
  const d = D.discovery || {};
  let html;
  if (d.mode === 'full-text') {
    html = '<p>Qwen2.5 7B processed '+number(d.chunks)+' chunks covering '+number(d.answers)+' answers. '+number((d.findings||[]).length)+' chunk-level quotes passed the exact-text check. The chart uses the reviewed theme rules below.</p><h3>Examples from full-text discovery</h3>'
      + (d.findings||[]).slice(0,12).map(x => '<p>'+esc(x.quote)+'<br><code>'+esc(x.row)+'</code></p>').join('');
  } else {
    html = '<p>Qwen2.5 7B read '+esc(d.sample)+' sampled answer openings on the MacBook. '+(d.findings||[]).length+' findings passed exact quote verification. Recurrent headings and sampled passages informed the reviewed phrase rules. The rules run across the full capture and discard passages shorter than six words and question-ending passages.</p><h3>Local discovery examples</h3>'
      + (d.findings||[]).map(x => '<p><b>'+esc(x.theme || '')+'</b> · '+esc(x.quote)+'<br><code>'+esc(x.row)+'</code></p>').join('');
  }
  html += '<h3>Theme dictionary</h3>'+Object.entries(D.rules).map(([name,pattern]) => '<p><b>'+esc(name)+'</b><br><code>'+esc(pattern)+'</code></p>').join('');
  el('rules').innerHTML = html;
}

async function load(){
  const response = await fetch('capture.json', {cache:'no-cache'});
  if (!response.ok) throw Error(response.status);
  D = await response.json(); Q = D.questions; A = D.answers.filter(r => r[2] === 'kept');
  compileRules(D.rules);
  hero = A.filter(r => Q[r[0]][1] && Q[r[0]][2].includes(ASK_THEME));
  eligibleHero = hero.filter(r => !Q[r[0]][2].includes(HERO_THEME));
  renderHero(); renderTrace(); renderFunnel(); renderNotes(); renderCandidates(); renderRules();
  document.addEventListener('click', e => { if (e.target.closest('[data-hotel]')) openHotel(e); });
  el('allThemes').onclick = () => { expanded = true; chart(); };
  el('readQuotes').onclick = () => { chosen = HERO_THEME; story = true; focusId = null; reset(); };
  el('origin').onchange = el('engine').onchange = () => { story = false; focusId = null; reset(); };
  el('more').onclick = () => { expanded = !expanded; chart(); };
  el('next').onclick = () => { limit += 10; evidence(); };
  el('kind').onchange = () => { limit = 5; evidence(); };
  reset();
  const evalResp = await fetch('evaluation.json');
  if (evalResp.ok) {
    const audit = await evalResp.json();
    el('notes').insertAdjacentHTML('beforeend','<p><b>Spot check.</b> On '+audit.test.length+' investigator-labeled passages about sleep from firmness answers, agreement with the labels was '+Object.entries(audit.models).map(([k,v]) => esc(k)+' '+v.labels.filter((p,i) => p === audit.test[i].gold).length+'/'+audit.test.length).join(', ')+'. The published rules were corrected on this set after four missed plurals, so their score here is a regression check, not an accuracy estimate. <a href="evaluation.json">Inspect passages and labels</a>.</p>');
  }
}
load().catch(e => { if (!D) el('chart').textContent = 'The capture could not load. Refresh to retry.'; console.error(e); });

/* ---------- Hero dot grid that brightens near the pointer ---------- */
function attachPointerGrid(canvas){
  const area = canvas.parentElement, context = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let pointer, frame;
  function paint(){
    frame = 0;
    const {width, height} = area.getBoundingClientRect(), scale = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width*scale) || canvas.height !== Math.round(height*scale)) { canvas.width = Math.round(width*scale); canvas.height = Math.round(height*scale); }
    context.setTransform(scale,0,0,scale,0,0); context.clearRect(0,0,width,height);
    const pitch = 28, first = extent => (extent-(Math.ceil(extent/pitch)-1)*pitch)/2;
    for (let x = first(width); x < width; x += pitch) for (let y = first(height); y < height; y += pitch) {
      const amount = pointer && !motion.matches ? Math.max(0, 1-Math.hypot(x-pointer.x, y-pointer.y)/130) : 0;
      context.fillStyle = 'rgba('+Math.round(244-12*amount)+','+Math.round(239+16*amount)+','+Math.round(232-143*amount)+','+(.09+.91*amount)+')';
      context.beginPath(); context.arc(x,y,1.6+amount,0,2*Math.PI); context.fill();
    }
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
  area.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || motion.matches) return;
    const box = area.getBoundingClientRect(); pointer = {x: event.clientX-box.left, y: event.clientY-box.top}; schedule();
  });
  area.addEventListener('pointerleave', () => { pointer = null; schedule(); });
  motion.addEventListener('change', schedule);
  new ResizeObserver(schedule).observe(area);
  schedule();
}
document.querySelectorAll('.pointer-grid').forEach(attachPointerGrid);

/* ---------- Accessible in-page menus for the selects ---------- */
const menuViews = [];
function syncMenus(){ for (const update of menuViews) update(); }
function installMenu(select){
  const oldLabel = select.parentElement, field = document.createElement('div');
  field.className = 'menu-field';
  const label = document.createElement('span'); label.textContent = oldLabel.firstChild.textContent.trim(); label.id = select.id+'-label';
  const trigger = document.createElement('button'); trigger.className = 'menu-trigger'; trigger.type = 'button';
  const value = document.createElement('span'); value.id = select.id+'-value';
  const icon = document.createElement('span'); icon.className = 'chevron'; icon.setAttribute('aria-hidden','true');
  trigger.append(value, icon);
  trigger.setAttribute('aria-haspopup','listbox'); trigger.setAttribute('aria-labelledby', label.id+' '+value.id);
  const menu = document.createElement('div'); menu.className = 'menu-options'; menu.id = select.id+'-options';
  menu.setAttribute('role','listbox'); menu.setAttribute('aria-labelledby', label.id); trigger.setAttribute('aria-controls', menu.id);
  const close = () => { menu.hidden = true; trigger.setAttribute('aria-expanded','false'); };
  const open = () => { menu.hidden = false; trigger.setAttribute('aria-expanded','true'); menu.children[select.selectedIndex].focus({preventScroll:true}); };
  for (const option of select.options) {
    const item = document.createElement('button'); item.type = 'button'; item.tabIndex = -1; item.setAttribute('role','option'); item.textContent = option.text;
    item.onclick = () => { select.value = option.value; close(); select.dispatchEvent(new Event('change',{bubbles:true})); syncMenus(); trigger.focus({preventScroll:true}); };
    menu.append(item);
  }
  trigger.onclick = () => menu.hidden ? open() : close();
  trigger.onkeydown = event => { if (['ArrowDown','ArrowUp'].includes(event.key)) { event.preventDefault(); open(); } };
  menu.onkeydown = event => {
    const options = Array.from(menu.children), index = options.indexOf(document.activeElement);
    const target = {ArrowDown:(index+1)%options.length, ArrowUp:(index+options.length-1)%options.length, Home:0, End:options.length-1}[event.key];
    if (target !== undefined) { event.preventDefault(); options[target].focus(); }
    if (event.key === 'Escape') { event.preventDefault(); close(); trigger.focus(); }
  };
  field.onfocusout = event => { if (!field.contains(event.relatedTarget)) close(); };
  document.addEventListener('pointerdown', event => { if (!field.contains(event.target)) close(); });
  close(); oldLabel.replaceWith(field); select.hidden = true; field.append(label, select, trigger, menu);
  menuViews.push(() => {
    value.textContent = select.selectedOptions[0].text;
    Array.from(menu.children).forEach((item,i) => item.setAttribute('aria-selected', String(i === select.selectedIndex)));
  });
}
document.querySelectorAll('label > select').forEach(installMenu);
syncMenus();

/* ---------- Slow upward entrances (skipped entirely under reduced motion) ---------- */
(function rise(){
  if (!document.documentElement.classList.contains('js-rise')) return;
  window.atlasRise = true;
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('in'); io.unobserve(entry.target); }
  }, {rootMargin:'0px 0px -8% 0px', threshold:0.01});
  document.querySelectorAll('[data-rise]').forEach(node => io.observe(node));
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', e => {
    if (e.matches) { document.documentElement.classList.remove('js-rise'); io.disconnect(); }
  });
})();

/* ---------- Mark the section in view in the header ---------- */
(function currentSection(){
  const links = [...document.querySelectorAll('header nav a[href^="#"]')];
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) links.forEach(a => a.setAttribute('aria-current', String(a.hash === '#'+entry.target.id)));
  }, {rootMargin:'-40% 0px -55% 0px'});
  links.forEach(a => { const s = document.querySelector(a.hash); if (s) io.observe(s); });
})();
