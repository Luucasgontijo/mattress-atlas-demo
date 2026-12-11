'use strict';
const el = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const pct = (n,d) => d ? Math.round(100*n/d)+'%' : '—';
const number = n => n.toLocaleString('en-US');
let D,Q,A,hero,chosen='Sleeping position',story=true,expanded=true,limit=5;
const engineName='Google AI Overview';
function inOrigin(q){
  const v=el('origin').value;
  return v==='all'||(v==='human')===q[1];
}
function scoped(){
  if(story)return hero;
  return A.filter(r=>inOrigin(Q[r[0]])&&(el('engine').value==='Both engines'||el('engine').value===r[1]));
}
function chart(){
  const a=A.filter(r=>inOrigin(Q[r[0]])&&(el('engine').value==='Both engines'||el('engine').value===r[1]));
  const ranked=Object.keys(D.rules).map(name=>{
    const base=a.filter(r=>!Q[r[0]][2].includes(name));
    return {name,n:base.filter(r=>r[3][name]).length,d:base.length};
  }).sort((x,y)=>y.n/y.d-x.n/x.d);
  el('chart').replaceChildren();
  ranked.slice(0,expanded?ranked.length:6).forEach(({name,n,d})=>{
    const b=document.createElement('button'); b.className='bar'; b.setAttribute('aria-pressed',String(!story&&name===chosen));
    b.innerHTML='<span>'+esc(name)+'</span><span class="track"><i style="width:'+100*n/(d||1)+'%"></i></span><small>'+pct(n,d)+'</small>';
    b.title=n+' of '+d+' eligible answers';
    b.onclick=()=>{chosen=name;story=false;reset();el('evidence').scrollIntoView();};el('chart').append(b);
  });
  const toggle=el('more');
  toggle.title=expanded?'Show fewer themes':'Show all '+ranked.length+' themes';
  toggle.setAttribute('aria-label',toggle.title);
  toggle.setAttribute('aria-expanded',String(expanded));
}
function topValues(rows,index){
  const map=new Map();
  for(const r of rows)for(const value of new Set(r[index]))map.set(value,(map.get(value)||0)+1);
  return [...map].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([v,n])=>esc(v)+' ('+n+')').join(', ')||'None captured';
}
function evidence(){
  const cohort=scoped(), base=cohort.filter(r=>!Q[r[0]][2].includes(chosen)),hit=base.filter(r=>r[3][chosen]);
  const asked=[...new Set(cohort.map(r=>r[0]))].filter(k=>Q[k][2].includes(chosen));
  const casper=hit.filter(r=>r[6].includes('casper'));
  el('detail').textContent=chosen;
  el('scope').textContent=story?'Opening story · Human-sourced firmness questions · Both engines.':'Explorer · '+el('origin').selectedOptions[0].text+' · '+el('engine').value+'.';
  const metric=(v,l)=>'<div><b>'+v+'</b>'+l+'</div>';
  el('metrics').innerHTML=metric(asked.length,'questions ask about it')+metric(hit.length+' / '+base.length,'answers introduce it')+metric(casper.length,'of these name Casper');
  const pairedIds=new Map();
  for(const r of base){if(!pairedIds.has(r[0]))pairedIds.set(r[0],new Set());pairedIds.get(r[0]).add(r[1]);}
  const paired=base.filter(r=>pairedIds.get(r[0]).size===2);
  const rates=['ChatGPT',engineName].map(e=>{const rows=paired.filter(r=>r[1]===e);return e+' '+rows.filter(r=>r[3][chosen]).length+'/'+rows.length;});
  el('sources').innerHTML='<b>Domains linked by these '+hit.length+' answers</b> &nbsp;'+topValues(hit,4)+'<br><b>Tracked brands named in them</b> &nbsp;'+topValues(hit,6)+(paired.length?'<br><b>Same questions, both engines</b> &nbsp;'+rates.join(' · '):'');
  const kind=el('kind').value, rows=kind==='asked'?asked:kind==='base'?base:kind==='casper'?casper:hit;
  el('rows').innerHTML=rows.slice(0,limit).map(r=>{
    const k=kind==='asked'?r:r[0], q=Q[k];
    let html='<article><code>'+esc(k)+' · '+esc(kind==='asked'?q[3]:r[1])+'</code><h3>'+esc(q[0])+'</h3>';
    if(kind!=='asked'){
      html+=r[3][chosen]?'<blockquote>'+esc(r[3][chosen])+'</blockquote>':'<p>No matching passage for this theme.</p>';
      html+='<details><summary>Answer sources and brand mentions</summary><p>Cited domains: '+esc(r[4].join(', ')||'None resolved')+'<br>Tracked brands: '+esc(r[6].join(', ')||'None matched')+'</p>';
      for(const [,title,url] of r[5])if(/^https?:\/\//i.test(url))html+='<p>Cited Reddit thread · <a href="'+esc(url)+'">'+esc(title)+'</a></p>';
      html+='</details>';
    }
    if(/^https?:\/\//i.test(q[4]))html+='<p>Question originated on <a href="'+esc(q[4])+'">Reddit</a>.</p>';
    return html+'</article>';
  }).join('')||'<p>No rows in this selection.</p>';
  el('next').hidden=rows.length<=limit;
}
function reset(){limit=5;el('kind').value='introduced';syncMenus();chart();evidence();}
async function load(){
  const response=await fetch('capture.json',{cache:'no-cache'});if(!response.ok)throw Error(response.status);
  D=await response.json();Q=D.questions;A=D.answers.filter(r=>r[2]==='kept');
  hero=A.filter(r=>Q[r[0]][1]&&Q[r[0]][2].includes('Firmness'));
  const eligible=hero.filter(r=>!Q[r[0]][2].includes('Sleeping position'));
  const n=eligible.filter(r=>r[3]['Sleeping position']).length;
  el('heroCount').textContent=n+' of '+eligible.length;
  el('allThemes').onclick=()=>{expanded=true;chart();};
  el('origin').onchange=el('engine').onchange=()=>{story=false;reset();};
  el('trace').onclick=()=>{chosen='Sleeping position';story=true;reset();};
  el('more').onclick=()=>{expanded=!expanded;chart();};
  el('next').onclick=()=>{limit+=10;evidence();};
  el('kind').onchange=()=>{limit=5;evidence();};
  const missing=D.answers.filter(r=>r[2]==='missing answer').length;
  el('notes').innerHTML='<p><b>Coverage.</b> '+number(Object.keys(Q).length)+' questions and '+number(D.answers.length)+' answer records. We kept '+number(A.length)+' after excluding '+missing+' unavailable answers and '+(D.answers.length-missing-A.length)+' without a mattress-context match in the question or opening answer text.</p><p><b>Counting.</b> Each engine answer counts once per theme. The base excludes questions that explicitly name that theme. Asked counts use distinct questions with a kept answer in the selected group. Human-sourced and model-written questions can be explored separately.</p><p><b>Interpretation.</b> Phrase rules measure observable mentions in substantive lines. They can miss paraphrases and count passing references. Citations and brands belong to the whole answer. A mention alone cannot establish endorsement, source influence or sales impact. This US snapshot covers November 8–9, 2026.</p>';
  if(D.analysis_run){
    const completed=new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(D.analysis_run.created_at));
    el('notes').insertAdjacentHTML('afterbegin','<p><b>Latest full analysis.</b> '+esc(completed)+' (São Paulo) · n8n run '+esc(D.analysis_run.run_id)+'.</p>');
    const discovery=D.discovery;
    el('rules').innerHTML='<p>Qwen2.5 7B processed '+number(discovery.chunks)+' chunks covering '+number(discovery.answers)+' answers. '+number(discovery.findings.length)+' chunk-level quotes passed the exact-text check. The chart uses the reviewed theme rules below.</p><h3>Examples from full-text discovery</h3>'+discovery.findings.slice(0,12).map(x=>'<p>'+esc(x.quote)+'<br><code>'+esc(x.row)+'</code></p>').join('')+'<p><a href="capture.json" download>Download all verified quotes with the indexed capture</a>.</p>';
  }else{
    el('rules').innerHTML='<p>Qwen2.5 7B read '+D.discovery.sample+' sampled answer openings on the MacBook. '+D.discovery.findings.length+' findings passed exact quote verification. Recurrent headings and sampled passages informed the reviewed phrase rules. The rules run across the full capture and discard headings shorter than six words and question-ending passages.</p><h3>Local discovery examples</h3>'+D.discovery.findings.map(x=>'<p><b>'+esc(x.theme)+'</b> · '+esc(x.quote)+'<br><code>'+esc(x.row)+'</code></p>').join('');
  }
  el('rules').insertAdjacentHTML('beforeend','<h3>Theme dictionary</h3>'+Object.entries(D.rules).map(([name,pattern])=>'<p><b>'+esc(name)+'</b><br><code>'+esc(pattern)+'</code></p>').join(''));
  reset();
  const evalResp=await fetch('evaluation.json');if(evalResp.ok){
    const audit=await evalResp.json();
    el('notes').insertAdjacentHTML('beforeend','<p><b>Spot check.</b> On '+audit.test.length+' investigator-labeled passages about sleep from firmness answers, agreement with the labels was '+Object.entries(audit.models).map(([k,v])=>esc(k)+' '+v.labels.filter((p,i)=>p===audit.test[i].gold).length+'/'+audit.test.length).join(', ')+'. The published rules were corrected on this set after four missed plurals. Their updated score is a regression check. This small single-theme check does not estimate corpus-wide accuracy. <a href="evaluation.json">Inspect passages and labels</a>.</p>');
  }
}
load().catch(e=>{if(!D)el('chart').textContent='The capture could not load. Refresh to retry.';console.error(e);});

function attachPointerGrid(canvas) {
  const area = canvas.parentElement;
  const context = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let pointer, frame;
  function paint() {
    frame = 0;
    const {width, height} = area.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width*scale) || canvas.height !== Math.round(height*scale)) {
      canvas.width = Math.round(width*scale);
      canvas.height = Math.round(height*scale);
    }
    context.setTransform(scale,0,0,scale,0,0);
    context.clearRect(0,0,width,height);
    const pitch = 28;
    const first = extent => (extent-(Math.ceil(extent/pitch)-1)*pitch)/2;
    for (let x=first(width); x<width; x+=pitch) {
      for (let y=first(height); y<height; y+=pitch) {
        const amount = pointer && !motion.matches ? Math.max(0,1-Math.hypot(x-pointer.x,y-pointer.y)/130) : 0;
        context.fillStyle = 'rgba('+Math.round(244-12*amount)+','+Math.round(239+16*amount)+','+Math.round(232-143*amount)+','+(.07+.93*amount)+')';
        context.beginPath();context.arc(x,y,2.5,0,2*Math.PI);context.fill();
      }
    }
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(paint);}
  area.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||motion.matches)return;
    const box=area.getBoundingClientRect();
    pointer={x:event.clientX-box.left,y:event.clientY-box.top};schedule();
  });
  area.addEventListener('pointerleave',()=>{pointer=null;schedule();});
  motion.addEventListener('change',schedule);
  new ResizeObserver(schedule).observe(area);
  schedule();
}
document.querySelectorAll('.pointer-grid').forEach(attachPointerGrid);

const menuViews = [];
function syncMenus() {
  for (const update of menuViews) update();
}
function installMenu(select) {
  const oldLabel = select.parentElement;
  const field = document.createElement('div');
  field.className = 'menu-field';
  const label = document.createElement('span');
  label.textContent = oldLabel.firstChild.textContent.trim();
  label.id = select.id + '-label';
  const trigger = document.createElement('button');
  trigger.className = 'menu-trigger';
  trigger.type = 'button';
  const value = document.createElement('span');
  value.id = select.id + '-value';
  const icon = document.createElement('span');
  icon.className = 'chevron';
  icon.setAttribute('aria-hidden','true');
  trigger.append(value,icon);
  trigger.setAttribute('aria-haspopup','listbox');
  trigger.setAttribute('aria-labelledby',label.id+' '+value.id);
  const menu = document.createElement('div');
  menu.className = 'menu-options';
  menu.id = select.id + '-options';
  menu.setAttribute('role','listbox');
  menu.setAttribute('aria-labelledby',label.id);
  trigger.setAttribute('aria-controls',menu.id);
  function close() {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded','false');
  }
  function open() {
    menu.hidden = false;
    trigger.setAttribute('aria-expanded','true');
    menu.children[select.selectedIndex].focus({preventScroll:true});
  }
  for (const option of select.options) {
    const item = document.createElement('button');
    item.type = 'button';
    item.tabIndex = -1;
    item.setAttribute('role','option');
    item.textContent = option.text;
    item.onclick = () => {
      select.value = option.value;
      close();
      select.dispatchEvent(new Event('change',{bubbles:true}));
      syncMenus();
      trigger.focus({preventScroll:true});
    };
    menu.append(item);
  }
  trigger.onclick = () => menu.hidden ? open() : close();
  trigger.onkeydown = event => {
    if (['ArrowDown','ArrowUp'].includes(event.key)) {event.preventDefault();open();}
  };
  menu.onkeydown = event => {
    const options = Array.from(menu.children);
    const index = options.indexOf(document.activeElement);
    const target = {ArrowDown:(index+1)%options.length,ArrowUp:(index+options.length-1)%options.length,Home:0,End:options.length-1}[event.key];
    if (target !== undefined) {event.preventDefault();options[target].focus();}
    if (event.key==='Escape') {event.preventDefault();close();trigger.focus();}
  };
  field.onfocusout = event => {if(!field.contains(event.relatedTarget))close();};
  document.addEventListener('pointerdown', event=>{if(!field.contains(event.target))close();});
  close();
  oldLabel.replaceWith(field);
  select.hidden = true;
  field.append(label,select,trigger,menu);
  menuViews.push(()=>{
    value.textContent=select.selectedOptions[0].text;
    Array.from(menu.children).forEach((item,i)=>item.setAttribute('aria-selected',String(i===select.selectedIndex)));
  });
}
document.querySelectorAll('label > select').forEach(installMenu);
syncMenus();

function revealSectionText(){
  if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const headings=document.querySelectorAll(
    '.hero h1,.hero .dek,.hotel h2,.hotel blockquote,'+
    '#explore h2,#explore > p,#evidence h2,#method h2'
  );
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      entry.target.classList.add('section-rise');
      observer.unobserve(entry.target);
    }
  },{threshold:.15});
  headings.forEach(heading=>observer.observe(heading));
}
revealSectionText();
