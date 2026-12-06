'use strict';

const $ = (id) => document.getElementById(id);
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const el = (tag, label, cls) => { const result = document.createElement(tag); if (label) result.textContent = label; if (cls) result.className = cls; return result; };
const action = (label, fn) => { const button = el('button', label); button.type = 'button'; button.addEventListener('click', fn); return button; };
const ideaMap = new Map([...Object.entries(plans), ...catalog.map((idea) => ['studio:' + idea.id, idea])]);
const catalogById = new Map(catalog.map((idea) => [idea.id, idea]));
const planLink = (id) => 'plan.html?idea=' + encodeURIComponent(id);
const keys = { plan: 'date-planner-demo:plan:v1', shortlist: 'date-planner-demo:shortlist:v1', letter: 'date-planner-demo:letter:v1' };
const amount = new Intl.NumberFormat('en-IN');
const cost = (idea) => idea.budget ? 'Up to ₹' + amount.format(idea.budget) + ' for two' : 'No spend needed';
const places = { home:'At home', indoors:'Indoor outing', outdoors:'Outdoors' };
const listSteps = (target, idea) => target.replaceChildren(...idea.steps.map((step) => el('li', step)));

async function copy(text, status, fallback, success) {
  fallback.hidden = true;
  try {
    if (!navigator.clipboard) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
    status.textContent = success;
  } catch {
    fallback.value = text;
    fallback.hidden = false;
    fallback.focus();
    fallback.select();
    status.textContent = 'Select and copy the text below.';
  }
}

function letterPage() {
  const sample = [
    ['A small invitation','Would you like to set aside an evening to do something fun together? No big occasion needed.'],
    ['Something easy','We could make a snack, find a quiet café, or go for a walk somewhere new.'],
    ['You choose','Pick whatever sounds best. We can find a time and make a simple plan.']
  ];
  const stored = read(keys.letter, null);
  let pages = Array.isArray(stored) && stored.length === sample.length && stored.every((entry) => Array.isArray(entry) && entry.length === 2 && entry.every((line) => typeof line === 'string')) ? stored : sample;
  let current = 0;
  const panel = $('letter-pages');
  const fields = $('letter-fields');
  function drawFields() {
    fields.replaceChildren(...pages.map((entry, i) => {
      const title = el('label', 'Page ' + (i + 1) + ' title');
      const titleInput = el('input', '', 'idea-select');
      titleInput.maxLength = 55; titleInput.required = true; titleInput.name = 'title-' + i; titleInput.value = entry[0]; title.append(titleInput);
      const body = el('label', 'Page ' + (i + 1) + ' message');
      const bodyInput = el('textarea');
      bodyInput.maxLength = 500; bodyInput.required = true; bodyInput.rows = 2; bodyInput.name = 'page-' + i; bodyInput.value = entry[1]; body.append(bodyInput);
      const wrap = el('div'); wrap.append(title, body); return wrap;
    }));
  }
  function showPage(focus = true) {
    $('letter-counter').textContent = 'Page ' + (current + 1) + ' of ' + pages.length;
    $('letter-page-title').textContent = pages[current][0];
    $('letter-line').textContent = pages[current][1];
    $('letter-prev').disabled = current === 0;
    const last = current === pages.length - 1;
    $('letter-next').textContent = last ? 'Read again' : 'Next page';
    $('letter-date').hidden = !last;
    if (focus) $('letter-page').focus();
  }
  drawFields();
  $('letter-open').addEventListener('click', () => { $('letter-open').hidden = true; panel.hidden = false; current = 0; showPage(); });
  $('letter-prev').addEventListener('click', () => { if (current > 0) current--; showPage(); });
  $('letter-next').addEventListener('click', () => { current = (current + 1) % pages.length; showPage(); });
  $('letter-edit').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const draft = sample.map((_, i) => [data.get('title-' + i).trim(), data.get('page-' + i).trim()]);
    if (draft.some((entry) => entry.some((part) => !part))) { $('letter-status').textContent = 'Enter a title and message on each page.'; return; }
    pages = draft; showPage(false);
    $('letter-status').textContent = write(keys.letter, pages) ? 'Saved in this browser.' : 'Updated for this visit. Your browser didn’t save the changes.';
  });
  $('letter-reset').addEventListener('click', () => {
    pages = sample;
    try { localStorage.removeItem(keys.letter); } catch {}
    drawFields(); showPage(false);
    $('letter-status').textContent = 'Example text restored.';
  });
}

function moodsPage() {
  const choices = [...document.querySelectorAll('[data-mood]')];
  const result = $('date');
  let last;
  for (const button of choices) button.addEventListener('click', () => {
    const id = button.dataset.mood;
    const idea = ideaMap.get(id);
    last = button;
    for (const other of choices) other.setAttribute('aria-pressed', String(button === other));
    $('date-title').textContent = idea.title;
    $('date-note').textContent = idea.note;
    listSteps($('date-plan'), idea);
    $('pick-plan').href = planLink(id);
    $('browse-mood').href = 'studio.html?mood=' + encodeURIComponent(id);
    result.hidden = false;
    $('date-title').focus();
  });
  $('reset').addEventListener('click', () => {
    result.hidden = true;
    for (const button of choices) button.setAttribute('aria-pressed', 'false');
    last?.focus();
  });
}

function studioPage() {
  const controls = ['lab-mood','lab-budget','lab-time','lab-where'].map($);
  const results = $('lab-list'), progress = $('lab-count'), more = $('lab-more'), shortItems = $('short-items'), shortCopy = $('short-copy'), status = $('short-status'), fallback = $('short-fallback');
  let max = 4;
  const saved = read(keys.shortlist, []);
  let shortlist = Array.isArray(saved) ? [...new Set(saved.filter((id) => catalogById.has(id)))].slice(0,2) : [];
  function updateShortlist() {
    shortItems.replaceChildren(...shortlist.map((id, i) => {
      const idea = catalogById.get(id);
      const row = el('div', '', 'short-row');
      const button = action('Remove', () => { toggle(id); (shortItems.querySelector('button') || $('lab-reset')).focus(); });
      button.setAttribute('aria-label','Remove ' + idea.title);
      row.append(el('b', (i ? 'B' : 'A') + '. ' + idea.title), button);
      return row;
    }));
    shortCopy.disabled = shortlist.length !== 2;
  }
  function toggle(id) {
    const index = shortlist.indexOf(id);
    if (index === -1 && shortlist.length === 2) { status.textContent = 'Your shortlist is full. Remove one idea first.'; return; }
    const idea = catalogById.get(id);
    if (index >= 0) shortlist.splice(index,1); else shortlist.push(id);
    const saved = write(keys.shortlist,shortlist);
    for (const btn of results.querySelectorAll('[data-short-id]')) if (btn.dataset.shortId === id) {
      btn.textContent = index >= 0 ? 'Shortlist' : 'Shortlisted';
      btn.setAttribute('aria-pressed', String(index < 0));
    }
    fallback.hidden = true;
    status.textContent = (index >= 0 ? 'Removed ' : 'Shortlisted ') + idea.title + '.' + (saved ? '' : ' Not saved beyond this visit.');
    updateShortlist();
  }
  function show() {
    const [mood, budget, time, where] = controls.map((control) => control.value);
    const fitting = catalog.filter((idea) => (!mood || mood === idea.mood) && Number(budget) >= idea.budget && Number(time) >= idea.minutes && (!where || where === idea.where));
    progress.textContent = fitting.length ? 'Showing ' + Math.min(max,fitting.length) + ' of ' + fitting.length + ' ideas' : 'No ideas match. Try changing a filter.';
    results.replaceChildren(...fitting.slice(0,max).map((idea) => {
      const card = el('article','','lab-card'), details = el('details'), steps = el('ol'), actions = el('div','','lab-actions');
      listSteps(steps,idea);
      details.append(el('summary','See the plan and backup'),steps,el('p','Plan B: ' + idea.backup));
      const shortcut = el('a','Pick this idea →'); shortcut.href = planLink('studio:' + idea.id);
      const button = action(shortlist.includes(idea.id) ? 'Shortlisted' : 'Shortlist',() => toggle(idea.id));
      button.dataset.shortId = idea.id;
      button.setAttribute('aria-pressed',String(shortlist.includes(idea.id)));
      button.setAttribute('aria-label','Shortlist ' + idea.title);
      actions.append(shortcut,button);
      card.append(el('h3',idea.title),el('p',places[idea.where] + ' · ' + idea.minutes + ' min · ' + cost(idea),'facts'),el('p',idea.note),details,actions);
      return card;
    }));
    more.hidden = fitting.length <= max;
  }
  const officialMood = new URLSearchParams(location.search).get('mood');
  if (['tired','hungry','out'].includes(officialMood)) controls[0].value=officialMood;
  for (const control of controls) control.addEventListener('change', () => { max = 4; show(); });
  $('lab-reset').addEventListener('click', () => { controls.forEach((control) => control.selectedIndex = 0); max = 4; show(); });
  more.addEventListener('click', () => { const index = max; max += 4; show(); results.children[index]?.querySelector('a')?.focus(); });
  shortCopy.addEventListener('click', () => {
    if (shortlist.length !== 2) return;
    const options = shortlist.map((id,i) => { const idea = catalogById.get(id); return (i ? 'B' : 'A') + '. ' + idea.title + ' (' + idea.minutes + ' min)\n' + idea.note; });
    copy(['Pick a date idea?', ...options, 'Reply A or B and tell me what time works.'].join('\n\n'),status,fallback,'Both options copied.');
  });
  show(); updateShortlist();
}

function planPage() {
  const form = $('plan-form'), select = $('plan-idea'), status=$('plan-status'), fallback=$('copy-fallback');
  const duration=form.elements.namedItem('duration'), day=form.elements.namedItem('day');
  const ids=['day','clock','duration','place','note'];
  const dataKey = (id) => form.elements.namedItem(id);
  for (const [key, idea] of ideaMap) { const option = el('option',idea.title); option.value=key; select.append(option); }
  const date = new Date();
  day.min=[date.getFullYear(),date.getMonth()+1,date.getDate()].map((number,index)=>String(number).padStart(index===0?4:2,'0')).join('-');
  const query = new URLSearchParams(location.search).get('idea'), draft = read(keys.plan,null);
  select.value=ideaMap.has(query) ? query : ideaMap.has(draft?.mood) ? draft.mood : 'tired';
  function setDuration(min) {
    const value=String(min);
    if (!Array.from(duration.options).some((item)=>item.value===value)) { const option=el('option',value+' minutes'); option.value=value; duration.append(option); }
    duration.value=value;
  }
  function show() {
    const idea=ideaMap.get(select.value);
    setDuration(idea.minutes || 60);
    $('selection-title').textContent=idea.title;
    $('selection-note').textContent=idea.note;
    listSteps($('selection-steps'),idea);
    $('selection-backup').textContent=idea.backup ? 'Plan B: ' + idea.backup : '';
    $('selection-backup').hidden=!idea.backup;
  }
  show();
  if (draft?.mood===select.value) {
    ids.forEach((key)=>{if(typeof draft[key]==='string') { if(key==='duration'&&/^\d{1,3}$/.test(draft[key])) setDuration(draft[key]); else dataKey(key).value=draft[key]; }});
    status.textContent='Saved plan restored from this browser.';
  }
  select.addEventListener('change',()=>{ show(); status.textContent=''; fallback.hidden=true; });
  function currentPlan(){
    if (!form.reportValidity()) return null;
    const data=Object.fromEntries(new FormData(form)), idea=ideaMap.get(select.value);
    const [y,m,d]=data.day.split('-').map(Number), [h,min]=data.clock.split(':').map(Number);
    const start=new Date(y,m-1,d,h,min), end=new Date(start.getTime()+Number(data.duration)*60000);
    if (!Number.isFinite(end.valueOf()) || start.getFullYear()!==y || start.getMonth()!==m-1 || start.getDate()!==d || start.getHours()!==h || start.getMinutes()!==min) { status.textContent='That time isn’t available in this time zone. Pick another time.'; return null; }
    if(start.getTime()<Date.now()){status.textContent='Pick a future time for this plan.';dataKey('clock').focus();return null;}
    data.place=data.place.trim(); data.note=data.note.trim();
    return {idea,data,start,end};
  }
  const display=(d)=>d.toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  const invite=(p)=>['Date idea: ' + p.idea.title,display(p.start) + ' (' + p.data.duration + ' min)',p.data.place ? 'Meet at: ' + p.data.place : '',p.data.note,'Does that time work for you?'].filter(Boolean).join('\n');
  form.addEventListener('submit',(event)=>{event.preventDefault();const p=currentPlan();if(p)status.textContent=write(keys.plan,{...p.data,mood:select.value})?'Saved in this browser. Nothing was sent.':'The browser didn’t save your draft. You can still copy or download it.';});
  $('open-night').addEventListener('click',()=>{
    const p=currentPlan();if(!p)return;
    if(write(keys.plan,{...p.data,mood:select.value})) location.assign('night.html');
    else status.textContent='This browser blocked saving the plan. You can still try the sample evening.';
  });
  $('copy-plan').addEventListener('click',()=>{const p=currentPlan();if(p)copy(invite(p),status,fallback,'Invite copied. Nothing was sent.');});
  const share=$('share-plan');
  if(typeof navigator.share==='function'){
    share.hidden=false;
    share.addEventListener('click',async()=>{const p=currentPlan();if(!p)return;try{await navigator.share({text:invite(p)});}catch(error){if(error.name!=='AbortError')await copy(invite(p),status,fallback,'Invite copied. Nothing was sent.');}});
  }
  $('export-plan').addEventListener('click',()=> {
    const p=currentPlan();if(!p)return;
    const url=URL.createObjectURL(new Blob([calendar(p)],{type:'text/calendar;charset=utf-8'}));
    const download=el('a');download.href=url;download.download='date-plan.ics';document.body.append(download);download.click();download.remove();
    setTimeout(()=>URL.revokeObjectURL(url),10000);
    status.textContent='Calendar file downloaded. Open it in your calendar app to add the event.';
  });
}

function calendar(p) {
  const esc=(s)=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  const utc=(d)=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
  const utf8=new TextEncoder();
  function fold(line) {
    let length=0, text='';
    for(const char of line){const size=utf8.encode(char).length;if(length+size>75){text+='\r\n ';length=1;}text+=char;length+=size;}
    return text;
  }
  const uid=globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Date Planner Demo//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+uid+'@date-planner-demo','DTSTAMP:'+utc(new Date()),'DTSTART:'+utc(p.start),'DTEND:'+utc(p.end),'SUMMARY:'+esc(p.idea.title),...(p.data.place?['LOCATION:'+esc(p.data.place)]:[]),'DESCRIPTION:'+esc([p.idea.note,...p.idea.steps,p.idea.backup?'Plan B: '+p.idea.backup:'',p.data.note].filter(Boolean).join('\n')),'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}

const handlers = { letter:letterPage, moods:moodsPage, studio:studioPage, plan:planPage };
if (typeof document !== 'undefined') handlers[document.body.dataset.page]?.();
