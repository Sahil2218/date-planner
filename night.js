'use strict';

function dateNight() {
  const demo = new URLSearchParams(location.search).get('demo') === '1';
  const draft = demo ? { mood:'studio:slow-walk', duration:'45', place:'Cubbon Park, Bengaluru', note:'Sample only. Nothing is booked or shared.' } : read(keys.plan, null);
  const idea = ideaMap.get(draft?.mood);
  const start = demo ? new Date(2026, 0, 1, 17, 30) : new Date((draft?.day || '') + 'T' + (draft?.clock || ''));
  const length = Number(draft?.duration);
  if (!idea || !Number.isFinite(+start) || !Number.isInteger(length) || length < 1 || length > 999) {
    $('night-empty').hidden = false;
    return;
  }

  const storeKey = 'date-planner-demo:night:v1';
  const identity = JSON.stringify([draft.mood, draft.day, draft.clock, length, draft.place, draft.note]);
  const saved = demo ? null : read(storeKey, null);
  const state = saved?.identity === identity ? {
    delay: Number.isInteger(saved.delay) && saved.delay >= 0 && saved.delay <= 180 ? saved.delay : 0,
    backup: saved.backup === true,
    checks: saved.checks && typeof saved.checks === 'object' ? saved.checks : {}
  } : { delay:0, backup:false, checks:{} };
  const status = $('night-status');
  const time = (d) => d.toLocaleTimeString(undefined, {hour:'numeric', minute:'2-digit'});
  const dateLabel = (d) => d.toLocaleDateString(undefined, {weekday:'short', month:'short', day:'numeric'});
  const dayKey = (d) => [d.getFullYear(), d.getMonth(), d.getDate()].join('-');
  const minute = (n) => new Date(+start + (state.delay + n) * 60000);
  const backup = idea.backup || ({
    tired:'Skip the outing and make chai, tea, or a cold drink at home.',
    hungry:'Order a familiar favorite and make the dessert the surprise.',
    out:'Trade the outing for chai and a short indoor activity.'
  }[draft.mood]) || 'Pick a quiet indoor spot and keep the evening simple.';
  const backupStops = [backup, 'Take a few minutes to talk with phones away.', 'Call it a night whenever you’re both ready.'];
  const list = ['Confirm the meeting spot and time','Check travel time or get the space ready','Bring what the plan needs'];
  const backupList = ['Agree on where to do Plan B','Let the other person know if the meeting spot changed','Bring only what the backup needs'];
  const mode = () => state.backup ? 'backup' : 'main';
  function save(message) {
    const ok = demo || write(storeKey, {identity, ...state});
    if (message || !ok) status.textContent = [message, ok ? '' : 'Changes won’t survive a reload in this browser.'].filter(Boolean).join(' ');
  }
  function setNext() {
    const stops = state.backup ? backupStops : idea.steps;
    const first = stops.findIndex((_, i) => !state.checks[mode() + ':stop:' + i]);
    const count = stops.reduce((n, _, i) => n + Number(!!state.checks[mode() + ':stop:' + i]), 0);
    const progress = $('night-progress');
    progress.max = stops.length;
    progress.value = count;
    $('night-next').textContent = first < 0 ? 'All done. Hope you had a lovely time.' : 'Up next: ' + stops[first];
    Array.from($('night-stops').children).forEach((row, i) => row.classList.toggle('next', i === first));
  }
  function row(kind, label, i, offset) {
    const item = el('li'), wrap = el('label'), box = el('input'), copy = el('span');
    const key = mode() + ':' + kind + ':' + i;
    box.type = 'checkbox';
    box.checked = state.checks[key] === true;
    if (offset !== undefined) {
      const at = minute(offset), stamp = el('time', time(at));
      stamp.dateTime = at.toISOString();
      copy.append(stamp);
    }
    copy.append(el('span', label));
    wrap.append(box, copy); item.append(wrap);
    box.addEventListener('change', () => { state.checks[key] = box.checked; save(''); if (kind === 'stop') setNext(); });
    return item;
  }
  function render() {
    const stops = state.backup ? backupStops : idea.steps;
    const minutes = state.backup ? Math.min(30, length) : length;
    const from = minute(0), to = minute(minutes);
    const crossing = dayKey(from) !== dayKey(to);
    const heading = demo ? 'Sample evening' : dateLabel(from);
    $('night-when').textContent = heading + ' · ' + time(from) + '–' + (crossing ? dateLabel(to) + ' ' : '') + time(to) + (state.delay ? ' · +' + state.delay + ' min' : '');
    $('night-mode').textContent = state.backup ? 'Plan B is on' : 'Original plan';
    $('night-itinerary').textContent = state.backup ? 'A simpler evening' : idea.title;
    $('night-stops').replaceChildren(...stops.map((step, i) => row('stop', step, i, Math.floor(i * minutes / stops.length))));
    $('night-finish').textContent = 'Wrap up around ' + time(minute(minutes)) + '.';
    $('night-checklist').replaceChildren(...(state.backup ? backupList : list).map((entry, i) => row('check', entry, i)));
    $('night-backup').textContent = state.backup ? 'Return to original plan' : 'Switch to Plan B';
    $('night-backup').setAttribute('aria-pressed', String(state.backup));
    $('night-undo').hidden = state.delay === 0;
    $('night-delay').disabled = state.delay >= 180;
    const place = typeof draft.place === 'string' ? draft.place.trim() : '';
    $('night-map').hidden = state.backup || !place;
    $('night-place').hidden = !state.backup && !place;
    $('night-place').textContent = state.backup ? 'Confirm the backup spot together. The original directions are paused.' : 'Meet at: ' + place;
    if (place) {
      $('night-directions').href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(place);
      $('night-directions').setAttribute('aria-label','Get directions to ' + place + ' in Google Maps');
    }
    setNext();
  }
  $('night-backup').addEventListener('click', () => {
    state.backup = !state.backup; render(); save(state.backup ? 'Switched to Plan B.' : 'Original timeline restored.');
  });
  $('night-delay').addEventListener('click', () => { if (state.delay >= 180) return; state.delay += 15; render(); save('Timeline moved 15 minutes later.'); });
  $('night-undo').addEventListener('click', () => {
    state.delay = Math.max(0, state.delay - 15); render(); if (!state.delay) $('night-delay').focus(); save('Last delay undone.');
  });
  if (draft.note) { $('night-note').textContent = 'Note: ' + draft.note; $('night-note').hidden = false; }
  $('night-content').hidden = false;
  render();
}
dateNight();
