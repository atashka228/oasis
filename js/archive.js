'use strict';
// Архив Лэнгфорда: зал с терминалами воспоминаний и Смотрителем.

const ARCH_FRAGS = FRAGMENTS.filter(f => f.where === 'archive');

const Archive = {
  playClock: true,
  enter(mode) {
    this.t = 0;
    if (mode !== 'resume' || !this.p) this.p = { x: 160, y: 160, dir: 'up', moving: false };
    this.anim = 0;
    this.terms = ARCH_FRAGS.map((f, i) => ({ f, x: 26 + i * 38, y: 52 }));
    this.keeper = { x: 64, y: 112, pal: PAL.keeper, name: 'Смотритель', dir: 'down' };
    this.console = { x: 160, y: 108 };
    Sound.play(MUSIC.archive);
  },
  blocked(x, y) {
    if (x < 10 || x > 310 || y < 62 || y > 174) return true;
    if (Math.abs(x - this.console.x) < 16 && y > this.console.y - 10 && y < this.console.y + 4) return true;
    if (Math.abs(x - this.keeper.x) < 6 && Math.abs(y - this.keeper.y) < 4) return true;
    return false;
  },
  update(dt) {
    this.t += dt;
    const p = this.p, sp = 66 * dt;
    let dx = 0, dy = 0;
    if (held('left')) dx -= 1; if (held('right')) dx += 1;
    if (held('up')) dy -= 1; if (held('down')) dy += 1;
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }
    p.moving = !!(dx || dy);
    if (dx) p.dir = dx < 0 ? 'left' : 'right'; else if (dy) p.dir = dy < 0 ? 'up' : 'down';
    if (dx && !this.blocked(p.x + dx * sp, p.y)) p.x += dx * sp;
    if (dy && !this.blocked(p.x, p.y + dy * sp)) p.y += dy * sp;
    if (p.moving) this.anim += dt * 8;

    if (tap('back') || (p.y > 172 && Math.abs(p.x - 160) < 14 && held('down'))) {
      Sound.sfx('door'); Game.go(Hub, 'resume'); return;
    }
    const list = [];
    for (const tm of this.terms) {
      const f = tm.f, locked = f.need && !Save.data.keys[f.need];
      list.push({ x: tm.x, y: 66, label: locked ? 'Закрыто: нужен ' + KEY_NAMES[f.need] + ' ключ' : '«' + f.title + '»', act: () => {
        if (locked) { Sound.sfx('deny'); return; }
        giveFrag(f.id);
        Over.push(Viewer, f.id);
      } });
    }
    list.push({ x: this.console.x, y: this.console.y + 8, label: 'Каталог фрагментов', act: () => Over.push(Catalog) });
    list.push({ x: this.keeper.x, y: this.keeper.y, label: 'Говорить: Смотритель', act: () => this.talk() });
    list.push({ x: 160, y: 174, label: 'Выйти в город', act: () => { Sound.sfx('door'); Game.go(Hub, 'resume'); } });
    let best = null, bd = 18;
    for (const it of list) { const d = Math.hypot(it.x - p.x, it.y - p.y); if (d < bd) { bd = d; best = it; } }
    this.near = best;
    if (best && tap('act')) best.act();
  },
  talk() {
    const d = Save.data, n = d.talks.keeper = (d.talks.keeper || 0) + 1;
    Save.write();
    if (n === 1) return Over.push(Dialog, 'Смотритель', ['Добро пожаловать в Архив Лэнгфорда. Я — Смотритель.', 'Каждый терминал хранит фрагмент его жизни. Стрелки листают кадры, Z включает увеличение.', 'Некоторые детали видны только вблизи. Архитектор обожал прятать мелочи.']);
    if (n === 2) return Over.push(Dialog, 'Смотритель', ['Опять ты? Хм. Он тоже приходил сюда каждую ночь и пересматривал одно и то же.']);
    if (!d.frags.h3) return Over.push(Dialog, 'Смотритель', ['Ладно, ты упрямый. Как один мой старый… знакомый.', 'Держи. Это воспоминание о том, откуда я взялся.'], () => { giveFrag('h3'); Over.push(Viewer, 'h3'); });
    return Over.push(Dialog, 'Смотритель', ['Смотри внимательно, охотник. Ответы всегда были у всех на виду.']);
  },
  draw() {
    rect(0, 0, W, H, '#100a24');
    // стена с полками
    rect(0, 0, W, 60, '#1a1236');
    for (let i = 0; i < 16; i++) {
      rect(i * 20 + 2, 4, 16, 26, '#22184a');
      for (let k = 0; k < 4; k++) rect(i * 20 + 3, 6 + k * 6, 14, 3, hash2(i, k) > 0.5 ? '#5c4a9a' : '#3a2f6d');
    }
    rect(0, 58, W, 2, '#7b5cff');
    for (let y = 62; y < H; y += 12) rect(0, y, W, 1, '#1a1236');
    for (let x = 0; x < W; x += 24) rect(x + ((x / 24) % 2) * 12, 62, 1, H, '#150e2e');
    // терминалы
    for (const tm of this.terms) {
      const f = tm.f, locked = f.need && !Save.data.keys[f.need], seen = Save.data.frags[f.id];
      rect(tm.x - 8, 34, 16, 24, '#3a2f6d');
      const scr = locked ? '#5c1020' : seen ? '#0a3a1a' : '#0a2a3a';
      rect(tm.x - 6, 37, 12, 9, scr);
      if (!locked && !seen && (this.t * 2 | 0) % 2) rect(tm.x - 4, 40, 8, 2, '#2bd9ff');
      if (seen) rect(tm.x - 4, 40, 8, 2, '#3bff6b');
      if (locked) rect(tm.x - 1, 39, 2, 4, '#ff3b5c');
      rect(tm.x - 7, 48, 14, 3, '#2a1f4d');
    }
    // пульт каталога
    const c = this.console;
    rect(c.x - 16, c.y - 12, 32, 14, '#3a2f6d'); rect(c.x - 14, c.y - 10, 28, 8, '#05030c');
    for (let i = 0; i < 5; i++) rect(c.x - 12 + i * 5, c.y - 8 + ((this.t * 4 + i) | 0) % 4, 3, 2, '#ffd35c');
    // выход
    rect(148, 176, 24, 4, '#2bd9ff');
    const ppl = [{ ...this.keeper, frame: 0 }, { ...this.p, pal: PAL.hero, frame: this.p.moving ? (this.anim | 0) : 0 }];
    ppl.sort((a, b) => a.y - b.y);
    for (const q of ppl) drawChar(q.x, q.y, q.dir, q.frame, q.pal);
  },
  ui() {
    text('АРХИВ ЛЭНГФОРДА', 160, 1, { size: 5, align: 'center', color: '#c9b8ff' });
    text('◆ ' + fragCount() + '/' + FRAGMENTS.length, 316, 1, { size: 5, align: 'right', color: '#c9b8ff' });
    this.terms.forEach(tm => text(String(tm.f.year), tm.x, 26, { size: 4, align: 'center', color: '#8a84a0' }));
    if (this.near) {
      const s = '[E] ' + this.near.label, tw = textWidth(s, 5) + 8;
      const x = clamp(this.near.x, tw / 2 + 2, W - tw / 2 - 2), y = Math.max(62, this.near.y - 28);
      panel(x - tw / 2, y, tw, 10, '#ffd35c');
      text(s, x, y + 2, { size: 5, align: 'center', color: '#ffd35c' });
    }
  },
};
