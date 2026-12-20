'use strict';
// Оверлеи: диалоги, просмотр фрагментов (с увеличением), каталог фрагментов, простое меню.

const Dialog = {
  open(who, lines, onDone) {
    this.who = who; this.lines = Array.isArray(lines) ? lines : [lines];
    this.i = 0; this.shown = 0; this.onDone = onDone; this.wrapped = null;
  },
  update(dt) {
    const full = this.lines[this.i];
    this.shown = Math.min(full.length, this.shown + dt * 70);
    if (tap('act') || tap('back')) {
      if (this.shown < full.length) { this.shown = full.length; return; }
      Sound.sfx('blip');
      this.i++; this.shown = 0; this.wrapped = null;
      if (this.i >= this.lines.length) { Over.pop(); if (this.onDone) this.onDone(); }
    }
  },
  ui() {
    panel(8, 122, 304, 54);
    if (this.who) text(this.who, 14, 125, { size: 6, color: '#ffd35c' });
    if (!this.wrapped) this.wrapped = wrapText(this.lines[this.i], 290, 7);
    let left = this.shown | 0;
    this.wrapped.slice(0, 4).forEach((l, k) => {
      if (left <= 0) return;
      text(l.slice(0, left), 14, 134 + k * 10);
      left -= l.length + 1;
    });
    if (this.shown >= this.lines[this.i].length && (Game.t * 2 | 0) % 2) text('▼', 302, 166, { size: 6, color: '#7b5cff' });
  },
};

const pic = document.createElement('canvas');
pic.width = PIC_W; pic.height = PIC_H;
const pctx = pic.getContext('2d');

// Просмотр фрагмента: стрелки — кадры, Z — увеличение (WASD двигает лупу).
const Viewer = {
  hideHud: true,
  open(id, onClose) {
    this.f = FRAG_BY_ID[id]; this.fi = 0; this.t = 0; this.zoom = false;
    this.cx = PIC_W / 2; this.cy = PIC_H / 2; this.found = null; this.onClose = onClose;
    this.wrapped = null; this.shown = 0;
    Sound.sfx('door');
  },
  get frame() { return this.f.frames[this.fi]; },
  update(dt) {
    this.t += dt;
    this.shown += dt * 60;
    const n = this.f.frames.length;
    if (tap('zoom')) { this.zoom = !this.zoom; Sound.sfx('zoom'); }
    if (this.zoom) {
      const sp = 70 * dt;
      if (held('left')) this.cx -= sp; if (held('right')) this.cx += sp;
      if (held('up')) this.cy -= sp; if (held('down')) this.cy += sp;
      this.cx = clamp(this.cx, PIC_W / 4, PIC_W * 3 / 4); this.cy = clamp(this.cy, PIC_H / 4, PIC_H * 3 / 4);
      const s = this.frame.secret;
      if (s && Math.hypot(this.cx - s.x, this.cy - s.y) < 14 && this.found !== s) {
        this.found = s;
        Sound.sfx('secret');
        giveFrag(s.frag);
      }
      if (tap('back')) { this.zoom = false; }
      return;
    }
    const go = d => { this.fi = clamp(this.fi + d, 0, n - 1); this.wrapped = null; this.shown = 0; this.found = null; Sound.sfx('blip'); };
    if (tap('right') && this.fi < n - 1) go(1);
    else if (tap('left') && this.fi > 0) go(-1);
    else if (tap('act')) { if (this.fi < n - 1) go(1); else this.close(); }
    else if (tap('back')) this.close();
  },
  close() { Over.pop(); if (this.onClose) this.onClose(); },
  draw() {
    rect(0, 0, W, H, '#05030c');
    for (let i = 0; i < 30; i++) rect(hash2(i, 1) * W, (hash2(i, 2) * H + this.t * 8) % H, 1, 1, '#2a2050');
    pctx.clearRect(0, 0, PIC_W, PIC_H);
    PICS[this.frame.pic](pctx, this.t);
    // плёнка: шум и полосы
    for (let i = 0; i < 3; i++) rect(0, (this.t * 40 + i * 37) % PIC_H, PIC_W, 1, 'rgba(255,255,255,0.04)', pctx);
    rect(38, 12, 244, 114, '#7b5cff');
    if (this.zoom) {
      const sw = PIC_W / 2, sh = PIC_H / 2;
      ctx.drawImage(pic, this.cx - sw / 2, this.cy - sh / 2, sw, sh, 40, 14, PIC_W, PIC_H);
    } else {
      ctx.drawImage(pic, 40, 14);
    }
  },
  // Надпись-секрет: рисуется чётким шрифтом поверх кадра. Без увеличения — крошечное пятнышко, с увеличением ×2 читается.
  drawInk() {
    const s = this.frame.secret;
    if (!s || !s.ink) return;
    const k = this.zoom ? 2 : 1, ox = this.zoom ? this.cx - PIC_W / 4 : 0, oy = this.zoom ? this.cy - PIC_H / 4 : 0;
    vctx.save();
    vctx.beginPath(); vctx.rect(40 * S, 14 * S, PIC_W * S, PIC_H * S); vctx.clip();
    s.ink.lines.forEach((l, i) => text(l, 40 + (s.ink.x - ox) * k, 14 + (s.ink.y + i * s.ink.size * 1.15 - oy) * k,
      { size: s.ink.size * k, align: 'center', color: s.ink.color, shadow: false, bold: false }));
    vctx.restore();
  },
  ui() {
    const f = this.f, n = f.frames.length;
    this.drawInk();
    text('ФРАГМЕНТ «' + f.title + '» · ' + f.year, 160, 3, { size: 6, align: 'center', color: '#ffd35c' });
    text('кадр ' + (this.fi + 1) + '/' + n + (this.zoom ? ' · УВЕЛИЧЕНИЕ ×2' : ''), 278, 116, { size: 5, align: 'right', color: '#9fe8ff' });
    panel(8, 130, 304, 46);
    if (this.found) {
      text('При увеличении видна деталь:', 14, 134, { size: 6, color: '#ffd35c' });
      wrapText('«' + this.found.label + '»', 290, 7).slice(0, 2).forEach((l, k) => text(l, 14, 144 + k * 10, { color: '#c9b8ff' }));
    } else {
      if (!this.wrapped) this.wrapped = wrapText(this.frame.text, 290, 7);
      let left = this.shown | 0;
      this.wrapped.slice(0, 3).forEach((l, k) => { if (left > 0) text(l.slice(0, left), 14, 134 + k * 10); left -= l.length + 1; });
    }
    const hint = this.zoom ? 'WASD — лупа · Z — выйти из увеличения' : '←/→ — кадры · Z — увеличение · E — дальше · Esc — выход';
    text(hint, 160, 168, { size: 5, align: 'center', color: '#8a84a0' });
  },
};

// Каталог всех фрагментов, найденные можно пересмотреть.
const Catalog = {
  hideHud: true,
  open() { this.i = 0; },
  update() {
    const n = FRAGMENTS.length;
    if (tap('down')) { this.i = (this.i + 1) % n; Sound.sfx('blip'); }
    if (tap('up')) { this.i = (this.i + n - 1) % n; Sound.sfx('blip'); }
    if (tap('right')) { this.i = Math.min(n - 1, this.i + 8); Sound.sfx('blip'); }
    if (tap('left')) { this.i = Math.max(0, this.i - 8); Sound.sfx('blip'); }
    if (tap('act')) {
      const f = FRAGMENTS[this.i];
      if (Save.data.frags[f.id]) Over.push(Viewer, f.id);
      else Sound.sfx('deny');
    }
    if (tap('back')) Over.pop();
  },
  draw() { rect(0, 0, W, H, '#07041a'); },
  ui() {
    text('КАТАЛОГ ФРАГМЕНТОВ', 160, 6, { align: 'center', color: '#ffd35c' });
    text('Найдено: ' + fragCount() + ' из ' + FRAGMENTS.length + ' (' + fragPercent() + '%)', 160, 16, { size: 6, align: 'center', color: '#9fe8ff' });
    const where = { archive: 'Архив', hub: 'Город', race: 'Гонка', zoom: 'Деталь кадра', hotel: 'Отель', fort: 'Крепость' };
    FRAGMENTS.forEach((f, k) => {
      const col = k < 8 ? 0 : 1, row = k % 8;
      const x = 14 + col * 154, y = 30 + row * 16;
      const got = !!Save.data.frags[f.id];
      if (k === this.i) uiRect(x - 3, y - 2, 150, 14, 'rgba(123,92,255,0.35)');
      text(got ? f.title : '? ? ?', x, y, { size: 6, color: got ? '#fff' : '#5c5670' });
      text(got ? String(f.year) : where[f.where], x + 144, y + 1, { size: 5, align: 'right', color: '#8a84a0' });
    });
    text('↑/↓ — выбор · E — смотреть · Esc — назад', 160, 168, { size: 5, align: 'center', color: '#8a84a0' });
  },
};

// Сцена получения ключа: вспышка, ключ поднимается в лучах света, подпись. Общая для всех испытаний.
const KEY_GATES = { ruby: 'Открыты врата II — Отель «Полночь»', sapphire: 'Открыты врата III — Крепость', diamond: 'Путь к Наследию открыт' };
const keyPic = document.createElement('canvas');
keyPic.width = 10; keyPic.height = 6;
const KeyReveal = {
  hideHud: true,
  open(key, onClose) {
    this.key = key; this.t = 0; this.onClose = onClose; this.chord = false;
    const kctx = keyPic.getContext('2d');
    kctx.clearRect(0, 0, 10, 6);
    drawKey(0, 0, KEY_COLORS[key], kctx);
    this.sparks = Array.from({ length: 40 }, (_, i) => ({ a: hash2(i, 1) * Math.PI * 2, r: 10 + hash2(i, 2) * 90, s: 0.3 + hash2(i, 3) }));
    Sound.play(null);
    Sound.sfx('slam');
  },
  update(dt) {
    this.t += dt;
    if (!this.chord && this.t > 1.4) { this.chord = true; Sound.sfx('key'); }
    if (this.t > 2.6 && (tap('act') || tap('back'))) { Over.pop(); if (this.onClose) this.onClose(); }
  },
  draw() {
    const t = this.t, col = KEY_COLORS[this.key];
    rect(0, 0, W, H, '#05030c');
    const cx = 160, cy = 78;
    // вращающиеся лучи
    const rays = Math.min(1, Math.max(0, (t - 1.2) / 0.6));
    if (rays > 0) {
      ctx.save();
      ctx.globalAlpha = 0.18 * rays;
      ctx.fillStyle = col;
      for (let i = 0; i < 12; i++) {
        const a = t * 0.4 + i / 12 * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - 0.09) * 220, cy + Math.sin(a - 0.09) * 220);
        ctx.lineTo(cx + Math.cos(a + 0.09) * 220, cy + Math.sin(a + 0.09) * 220);
        ctx.fill();
      }
      ctx.restore();
    }
    // искры по кругу
    for (const s of this.sparks) {
      const k = Math.max(0, t - 1.3) * s.s;
      if (k <= 0) continue;
      const r = s.r * Math.min(1, k) + Math.sin(t * 3 + s.a) * 3;
      const a = s.a + t * 0.3 * s.s;
      if ((t * 8 + s.r | 0) % 3) rect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, 1, 1, s.s > 0.8 ? '#fff' : col);
    }
    // ключ поднимается снизу, растёт и покачивается
    const rise = Math.min(1, t / 1.4), ease = 1 - Math.pow(1 - rise, 3);
    const scale = Math.round(lerp(2, 6, ease));
    const y = lerp(H + 20, cy, ease) + (rise >= 1 ? Math.sin(t * 2) * 2 : 0);
    const w = 10 * scale, h = 6 * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(keyPic, Math.round(cx - w / 2), Math.round(y - h / 2), w, h);
    // вспышка в начале и в момент «щелчка»
    const flash = Math.max(0, 1 - t / 0.5) + Math.max(0, 1 - Math.abs(t - 1.4) / 0.25) * 0.8;
    if (flash > 0) rect(0, 0, W, H, 'rgba(255,255,255,' + Math.min(1, flash) + ')');
  },
  ui() {
    const t = this.t, col = KEY_COLORS[this.key];
    const a = Math.min(1, Math.max(0, (t - 1.5) / 0.5));
    if (a <= 0) return;
    vctx.globalAlpha = a;
    text('ПОЛУЧЕН', 160, 118, { size: 7, align: 'center', color: '#c9c0e8' });
    text(KEY_NAMES[this.key].toUpperCase() + ' КЛЮЧ', 160, 128, { size: 12, align: 'center', color: col });
    text(KEY_GATES[this.key], 160, 148, { size: 6, align: 'center', color: '#ffd35c' });
    vctx.globalAlpha = 1;
    if (t > 2.6 && (t * 2 | 0) % 2) text('E — дальше', 160, 166, { size: 5, align: 'center', color: '#8a84a0' });
  },
};

// Вопрос с вариантами ответа; cb(i) получает номер выбранного. cancel — какой пункт выбрать по Esc (если можно).
const Choice = {
  open(who, q, opts, cb, cancel) { this.who = who; this.m = { i: 0, items: opts }; this.cb = cb; this.cancel = cancel; this.wrapped = q ? wrapText(q, 290, 7) : []; },
  update() {
    let k = menuUpdate(this.m);
    if (k < 0 && this.cancel !== undefined && tap('back')) k = this.cancel;
    if (k >= 0) { Over.pop(); this.cb(k); }
  },
  ui() {
    const n = this.m.items.length, h = 18 + this.wrapped.length * 10 + n * 11, y = 176 - h;
    panel(8, y, 304, h);
    if (this.who) text(this.who, 14, y + 3, { size: 6, color: '#ffd35c' });
    this.wrapped.forEach((l, k) => text(l, 14, y + 12 + k * 10));
    const oy = y + 14 + this.wrapped.length * 10;
    this.m.items.forEach((it, k) => text((k === this.m.i ? '▶ ' : '  ') + it, 18, oy + k * 11, { size: 6, color: k === this.m.i ? '#ffd35c' : '#c9c0e8' }));
  },
};

// Меню-список: возвращает индекс выбранного пункта или -1.
function menuUpdate(m) {
  const n = m.items.length;
  if (tap('down')) { m.i = (m.i + 1) % n; Sound.sfx('blip'); }
  if (tap('up')) { m.i = (m.i + n - 1) % n; Sound.sfx('blip'); }
  if (tap('act')) { Sound.sfx('select'); return m.i; }
  return -1;
}
function menuUi(m, x, y, size = 7, gap = 12) {
  m.items.forEach((it, k) => {
    const label = typeof it === 'function' ? it() : it;
    const on = k === m.i;
    text((on ? '▶ ' : '  ') + label, x, y + k * gap, { size, align: 'center', color: on ? '#ffd35c' : '#c9c0e8' });
  });
}
