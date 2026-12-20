'use strict';
// Движок: экран 320x180, растянутый целым множителем; ввод; звук; сохранения; сцены.

const W = 320, H = 180, DT = 1 / 60;
const view = document.getElementById('game');
const vctx = view.getContext('2d');
const buf = document.createElement('canvas');
buf.width = W; buf.height = H;
const ctx = buf.getContext('2d');
let S = 3; // масштаб пикселя

function resize() {
  // шаг 0.5 вместо целого: на ноутбуке картинка занимает почти весь экран, пиксели почти ровные
  S = Math.max(1, Math.floor(Math.min(innerWidth / W, innerHeight / H) * 2) / 2);
  view.width = W * S; view.height = H * S;
}
addEventListener('resize', resize);
resize();

// ---------- утилиты
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { // mulberry32: одинаковая трасса при каждом заезде
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const hash2 = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function fmtTime(t) {
  if (t == null || !isFinite(t)) return '—';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
}

// ---------- ввод
const KEYMAP = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  act: ['KeyE', 'Enter', 'Space'], back: ['Escape'], zoom: ['KeyZ'],
  mute: ['KeyM'], boost: ['ShiftLeft', 'ShiftRight'], fullscreen: ['KeyF'],
};
const keysDown = new Set(), keysPressed = new Set();
let textHandler = null; // ввод ника перехватывает клавиатуру
addEventListener('keydown', e => {
  Sound.unlock();
  if (textHandler) { e.preventDefault(); textHandler(e); return; }
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (!e.repeat) keysPressed.add(e.code);
  keysDown.add(e.code);
});
addEventListener('keyup', e => keysDown.delete(e.code));
addEventListener('blur', () => keysDown.clear());
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); });
const held = a => KEYMAP[a].some(c => keysDown.has(c));
const tap = a => KEYMAP[a].some(c => keysPressed.has(c));

// ---------- рисование
// Невалидный цвет (например, альфа вида 1e-16) canvas молча игнорирует и красит прошлым цветом — поэтому сброс.
function rect(x, y, w, h, c, g = ctx) { g.fillStyle = '#0000'; g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
const FONT = 'Consolas, "Courier New", monospace';
function setFont(size, bold = true) { vctx.font = (bold ? 'bold ' : '') + Math.round(size * S) + 'px ' + FONT; }
// Текст рисуется на большом холсте, чтобы кириллица была чёткой. Координаты — в пикселях игры.
function text(str, x, y, o = {}) {
  const size = o.size || 7;
  setFont(size, o.bold !== false);
  vctx.textAlign = o.align || 'left';
  vctx.textBaseline = 'top';
  if (o.shadow !== false) {
    vctx.fillStyle = o.shadowColor || '#000';
    const d = Math.max(1, Math.round(S / 2));
    vctx.fillText(str, x * S + d, y * S + d);
  }
  vctx.fillStyle = o.color || '#fff';
  vctx.fillText(str, x * S, y * S);
}
function textWidth(str, size = 7) { setFont(size); return vctx.measureText(str).width / S; }
function wrapText(str, maxW, size = 7) {
  const out = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const w of para.split(' ')) {
      const t = line ? line + ' ' + w : w;
      if (line && textWidth(t, size) > maxW) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}
function uiRect(x, y, w, h, c) { vctx.fillStyle = c; vctx.fillRect(Math.round(x * S), Math.round(y * S), Math.round(w * S), Math.round(h * S)); }
function panel(x, y, w, h, border = '#7b5cff') {
  uiRect(x, y, w, h, border);
  uiRect(x + 1, y + 1, w - 2, h - 2, 'rgba(8,4,24,0.95)');
}

// ---------- звук (всё генерируется кодом, без файлов)
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const Sound = {
  ac: null, master: null, muted: false,
  unlock() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      this.master = this.ac.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ac.destination);
    }
    if (this.ac.state === 'suspended') this.ac.resume();
  },
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.5; },
  tone(f, dur, type = 'square', vol = 0.1, slideTo = 0, delay = 0) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime + delay;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.2, delay = 0) {
    if (!this.ac || this.muted) return;
    const len = Math.floor(this.ac.sampleRate * dur);
    const b = this.ac.createBuffer(1, len, this.ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = this.ac.createBufferSource(), g = this.ac.createGain();
    s.buffer = b; g.gain.value = vol;
    s.connect(g); g.connect(this.master);
    s.start(this.ac.currentTime + delay);
  },
  sfx(n) {
    switch (n) {
      case 'blip': this.tone(880, 0.05, 'square', 0.04); break;
      case 'select': this.tone(660, 0.07, 'square', 0.06); this.tone(990, 0.1, 'square', 0.05, 0, 0.06); break;
      case 'deny': this.tone(220, 0.25, 'sawtooth', 0.06, 110); break;
      case 'pickup': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.1, 'square', 0.05, 0, i * 0.07)); break;
      case 'key': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.1, 0, i * 0.12)); break;
      case 'crash': this.noise(0.5, 0.3); this.tone(140, 0.4, 'sawtooth', 0.08, 40); break;
      case 'slam': this.noise(0.35, 0.3); this.tone(70, 0.35, 'sine', 0.3, 30); break;
      case 'count': this.tone(440, 0.15, 'square', 0.07); break;
      case 'go': this.tone(880, 0.45, 'square', 0.07); break;
      case 'record': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.16, 'square', 0.06, 0, i * 0.09)); break;
      case 'boost': this.tone(180, 0.5, 'sawtooth', 0.05, 900); break;
      case 'door': this.tone(300, 0.2, 'triangle', 0.08, 600); break;
      case 'zoom': this.tone(500, 0.08, 'sine', 0.06, 900); break;
      case 'bump': this.tone(170, 0.08, 'square', 0.07, 90); break;
      case 'land': this.noise(0.15, 0.2); this.tone(90, 0.15, 'sine', 0.15, 50); break;
      case 'fall': this.tone(700, 1.0, 'sine', 0.1, 60); break;
      case 'mine': this.noise(0.45, 0.35); this.tone(110, 0.4, 'sawtooth', 0.08, 35); break;
      case 'scream': this.tone(1100, 0.7, 'sawtooth', 0.12, 250); this.tone(1170, 0.7, 'square', 0.06, 300); this.noise(0.7, 0.35); break;
      case 'tick': this.tone(1400, 0.03, 'square', 0.03); break;
      case 'whisper': this.noise(0.9, 0.04); break;
      case 'alarm': [988, 740, 988, 740, 988].forEach((f, i) => this.tone(f, 0.12, 'square', 0.06, 0, i * 0.14)); break;
      case 'secret': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'sine', 0.08, 0, i * 0.08)); break;
    }
  },
  // простой секвенсор музыки: шаг = шестнадцатая
  track: null, stepT: 0, step: 0,
  play(track) { if (this.track === track) return; this.track = track; this.step = 0; this.stepT = 0; },
  update(dt) {
    const tr = this.track;
    if (!tr || !this.ac || this.muted) return;
    const sp = 60 / tr.bpm / 4;
    this.stepT -= dt;
    while (this.stepT <= 0) {
      this.stepT += sp;
      const i = this.step % tr.len;
      for (const ch of tr.ch) {
        const n = ch.notes[i % ch.notes.length];
        if (n) this.tone(midi(n), sp * (ch.dur || 0.9), ch.type, ch.vol);
      }
      this.step++;
    }
  },
};

// ---------- сохранения (localStorage браузера)
const Save = {
  KEY: 'mirage.save.v1',
  data: null,
  defaults() {
    return {
      v: 1, nick: '', introSeen: false, muted: false,
      keys: { ruby: false, sapphire: false, diamond: false },
      frags: {},      // id фрагмента -> время находки
      best: {},       // id испытания -> {time, score, runs}
      history: [],    // последние результаты
      talks: {},      // сколько раз говорил с NPC
      stats: { wrecks: 0 },
      hub: null,      // позиция в хабе
      ending: { finale: false, epilogue: false },
      story: {},      // какие сюжетные сцены уже показаны
      ach: {},        // достижения: id -> время получения
      token: false,   // жетон «лишняя жизнь» из автомата
      arcadeBest: 0,
      clock: 0,       // время первого прохождения (идёт до первого финала)
      firstRun: null, // итог первого прохождения, секунды
      run: null,      // забег на время: { t, bak }
    };
  },
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { d = null; }
    const def = this.defaults();
    if (d && typeof d === 'object' && d.v === 1) {
      for (const k of ['keys', 'stats', 'ending']) d[k] = Object.assign(def[k], d[k]);
      this.data = Object.assign(def, d);
    } else this.data = def;
  },
  write() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); }
    catch (e) { Game.toast('Не удалось сохранить прогресс'); }
  },
  reset() {
    try {
      // онлайн-вход оставляем: иначе сервер не узнает игрока, и его же ник окажется «занят»
      for (const k of Object.keys(localStorage)) if (k.startsWith('mirage.') && k !== 'mirage.online.session') localStorage.removeItem(k);
    } catch (e) { /* хранилище недоступно — просто начинаем заново */ }
    this.data = this.defaults();
  },
};
const Ghosts = {
  get(id) { try { return JSON.parse(localStorage.getItem('mirage.ghost.' + id)); } catch (e) { return null; } },
  set(id, g) { try { localStorage.setItem('mirage.ghost.' + id, JSON.stringify(g)); } catch (e) { /* без призрака */ } },
};

// Записывает результат испытания и сообщает, побит ли рекорд.
// stats — то, из чего сервер пересчитает очки; ghost отправляется в онлайн только при новом рекорде времени.
function recordResult(id, time, score, stats, ghost) {
  const d = Save.data, prev = d.best[id];
  const newTime = !prev || time < prev.time;
  const newScore = !prev || score > prev.score;
  d.best[id] = {
    time: newTime ? time : prev.time,
    score: newScore ? score : prev.score,
    runs: (prev ? prev.runs : 0) + 1,
  };
  d.history.unshift({ id, time, score, date: Date.now() });
  if (d.history.length > 30) d.history.length = 30;
  Save.write();
  Online.submit(id, time, stats || {}, newTime ? ghost : null);
  return { newTime, newScore, prev };
}

// Часы прохождения: первое прохождение идёт в игровых сценах, забег — всегда, пока он активен.
let clockSave = 0;
function tickClocks(dt) {
  const d = Save.data, sc = Game.scene;
  if (!d || !sc) return;
  let changed = false;
  if (sc.playClock && !d.ending.finale) { d.clock += dt; changed = true; }
  if (d.run && sc !== Title) { d.run.t += dt; changed = true; }
  if (changed && (clockSave += dt) > 5) { clockSave = 0; Save.write(); }
}

// ---------- сцены и цикл
const Game = {
  scene: null, t: 0, fade: 0, fadeDir: 0, pending: null, toastMsg: '', toastT: 0,
  go(scene, ...args) { if (this.fadeDir === 1) return; this.pending = [scene, args]; this.fadeDir = 1; },
  set(scene, ...args) { this.scene = scene; Over.stack.length = 0; if (scene.enter) scene.enter(...args); },
  toast(msg) { this.toastMsg = msg; this.toastT = 3; },
};
// Оверлеи (диалоги, просмотр фрагментов) поверх сцены.
const Over = {
  stack: [],
  push(o, ...a) { this.stack.push(o); if (o.open) o.open(...a); },
  pop() { this.stack.pop(); },
  get top() { return this.stack[this.stack.length - 1]; },
};

function update(dt) {
  Game.t += dt;
  Sound.update(dt);
  if (Game.toastT > 0) Game.toastT -= dt;
  if (tap('mute')) {
    Save.data.muted = !Save.data.muted;
    Sound.setMuted(Save.data.muted);
    Save.write();
    Game.toast(Save.data.muted ? 'Звук выключен (M)' : 'Звук включён (M)');
  }
  if (tap('fullscreen')) {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().then(() => {
        // Chrome/Edge: Esc остаётся у игры (выход из полного экрана — F или долгое нажатие Esc)
        if (navigator.keyboard && navigator.keyboard.lock) {
          navigator.keyboard.lock(['Escape']).then(() => Game.toast('Полный экран: выйти — F')).catch(() => {});
        }
      }).catch(() => {});
    }
  }
  tickClocks(dt);
  if (Game.fadeDir === 1) {
    Game.fade += dt * 4;
    if (Game.fade >= 1) {
      Game.fade = 1; Game.fadeDir = -1;
      const [s, a] = Game.pending; Game.pending = null;
      Game.set(s, ...a);
    }
    return;
  }
  if (Game.fadeDir === -1) { Game.fade -= dt * 4; if (Game.fade <= 0) { Game.fade = 0; Game.fadeDir = 0; } }
  const top = Over.top;
  if (top) top.update(dt);
  else if (Game.scene) Game.scene.update(dt);
}

function render() {
  ctx.fillStyle = '#05030c';
  ctx.fillRect(0, 0, W, H);
  const sc = Game.scene;
  // Непрозрачный оверлей (просмотр, каталог) закрывает всё, что под ним, включая другие оверлеи.
  let from = 0;
  Over.stack.forEach((o, i) => { if (o.hideHud) from = i; });
  const visible = Over.stack.slice(from);
  const covered = visible.length && visible[0].hideHud;
  if (sc && !covered) sc.draw();
  for (const o of visible) if (o.draw) o.draw();
  vctx.imageSmoothingEnabled = false;
  vctx.drawImage(buf, 0, 0, W * S, H * S);
  if (sc && sc.ui && !covered) sc.ui();
  for (const o of visible) if (o.ui) o.ui();
  if (Game.toastT > 0) {
    const w = textWidth(Game.toastMsg, 6) + 12;
    panel(160 - w / 2, 4, w, 13, '#ffd35c');
    text(Game.toastMsg, 160, 7, { size: 6, align: 'center', color: '#ffd35c' });
  }
  if (Save.data.run && Game.scene !== Title) text('ЗАБЕГ ' + fmtTime(Save.data.run.t), 4, 172, { size: 5, color: '#ff7b3b' });
  if (Game.fade > 0) { vctx.fillStyle = 'rgba(0,0,0,' + Game.fade + ')'; vctx.fillRect(0, 0, view.width, view.height); }
}

let lastT = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  while (acc >= DT) {
    update(DT);
    keysPressed.clear();
    acc -= DT;
  }
  render();
  requestAnimationFrame(frame);
}
