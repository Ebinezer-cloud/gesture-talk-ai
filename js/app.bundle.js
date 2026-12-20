(() => {
  // js/poses.js
  var BASE = { index: [-0.33, -0.95], middle: [0, -1], ring: [0.3, -0.93], pinky: [0.55, -0.82] };
  var DIR = { index: [-0.16, -1], middle: [0, -1], ring: [0.13, -1], pinky: [0.28, -1] };
  var LEN = { index: 0.8, middle: 0.9, ring: 0.82, pinky: 0.64 };
  var p = (x, y, z = 0) => ({ x, y, z });
  function finger(name, open) {
    const [bx, by] = BASE[name];
    const len2 = LEN[name];
    const n = Math.hypot(...DIR[name]);
    const [dx, dy] = [DIR[name][0] / n, DIR[name][1] / n];
    const along = (t, z = 0) => p(bx + dx * len2 * t, by + dy * len2 * t, z);
    if (open) return [p(bx, by), along(0.45), along(0.73), along(1)];
    return [p(bx, by), along(0.32, -0.2), along(0.08, -0.36), along(-0.18, -0.26)];
  }
  var THUMB = {
    out: [p(-0.3, -0.22), p(-0.6, -0.42), p(-0.86, -0.6), p(-1.1, -0.76)],
    tucked: [p(-0.3, -0.22), p(-0.5, -0.52), p(-0.3, -0.72, -0.3), p(-0.06, -0.7, -0.35)],
    up: [p(-0.3, -0.22), p(-0.52, -0.6), p(-0.56, -1.05), p(-0.58, -1.48)],
    pinch: [p(-0.3, -0.22), p(-0.62, -0.46), p(-0.72, -0.8, -0.15), p(-0.6, -1.06, -0.25)]
  };
  function pose({ thumb = "tucked", open = [], flip = false, pinch = false } = {}) {
    const pts = [p(0, 0), ...THUMB[pinch ? "pinch" : thumb]];
    for (const name of ["index", "middle", "ring", "pinky"]) {
      if (pinch && name === "index") {
        pts.push(p(-0.33, -0.95), p(-0.55, -1.3), p(-0.66, -1.28, -0.15), p(-0.62, -1.1, -0.25));
      } else pts.push(...finger(name, open.includes(name)));
    }
    return flip ? pts.map((q) => p(q.x, -q.y, q.z)) : pts;
  }

  // js/classifier.js
  var FINGERS = ["thumb", "index", "middle", "ring", "pinky"];
  var ALL4 = ["index", "middle", "ring", "pinky"];
  var BUILTINS = [
    { id: "open_palm", name: "Open palm", phrase: "Hello", shape: { thumb: "out", open: ALL4 } },
    { id: "fist", name: "Closed fist", phrase: "Stop", shape: {} },
    { id: "thumbs_up", name: "Thumbs up", phrase: "Yes", shape: { thumb: "up" } },
    { id: "thumbs_down", name: "Thumbs down", phrase: "No", shape: { thumb: "up", flip: true } },
    { id: "point", name: "Index point", phrase: "I need help", shape: { open: ["index"] } },
    { id: "victory", name: "Two fingers", phrase: "Peace", shape: { open: ["index", "middle"] } },
    { id: "three", name: "Three fingers", phrase: "Please", shape: { open: ["index", "middle", "ring"] } },
    { id: "four", name: "Four fingers", phrase: "Thank you", shape: { open: ALL4 } },
    { id: "ok", name: "OK ring", phrase: "I am okay", shape: { pinch: true, open: ["middle", "ring", "pinky"] } },
    { id: "love", name: "I love you sign", phrase: "I love you", shape: { thumb: "out", open: ["index", "pinky"] } },
    { id: "call", name: "Call me", phrase: "Call me", shape: { thumb: "out", open: ["pinky"] } },
    { id: "pinky", name: "Little finger", phrase: "Water", shape: { open: ["pinky"] } }
  ].map((g) => ({ ...g, points: pose(g.shape) }));
  var sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: (a.z || 0) - (b.z || 0) });
  var len = (v) => Math.hypot(v.x, v.y, v.z);
  var dist = (a, b) => len(sub(a, b));
  function angle(a, b, c) {
    const u = sub(a, b), v = sub(c, b);
    const cos = (u.x * v.x + u.y * v.y + u.z * v.z) / (len(u) * len(v) || 1);
    return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
  }
  function fingerStates(lm) {
    const palm = dist(lm[0], lm[9]) || 1e-6;
    const straight = (mcp, pip, tip) => angle(lm[mcp], lm[pip], lm[tip]) > 145 && dist(lm[tip], lm[0]) > dist(lm[pip], lm[0]) * 1.08;
    return {
      thumb: angle(lm[2], lm[3], lm[4]) > 145 && dist(lm[4], lm[17]) > dist(lm[2], lm[17]) * 1.12 && dist(lm[4], lm[5]) > palm * 0.5,
      index: straight(5, 6, 8),
      middle: straight(9, 10, 12),
      ring: straight(13, 14, 16),
      pinky: straight(17, 18, 20)
    };
  }
  function classifyBuiltin(lm) {
    const f = fingerStates(lm);
    const palm = dist(lm[0], lm[9]) || 1e-6;
    const [t, i, m, r, p2] = FINGERS.map((k) => f[k]);
    if (dist(lm[4], lm[8]) < palm * 0.35 && m && r && p2) return "ok";
    if (!i && !m && !r && !p2) {
      if (!t) return "fist";
      const v = sub(lm[4], lm[2]);
      if (Math.abs(v.y) > Math.abs(v.x) * 1.2) return v.y < 0 ? "thumbs_up" : "thumbs_down";
      return null;
    }
    const key = [t, i, m, r, p2].map(Number).join("");
    return {
      "11111": "open_palm",
      "01000": "point",
      "01100": "victory",
      "01110": "three",
      "01111": "four",
      "11001": "love",
      "10001": "call",
      "00001": "pinky"
    }[key] ?? null;
  }
  function normalize(lm, handedness = "Right") {
    const palm = dist(lm[0], lm[9]) || 1e-6;
    const mirror = handedness === "Left" ? -1 : 1;
    return lm.flatMap((q) => {
      const v = sub(q, lm[0]);
      return [mirror * v.x / palm, v.y / palm, v.z / palm].map((n) => +n.toFixed(4));
    });
  }
  function distance(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2;
    return Math.sqrt(s / (a.length / 3));
  }
  function classifyCustom(vec, gestures2, threshold = 0.28, k = 5) {
    const near = gestures2.flatMap((g) => g.samples.map((s) => ({ id: g.id, d: distance(vec, s) }))).sort((a, b) => a.d - b.d).slice(0, k).filter((n) => n.d <= threshold);
    if (!near.length) return null;
    const votes = {};
    for (const n of near) votes[n.id] = (votes[n.id] || 0) + 1 / (n.d + 0.02);
    const [id] = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
    const best = Math.min(...near.filter((n) => n.id === id).map((n) => n.d));
    return { id, confidence: 1 - 0.5 * best / threshold };
  }
  function classify(lm, handedness, gestures2, threshold) {
    const custom = classifyCustom(normalize(lm, handedness), gestures2, threshold);
    if (custom) return custom;
    const id = classifyBuiltin(lm);
    return id ? { id, confidence: null } : null;
  }
  var HoldDetector = class {
    constructor(holdMs = 900) {
      this.holdMs = holdMs;
      this.reset();
    }
    reset() {
      this.id = null;
      this.since = 0;
      this.fired = false;
      this.lostAt = null;
    }
    update(id, now) {
      if (id !== this.id) {
        this.lostAt ??= now;
        if (this.id !== null && now - this.lostAt < 200) return { progress: this.progress(now), fire: null };
        this.id = id;
        this.since = now;
        this.fired = false;
      }
      this.lostAt = null;
      if (!this.id) return { progress: 0, fire: null };
      const progress = this.progress(now);
      if (progress >= 1 && !this.fired) {
        this.fired = true;
        return { progress, fire: this.id };
      }
      return { progress, fire: null };
    }
    progress(now) {
      return this.fired ? 1 : Math.min(1, (now - this.since) / this.holdMs);
    }
  };

  // js/draw.js
  var FINGER_COLORS = { thumb: "#ff6b57", index: "#f5a524", middle: "#17b890", ring: "#3d8bfd", pinky: "#9b6cf0" };
  var CHAINS = { thumb: [1, 2, 3, 4], index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };
  var PALM = [0, 1, 5, 9, 13, 17, 0];
  function drawHand(ctx, lm, map, { width = 4, palm = "#8fa3bf" } = {}) {
    const line = (ids, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath();
      ids.forEach((i, n) => {
        const [x, y] = map(lm[i]);
        n ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke();
    };
    const dot = (i, color, r) => {
      const [x, y] = map(lm[i]);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    line(PALM, palm);
    dot(0, palm, width * 1.3);
    for (const [name, ids] of Object.entries(CHAINS)) {
      line(ids, FINGER_COLORS[name]);
      ids.forEach((i, n) => dot(i, FINGER_COLORS[name], n === 3 ? width * 1.4 : width));
    }
  }
  function thumbnail(canvas, lm, size = 96) {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.height = size * dpr;
    canvas.style.width = canvas.style.height = size + "px";
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    const xs = lm.map((p2) => p2.x), ys = lm.map((p2) => p2.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const s = size * 0.8 / Math.max(x1 - x0, y1 - y0);
    drawHand(
      ctx,
      lm,
      (p2) => [size / 2 + (p2.x - (x0 + x1) / 2) * s, size / 2 + (p2.y - (y0 + y1) / 2) * s],
      { width: size / 34 }
    );
  }

  // js/store.js
  var KEY = "gesturetalk.v1";
  var DEFAULTS = { custom: [], phrases: {}, disabled: [], holdMs: 900, rate: 1, voice: "", autoSpeak: true, threshold: 0.28 };
  function load() {
    try {
      return { ...structuredClone(DEFAULTS), ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
      return structuredClone(DEFAULTS);
    }
  }
  function save(state2) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state2));
      return true;
    } catch {
      return false;
    }
  }
  function parseImport(text) {
    const data = JSON.parse(text);
    return (Array.isArray(data.custom) ? data.custom : []).filter((g) => typeof g.id === "string" && typeof g.name === "string" && typeof g.phrase === "string" && Array.isArray(g.samples) && g.samples.length && g.samples.every((s) => Array.isArray(s) && s.length === 63 && s.every(Number.isFinite)));
  }

  // js/speech.js
  var supported = "speechSynthesis" in window;
  var voices = () => supported ? speechSynthesis.getVoices() : [];
  function speak(text, { voice, rate } = {}) {
    if (!supported || !text.trim()) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = voices().find((x) => x.name === voice);
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    }
    u.rate = rate || 1;
    speechSynthesis.speak(u);
  }

  // js/tracker.js
  var VERSION = "0.10.14";
  var CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
  var MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
  var landmarker;
  var stream;
  var raf = 0;
  var session = 0;
  async function loadModel() {
    if (landmarker) return landmarker;
    const { HandLandmarker, FilesetResolver } = await import(`${CDN}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    const make = (delegate) => HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: "VIDEO",
      numHands: 1,
      minHandDetectionConfidence: 0.6,
      minTrackingConfidence: 0.5
    });
    landmarker = await make("GPU").catch(() => make("CPU"));
    return landmarker;
  }
  async function start(video, onFrame2) {
    stop();
    const mine = session;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("insecure");
    const media = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, facingMode: "user" } });
    try {
      await loadModel();
    } catch (e) {
      media.getTracks().forEach((t) => t.stop());
      throw new Error("model");
    }
    if (mine !== session) return media.getTracks().forEach((t) => t.stop());
    stream = media;
    video.srcObject = media;
    await video.play();
    let last = -1;
    const loop = () => {
      if (video.currentTime !== last) {
        last = video.currentTime;
        const now = performance.now();
        const r = landmarker.detectForVideo(video, now);
        onFrame2(r.landmarks[0] ? {
          image: r.landmarks[0],
          world: r.worldLandmarks[0],
          handedness: r.handedness[0][0].categoryName,
          score: r.handedness[0][0].score
        } : null, now);
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
  }
  function stop() {
    session++;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  // js/app.js
  var $ = (id) => document.getElementById(id);
  var state = load();
  var hold = new HoldDetector(state.holdMs);
  var added = [];
  var view = "talk";
  var recording = null;
  var shown = null;
  var gestures = () => [
    ...state.custom.map((g) => ({ ...g, custom: true, points: toPoints(g.samples[0]) })),
    ...BUILTINS.map((g) => ({ ...g, phrase: state.phrases[g.id] ?? g.phrase }))
  ];
  var toPoints = (v) => Array.from({ length: 21 }, (_, i) => ({ x: v[i * 3], y: v[i * 3 + 1], z: v[i * 3 + 2] }));
  var persist = () => {
    if (!save(state)) $("libMsg").textContent = "This browser is blocking storage. Export your gestures before closing.";
  };
  var say = (text) => speak(text, state);
  $("fingers").innerHTML = FINGERS.map((f) => `<li data-f="${f}" style="--c:${FINGER_COLORS[f]}">${f === "pinky" ? "Little" : f[0].toUpperCase() + f.slice(1)}</li>`).join("");
  function showReading(gesture, hand, confidence) {
    const f = hand ? fingerStates(hand.world) : {};
    document.querySelectorAll("#fingers li").forEach((li) => li.classList.toggle("on", !!f[li.dataset.f]));
    $("nowName").textContent = gesture?.name ?? (hand ? "Unknown shape" : "No hand yet");
    $("nowPhrase").textContent = gesture ? gesture.phrase + (confidence ? ` (${Math.round(confidence * 100)}% match)` : "") : hand ? "Try a shape from the list below" : "Raise one hand in view";
    if ((gesture?.id ?? null) === shown) return;
    shown = gesture?.id ?? null;
    const c = $("nowHand");
    gesture ? thumbnail(c, gesture.points) : c.getContext("2d").clearRect(0, 0, c.width, c.height);
    document.querySelectorAll(".card").forEach((el) => el.classList.toggle("match", el.dataset.id === shown));
  }
  function onFrame(hand, now) {
    const video = $("video"), canvas = $("overlay"), ctx = canvas.getContext("2d");
    if (canvas.width !== video.videoWidth) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (hand) drawHand(ctx, hand.image, (p2) => [p2.x * canvas.width, p2.y * canvas.height], { width: canvas.width / 230, palm: "#fff" });
    if (recording) record(hand, now);
    const all = gestures().filter((g) => !state.disabled.includes(g.id));
    const hit = hand && classify(hand.world, hand.handedness, all.filter((g) => g.custom), state.threshold);
    const gesture = hit ? all.find((g) => g.id === hit.id) ?? null : null;
    showReading(gesture, hand, hit?.confidence);
    if (view !== "talk" || document.activeElement === $("sentence")) {
      hold.reset();
      $("ring").style.setProperty("--p", 0);
      return;
    }
    const { progress, fire } = hold.update(gesture?.id ?? null, now);
    $("ring").style.setProperty("--p", progress);
    const fired = fire && all.find((g) => g.id === fire);
    if (fired) addPhrase(fired.phrase);
  }
  function addPhrase(phrase) {
    const box = $("sentence");
    added.push(box.value);
    box.value = (box.value.trim() + " " + phrase).trim();
    if (state.autoSpeak) say(phrase);
  }
  $("speakBtn").onclick = () => say($("sentence").value);
  $("undoBtn").onclick = () => {
    if (added.length) $("sentence").value = added.pop();
  };
  $("clearBtn").onclick = () => {
    added.push($("sentence").value);
    $("sentence").value = "";
  };
  $("copyBtn").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("sentence").value);
      $("copyBtn").textContent = "Copied";
    } catch {
      $("sentence").select();
      $("copyBtn").textContent = "Press Ctrl+C";
    }
    setTimeout(() => $("copyBtn").textContent = "Copy text", 1500);
  };
  var ERRORS = {
    NotAllowedError: "Camera access is blocked. Allow it from the address bar, then try again.",
    NotFoundError: "No camera found. Connect one, then try again.",
    NotReadableError: "Another app is using the camera. Close it, then try again.",
    insecure: "Open this page through localhost (see README) so the browser can use the camera.",
    model: "The hand tracking model did not download. Check your internet connection, then try again."
  };
  async function startCamera() {
    const btn = $("startBtn");
    btn.disabled = true;
    $("status").textContent = "Loading hand tracking";
    try {
      await start($("video"), onFrame);
      $("idle").hidden = true;
      $("stopBtn").hidden = false;
      $("status").textContent = "Camera live";
      $("status").className = "live";
    } catch (e) {
      console.error(e);
      stopCamera();
      $("idleMsg").textContent = ERRORS[e.name] ?? ERRORS[e.message] ?? "The camera could not start. Reload the page and try again.";
    }
    btn.disabled = false;
  }
  function stopCamera() {
    stop();
    if (recording) endRecording("Recording cancelled because the camera stopped.");
    $("video").srcObject = null;
    $("overlay").getContext("2d").clearRect(0, 0, $("overlay").width, $("overlay").height);
    $("idle").hidden = false;
    $("stopBtn").hidden = true;
    $("status").textContent = "Camera off";
    $("status").className = "";
    hold.reset();
    $("ring").style.setProperty("--p", 0);
    showReading(null, null);
    $("nowPhrase").textContent = "Start the camera to begin";
  }
  $("startBtn").onclick = startCamera;
  $("stopBtn").onclick = stopCamera;
  $("trainForm").onsubmit = async (e) => {
    e.preventDefault();
    if ($("stopBtn").hidden) {
      await startCamera();
      if ($("stopBtn").hidden) {
        $("trainMsg").textContent = $("idleMsg").textContent;
        return;
      }
    }
    recording = { samples: [], startAt: performance.now() + 3e3, lastAt: 0, name: $("gName").value.trim(), phrase: $("gPhrase").value.trim() };
    $("recordBtn").disabled = true;
  };
  function record(hand, now) {
    const r = recording;
    if (now < r.startAt) {
      $("trainMsg").textContent = `Get ready: ${Math.ceil((r.startAt - now) / 1e3)}`;
      return;
    }
    if (!hand) {
      $("trainMsg").textContent = "Show your hand to the camera.";
      return;
    }
    if (now - r.lastAt < 90) return;
    r.lastAt = now;
    r.samples.push(normalize(hand.world, hand.handedness));
    $("recordBar").value = r.samples.length;
    $("trainMsg").textContent = `Recording ${r.samples.length} of 40`;
    if (r.samples.length === 40) {
      state.custom.unshift({ id: "c_" + Date.now(), name: r.name, phrase: r.phrase, samples: r.samples });
      persist();
      $("trainForm").reset();
      $("threshold").value = state.threshold;
      endRecording(`Saved "${r.name}". Open Communicate and try it.`);
      renderCards();
    }
  }
  function endRecording(message) {
    recording = null;
    $("recordBtn").disabled = false;
    $("recordBar").value = 0;
    $("trainMsg").textContent = message;
  }
  function renderCards() {
    $("cards").replaceChildren(...gestures().map((g) => {
      const off = state.disabled.includes(g.id);
      const el = document.createElement("article");
      el.className = "card" + (off ? " off" : "");
      el.dataset.id = g.id;
      el.innerHTML = `<div class="art"><canvas></canvas></div><div class="body"><strong></strong>
      <input maxlength="100"><div class="row"><button data-a="say">Hear it</button>
      <button data-a="toggle">${g.custom ? "Delete" : off ? "Turn on" : "Turn off"}</button></div></div>`;
      thumbnail(el.querySelector("canvas"), g.points);
      el.querySelector("strong").textContent = g.name + (g.custom ? " (yours)" : "");
      const input = el.querySelector("input");
      input.value = g.phrase;
      input.setAttribute("aria-label", `Words for ${g.name}`);
      input.onchange = () => {
        const text = input.value.trim() || g.phrase;
        input.value = g.phrase = text;
        if (g.custom) state.custom.find((c) => c.id === g.id).phrase = text;
        else state.phrases[g.id] = text;
        persist();
      };
      el.querySelector("[data-a=say]").onclick = () => say(input.value);
      el.querySelector("[data-a=toggle]").onclick = () => {
        if (g.custom) {
          if (!confirm(`Delete "${g.name}"? Its recorded samples will be lost.`)) return;
          state.custom = state.custom.filter((c) => c.id !== g.id);
        } else state.disabled = off ? state.disabled.filter((i) => i !== g.id) : [...state.disabled, g.id];
        persist();
        renderCards();
      };
      return el;
    }));
  }
  $("exportBtn").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ custom: state.custom })], { type: "application/json" }));
    a.download = "gesturetalk-gestures.json";
    a.click();
    URL.revokeObjectURL(a.href);
    $("libMsg").textContent = `Exported ${state.custom.length} trained gestures.`;
  };
  $("importFile").onchange = async (e) => {
    try {
      const items = parseImport(await e.target.files[0].text());
      const ids = new Set(items.map((g) => g.id));
      state.custom = [...items, ...state.custom.filter((g) => !ids.has(g.id))];
      $("libMsg").textContent = `Imported ${items.length} gestures.`;
      persist();
      renderCards();
    } catch {
      $("libMsg").textContent = "That file is not a GestureTalk export.";
    }
    e.target.value = "";
  };
  document.querySelectorAll("nav button").forEach((btn) => btn.onclick = () => {
    view = btn.dataset.view;
    document.querySelectorAll("nav button").forEach((b) => b === btn ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    document.querySelectorAll(".view").forEach((v) => v.hidden = v.id !== "view-" + view);
    document.querySelector("[data-for=talk]").hidden = view !== "talk";
    if (recording && view !== "train") endRecording("Recording cancelled.");
    hold.reset();
    $("ring").style.setProperty("--p", 0);
  });
  function bindRange(id, key, out, format) {
    const el = $(id);
    el.value = state[key];
    const update = () => {
      state[key] = +el.value;
      $(out).textContent = format(state[key]);
    };
    el.oninput = () => {
      update();
      hold.holdMs = state.holdMs;
      persist();
    };
    update();
  }
  bindRange("rate", "rate", "rateOut", (v) => v.toFixed(1) + "x");
  bindRange("hold", "holdMs", "holdOut", (v) => (v / 1e3).toFixed(1) + " s");
  bindRange("threshold", "threshold", "thOut", (v) => v.toFixed(2));
  $("autoSpeak").checked = state.autoSpeak;
  $("autoSpeak").onchange = (e) => {
    state.autoSpeak = e.target.checked;
    persist();
  };
  function fillVoices() {
    $("voice").replaceChildren(new Option("System default", ""), ...voices().map((v) => new Option(`${v.name} (${v.lang})`, v.name)));
    $("voice").value = state.voice;
  }
  fillVoices();
  if (supported) speechSynthesis.onvoiceschanged = fillVoices;
  $("voice").onchange = (e) => {
    state.voice = e.target.value;
    persist();
  };
  thumbnail($("logo"), BUILTINS[0].points, 44);
  thumbnail($("idleHand"), BUILTINS.find((g) => g.id === "love").points, 150);
  thumbnail($("nowHand"), BUILTINS[0].points);
  renderCards();
})();
