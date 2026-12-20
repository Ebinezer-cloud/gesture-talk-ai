import { BUILTINS, FINGERS, HoldDetector, classify, fingerStates, normalize } from './classifier.js';
import { FINGER_COLORS, drawHand, thumbnail } from './draw.js';
import * as store from './store.js';
import * as speech from './speech.js';
import * as tracker from './tracker.js';

const $ = id => document.getElementById(id);
const state = store.load();
const hold = new HoldDetector(state.holdMs);
const added = [];          // undo history of the sentence
let view = 'talk';
let recording = null;      // { samples, startAt, lastAt, name, phrase }
let shown = null;

const gestures = () => [
  ...state.custom.map(g => ({ ...g, custom: true, points: toPoints(g.samples[0]) })),
  ...BUILTINS.map(g => ({ ...g, phrase: state.phrases[g.id] ?? g.phrase })),
];
const toPoints = v => Array.from({ length: 21 }, (_, i) => ({ x: v[i * 3], y: v[i * 3 + 1], z: v[i * 3 + 2] }));
const persist = () => {
  if (!store.save(state)) $('libMsg').textContent = 'This browser is blocking storage. Export your gestures before closing.';
};
const say = text => speech.speak(text, state);

/* ---------- live reading ---------- */
$('fingers').innerHTML = FINGERS.map(f =>
  `<li data-f="${f}" style="--c:${FINGER_COLORS[f]}">${f === 'pinky' ? 'Little' : f[0].toUpperCase() + f.slice(1)}</li>`).join('');

function showReading(gesture, hand, confidence) {
  const f = hand ? fingerStates(hand.world) : {};
  document.querySelectorAll('#fingers li').forEach(li => li.classList.toggle('on', !!f[li.dataset.f]));
  $('nowName').textContent = gesture?.name ?? (hand ? 'Unknown shape' : 'No hand yet');
  $('nowPhrase').textContent = gesture
    ? gesture.phrase + (confidence ? ` (${Math.round(confidence * 100)}% match)` : '')
    : hand ? 'Try a shape from the list below' : 'Raise one hand in view';
  if ((gesture?.id ?? null) === shown) return;
  shown = gesture?.id ?? null;
  const c = $('nowHand');
  gesture ? thumbnail(c, gesture.points) : c.getContext('2d').clearRect(0, 0, c.width, c.height);
  document.querySelectorAll('.card').forEach(el => el.classList.toggle('match', el.dataset.id === shown));
}

function onFrame(hand, now) {
  const video = $('video'), canvas = $('overlay'), ctx = canvas.getContext('2d');
  if (canvas.width !== video.videoWidth) { canvas.width = video.videoWidth; canvas.height = video.videoHeight; }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (hand) drawHand(ctx, hand.image, p => [p.x * canvas.width, p.y * canvas.height], { width: canvas.width / 230, palm: '#fff' });

  if (recording) record(hand, now);

  const all = gestures().filter(g => !state.disabled.includes(g.id));
  const hit = hand && classify(hand.world, hand.handedness, all.filter(g => g.custom), state.threshold);
  const gesture = hit ? all.find(g => g.id === hit.id) ?? null : null;
  showReading(gesture, hand, hit?.confidence);

  if (view !== 'talk' || document.activeElement === $('sentence')) { hold.reset(); $('ring').style.setProperty('--p', 0); return; }
  const { progress, fire } = hold.update(gesture?.id ?? null, now);
  $('ring').style.setProperty('--p', progress);
  const fired = fire && all.find(g => g.id === fire);
  if (fired) addPhrase(fired.phrase);
}

/* ---------- sentence ---------- */
function addPhrase(phrase) {
  const box = $('sentence');
  added.push(box.value);
  box.value = (box.value.trim() + ' ' + phrase).trim();
  if (state.autoSpeak) say(phrase);
}
$('speakBtn').onclick = () => say($('sentence').value);
$('undoBtn').onclick = () => { if (added.length) $('sentence').value = added.pop(); };
$('clearBtn').onclick = () => { added.push($('sentence').value); $('sentence').value = ''; };
$('copyBtn').onclick = async () => {
  try { await navigator.clipboard.writeText($('sentence').value); $('copyBtn').textContent = 'Copied'; }
  catch { $('sentence').select(); $('copyBtn').textContent = 'Press Ctrl+C'; }
  setTimeout(() => $('copyBtn').textContent = 'Copy text', 1500);
};

/* ---------- camera ---------- */
const ERRORS = {
  NotAllowedError: 'Camera access is blocked. Allow it from the address bar, then try again.',
  NotFoundError: 'No camera found. Connect one, then try again.',
  NotReadableError: 'Another app is using the camera. Close it, then try again.',
  insecure: 'Open this page through localhost (see README) so the browser can use the camera.',
  model: 'The hand tracking model did not download. Check your internet connection, then try again.',
};
async function startCamera() {
  const btn = $('startBtn');
  btn.disabled = true;
  $('status').textContent = 'Loading hand tracking';
  try {
    await tracker.start($('video'), onFrame);
    $('idle').hidden = true; $('stopBtn').hidden = false;
    $('status').textContent = 'Camera live'; $('status').className = 'live';
  } catch (e) {
    console.error(e);
    stopCamera();
    $('idleMsg').textContent = ERRORS[e.name] ?? ERRORS[e.message] ?? 'The camera could not start. Reload the page and try again.';
  }
  btn.disabled = false;
}
function stopCamera() {
  tracker.stop();
  if (recording) endRecording('Recording cancelled because the camera stopped.');
  $('video').srcObject = null;
  $('overlay').getContext('2d').clearRect(0, 0, $('overlay').width, $('overlay').height);
  $('idle').hidden = false; $('stopBtn').hidden = true;
  $('status').textContent = 'Camera off'; $('status').className = '';
  hold.reset(); $('ring').style.setProperty('--p', 0);
  showReading(null, null);
  $('nowPhrase').textContent = 'Start the camera to begin';
}
$('startBtn').onclick = startCamera;
$('stopBtn').onclick = stopCamera;

/* ---------- training ---------- */
$('trainForm').onsubmit = async e => {
  e.preventDefault();
  if ($('stopBtn').hidden) { await startCamera(); if ($('stopBtn').hidden) { $('trainMsg').textContent = $('idleMsg').textContent; return; } }
  recording = { samples: [], startAt: performance.now() + 3000, lastAt: 0, name: $('gName').value.trim(), phrase: $('gPhrase').value.trim() };
  $('recordBtn').disabled = true;
};
function record(hand, now) {
  const r = recording;
  if (now < r.startAt) { $('trainMsg').textContent = `Get ready: ${Math.ceil((r.startAt - now) / 1000)}`; return; }
  if (!hand) { $('trainMsg').textContent = 'Show your hand to the camera.'; return; }
  if (now - r.lastAt < 90) return;
  r.lastAt = now;
  r.samples.push(normalize(hand.world, hand.handedness));
  $('recordBar').value = r.samples.length;
  $('trainMsg').textContent = `Recording ${r.samples.length} of 40`;
  if (r.samples.length === 40) {
    state.custom.unshift({ id: 'c_' + Date.now(), name: r.name, phrase: r.phrase, samples: r.samples });
    persist(); $('trainForm').reset(); $('threshold').value = state.threshold;
    endRecording(`Saved "${r.name}". Open Communicate and try it.`);
    renderCards();
  }
}
function endRecording(message) {
  recording = null;
  $('recordBtn').disabled = false; $('recordBar').value = 0;
  $('trainMsg').textContent = message;
}

/* ---------- library ---------- */
function renderCards() {
  $('cards').replaceChildren(...gestures().map(g => {
    const off = state.disabled.includes(g.id);
    const el = document.createElement('article');
    el.className = 'card' + (off ? ' off' : '');
    el.dataset.id = g.id;
    el.innerHTML = `<div class="art"><canvas></canvas></div><div class="body"><strong></strong>
      <input maxlength="100"><div class="row"><button data-a="say">Hear it</button>
      <button data-a="toggle">${g.custom ? 'Delete' : off ? 'Turn on' : 'Turn off'}</button></div></div>`;
    thumbnail(el.querySelector('canvas'), g.points);
    el.querySelector('strong').textContent = g.name + (g.custom ? ' (yours)' : '');
    const input = el.querySelector('input');
    input.value = g.phrase;
    input.setAttribute('aria-label', `Words for ${g.name}`);
    input.onchange = () => {
      const text = input.value.trim() || g.phrase;
      input.value = g.phrase = text;
      if (g.custom) state.custom.find(c => c.id === g.id).phrase = text;
      else state.phrases[g.id] = text;
      persist();
    };
    el.querySelector('[data-a=say]').onclick = () => say(input.value);
    el.querySelector('[data-a=toggle]').onclick = () => {
      if (g.custom) {
        if (!confirm(`Delete "${g.name}"? Its recorded samples will be lost.`)) return;
        state.custom = state.custom.filter(c => c.id !== g.id);
      } else state.disabled = off ? state.disabled.filter(i => i !== g.id) : [...state.disabled, g.id];
      persist(); renderCards();
    };
    return el;
  }));
}
$('exportBtn').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ custom: state.custom })], { type: 'application/json' }));
  a.download = 'gesturetalk-gestures.json';
  a.click();
  URL.revokeObjectURL(a.href);
  $('libMsg').textContent = `Exported ${state.custom.length} trained gestures.`;
};
$('importFile').onchange = async e => {
  try {
    const items = store.parseImport(await e.target.files[0].text());
    const ids = new Set(items.map(g => g.id));
    state.custom = [...items, ...state.custom.filter(g => !ids.has(g.id))];
    $('libMsg').textContent = `Imported ${items.length} gestures.`;
    persist(); renderCards();
  } catch { $('libMsg').textContent = 'That file is not a GestureTalk export.'; }
  e.target.value = '';
};

/* ---------- navigation and settings ---------- */
document.querySelectorAll('nav button').forEach(btn => btn.onclick = () => {
  view = btn.dataset.view;
  document.querySelectorAll('nav button').forEach(b => b === btn ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  document.querySelectorAll('.view').forEach(v => v.hidden = v.id !== 'view-' + view);
  document.querySelector('[data-for=talk]').hidden = view !== 'talk';
  if (recording && view !== 'train') endRecording('Recording cancelled.');
  hold.reset(); $('ring').style.setProperty('--p', 0);
});

function bindRange(id, key, out, format) {
  const el = $(id);
  el.value = state[key];
  const update = () => { state[key] = +el.value; $(out).textContent = format(state[key]); };
  el.oninput = () => { update(); hold.holdMs = state.holdMs; persist(); };
  update();
}
bindRange('rate', 'rate', 'rateOut', v => v.toFixed(1) + 'x');
bindRange('hold', 'holdMs', 'holdOut', v => (v / 1000).toFixed(1) + ' s');
bindRange('threshold', 'threshold', 'thOut', v => v.toFixed(2));
$('autoSpeak').checked = state.autoSpeak;
$('autoSpeak').onchange = e => { state.autoSpeak = e.target.checked; persist(); };

function fillVoices() {
  $('voice').replaceChildren(new Option('System default', ''), ...speech.voices().map(v => new Option(`${v.name} (${v.lang})`, v.name)));
  $('voice').value = state.voice;
}
fillVoices();
if (speech.supported) speechSynthesis.onvoiceschanged = fillVoices;
$('voice').onchange = e => { state.voice = e.target.value; persist(); };

thumbnail($('logo'), BUILTINS[0].points, 44);
thumbnail($('idleHand'), BUILTINS.find(g => g.id === 'love').points, 150);
thumbnail($('nowHand'), BUILTINS[0].points);
renderCards();
