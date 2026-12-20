'use strict';
// Испытание III: «Крепость» — старая игра на игровом автомате внутри игры.
// Победа в самой игре (корона в замке) ключа не даёт. Ключ — у создателя,
// чьё имя спрятано в тайной комнате. Пройти туда можно, только неся «точку, которой нет».

// Комнаты 32x20 клеток по 8 пикселей. # стена, C замок/колонна, T дерево, ~ вода,
// A алтарь, | барьер, G ворота замка, g страж, K корона, * точка, Z имя создателя.
const FORT_ROOMS = [
  { name: 'Двор', floor: '#3a6a2a', wall: '#c8b040', exits: { l: 1, r: 2 }, map: [
    '################################',
    '#........C.C.C.C..C.C.C.C......#',
    '#........CCCCCCCCCCCCCCCC......#',
    '#........CCCCCCCCCCCCCCCC......#',
    '#........CCCCCCCGGCCCCCCC......#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '................................',
    '................................',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '################################',
  ] },
  { name: 'Лес', floor: '#1e4a1e', wall: '#0e2a0e', exits: { r: 0, u: 4 }, map: [
    '###############..###############',
    '#..............................#',
    '#..TT....TT.......TT....TT.....#',
    '#..TT....TT.......TT....TT.....#',
    '#..............................#',
    '#......TT....TT.......TT.......#',
    '#......TT....TT.......TT.......#',
    '#..............................#',
    '#..TT.........g.........TT.....#',
    '#..TT...........................',
    '#...............................',
    '#.......TT.........TT..........#',
    '#.......TT.........TT..........#',
    '#..............................#',
    '#...TT.....TT.........TT.......#',
    '#...TT.....TT.........TT.......#',
    '#..............................#',
    '#.........TT.......TT..........#',
    '#..............................#',
    '################################',
  ] },
  { name: 'Болото', floor: '#4a4a22', wall: '#2a2a10', exits: { l: 0, u: 5 }, map: [
    '###############..###############',
    '#~~~~~~~~~~~~~....~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~....~~~~~~~~~~~~~#',
    '#~~~~~~~....~~....~~~....~~~~~~#',
    '#~~~~~~~....~~....~~~....~~~~~~#',
    '#~~~~~~~..........~~~....~~~~~~#',
    '#~~~~~~~~~~~~~..........~~~~~~~#',
    '#~~~~~~~~~~~~~....g.....~~~~~~~#',
    '#~~~~~~~~~~~~~....~~~~~~~~~~~~~#',
    '.................~~~~~~~~~~~~~~#',
    '.................~~~~~~~~~~~~~~#',
    '#~~~~~.....~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~.....~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#',
    '################################',
  ] },
  { name: 'Тронный зал', floor: '#4a1a3a', wall: '#c84a8a', exits: {}, map: [
    '################################',
    '#..............................#',
    '#..............................#',
    '#...CC....................CC...#',
    '#...CC.........AA.........CC...#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#...CC....................CC...#',
    '#...CC....................CC...#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '###############..###############',
  ] },
  { name: 'Лабиринт', floor: '#2a2a3a', wall: '#6a6aa0', exits: { d: 1, r: 5 }, map: [
    '################################',
    '#.............#................#',
    '#.###########.#.##############.#',
    '#.#.........#.#.#............#.#',
    '#.#.#######.#.#.#.##########.#.#',
    '#.#.#*....#...#...#........#.#.#',
    '#.#.#####.#####.###.######.#.#.#',
    '#.#.......#.........#....#.#.#.#',
    '#.#########.#######.#.##.#.#.#.#',
    '#...........#.....#...#..#.#....',
    '#.#########.#.###.#####.##.#....',
    '#.#.......#.#.#.#.......#..#.#.#',
    '#.#.#####.#.#.#.#########.##.#.#',
    '#...#...#.#...#...........#..#.#',
    '###.#.#.#.###.#############.##.#',
    '#...#.#...#...#.............#..#',
    '#.###.#####.###.############.#.#',
    '#.....#.....................#..#',
    '#.#############..############.##',
    '###############..###############',
  ] },
  { name: 'Склеп', floor: '#1a1a1a', wall: '#7a7a7a', exits: { l: 4, d: 2, r: 6 }, map: [
    '################################',
    '#..............................#',
    '#..##....##....##....##....##..#',
    '#..##....##....##....##....##..#',
    '#..............................#',
    '#..............................#',
    '#.........#########............#',
    '#.........#...K...#...........##',
    '#.........#.......#...........|#',
    '..........#.......#...........|.',
    '..........##.....##...........|.',
    '#.............g...............|#',
    '#..............................#',
    '#..##....##....##....##....##..#',
    '#..##....##....##....##....##..#',
    '#..............................#',
    '#........g.....................#',
    '#..............................#',
    '#..............................#',
    '###############..###############',
  ] },
  { name: '???', floor: '#000000', wall: '#ffffff', exits: { l: 5 }, map: [
    '################################',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............Z...............#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '...............................#',
    '...............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '#..............................#',
    '################################',
  ] },
];
const F_CELL = 8, F_W = 256, F_H = 160, F_OX = 32, F_OY = 16;
const F_SOLID = new Set(['#', 'C', 'T', '~', 'A']);
const F_START = { room: 0, x: 128, y: 120 };

const Fort = {
  playClock: true,
  enter() { this.reset(); },
  reset() {
    this.items = { crown: null, dot: null };
    this.spawns = FORT_ROOMS.map(() => []);
    FORT_ROOMS.forEach((r, ri) => r.map.forEach((row, y) => [...row].forEach((c, x) => {
      const cx = x * F_CELL + 4, cy = y * F_CELL + 4;
      if (c === 'g') this.spawns[ri].push({ x: cx, y: cy });
      if (c === 'K') this.items.crown = { room: ri, x: cx, y: cy, carried: false, fixed: false };
      if (c === '*') this.items.dot = { room: ri, x: cx, y: cy, carried: false };
      if (c === 'A' && !this.altar) this.altar = { room: ri, x: cx + 4, y: cy };
      if (c === 'Z') this.zone = { room: ri, x: cx, y: cy };
    })));
    this.p = { room: F_START.room, x: F_START.x, y: F_START.y, dir: 'up' };
    this.t = 0; this.state = 'play'; this.deaths = 0; this.crownDone = false; this.flash = 0;
    this.result = null; this.msg = ''; this.msgT = 0; this.pending = null;
    this.pause = { i: 0, items: ['Продолжить', 'Начать заново', 'Выйти в город'] };
    this.enterRoom(this.p.room);
    Sound.play(MUSIC.fort);
    this.say('Старый автомат «Крепость». Верни корону в замок.');
  },
  say(m, t = 4) { this.msg = m; this.msgT = t; },
  enterRoom(r) {
    this.p.room = r;
    this.guards = this.spawns[r].map(s => ({ x: s.x, y: s.y, hx: s.x, hy: s.y, ph: hash2(s.x, s.y) * 6 }));
  },
  tile(x, y) {
    const tx = Math.floor(x / F_CELL), ty = Math.floor(y / F_CELL);
    const row = FORT_ROOMS[this.p.room].map[ty];
    return row && row[tx] || '.';
  },
  barrierOpen() { return this.items.dot.room === 5; },
  solid(x, y) {
    const c = this.tile(x, y);
    return F_SOLID.has(c) || (c === '|' && !this.barrierOpen());
  },
  blocked(x, y) { return this.solid(x - 2, y - 2) || this.solid(x + 1.9, y - 2) || this.solid(x - 2, y + 1.9) || this.solid(x + 1.9, y + 1.9); },
  carried() { for (const k in this.items) if (this.items[k].carried) return this.items[k]; return null; },
  die() {
    this.state = 'dead'; this.deadT = 1; this.deaths++; this.flash = 0.3;
    const it = this.carried(); if (it) it.carried = false;
    Sound.sfx('crash');
  },
  finish() {
    this.state = 'done';
    const t = this.t;
    const score = Math.max(100, Math.round(1000 + Math.max(0, (240 - t) * 6) + (this.crownDone ? 300 : 0) - this.deaths * 80));
    const res = recordResult('fort', t, score, { deaths: this.deaths, crown: this.crownDone });
    const firstKey = giveKey('diamond');
    if (!this.deaths) giveAch('fort_flawless');
    if (this.crownDone) giveAch('fort_crown');
    checkGolden();
    this.result = { t, score, ...res, firstKey };
    Sound.play(null);
    if (firstKey) Over.push(KeyReveal, 'diamond', () => Game.go(Finale));
    else Sound.sfx((res.newTime || res.newScore) ? 'record' : 'select');
  },

  update(dt) {
    if (this.msgT > 0) this.msgT -= dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.state === 'pause') {
      const k = menuUpdate(this.pause);
      if (tap('back') || k === 0) this.state = 'play';
      if (k === 1) this.reset();
      if (k === 2) Game.go(Hub, 'resume');
      return;
    }
    if (this.state === 'done') {
      if (tap('act')) this.reset();
      if (tap('back')) Game.go(Hub, 'resume');
      return;
    }
    if (tap('back')) { this.state = 'pause'; this.pause.i = 0; return; }
    this.t += dt;
    if (this.state === 'dead') {
      this.deadT -= dt;
      if (this.deadT <= 0) { this.state = 'play'; this.p.x = F_START.x; this.p.y = F_START.y; this.enterRoom(F_START.room); }
      return;
    }
    if (this.pending && (this.pending.t -= dt) <= 0) { this.say(this.pending.m, 6); this.pending = null; }
    const p = this.p, sp = 62 * dt;
    let dx = 0, dy = 0;
    if (held('left')) dx -= 1; if (held('right')) dx += 1;
    if (held('up')) dy -= 1; if (held('down')) dy += 1;
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }
    if (dx) p.dir = dx < 0 ? 'left' : 'right'; else if (dy) p.dir = dy < 0 ? 'up' : 'down';
    if (dx && !this.blocked(p.x + dx * sp, p.y)) p.x += dx * sp;
    if (dy && !this.blocked(p.x, p.y + dy * sp)) p.y += dy * sp;
    this.moveRooms();
    const it = this.carried();
    if (it) { it.room = p.room; it.x = p.x + (p.dir === 'left' ? -6 : 6); it.y = p.y; }
    // взять / положить
    this.near = null;
    if (!it) for (const k in this.items) {
      const o = this.items[k];
      if (o.room === p.room && !o.fixed && Math.hypot(o.x - p.x, o.y - p.y) < 8) this.near = k;
    }
    if (tap('act')) {
      if (it) { it.carried = false; Sound.sfx('bump'); }
      else if (this.near) { this.items[this.near].carried = true; Sound.sfx('pickup'); if (this.near === 'dot') this.say('Ты держишь… точку? Её почти не видно.'); }
    }
    // корона в тронном зале
    const cr = this.items.crown;
    if (!this.crownDone && cr.room === this.altar.room && Math.hypot(cr.x - this.altar.x, cr.y - this.altar.y) < 18) {
      this.crownDone = true; cr.carried = false; cr.fixed = true; cr.x = this.altar.x; cr.y = this.altar.y - 8;
      this.flash = 1.2; Sound.sfx('record');
      this.say('КОРОНА НА МЕСТЕ. ИГРА ПРОЙДЕНА!', 3);
      this.pending = { t: 3.2, m: '…но ключа нет. На корпусе нацарапано: «ищи точку, которой нет».' };
    }
    if (p.room === this.zone.room && Math.hypot(p.x - this.zone.x, p.y - this.zone.y) < 10) return this.finish();
    // стражи проходят сквозь стены и медленно идут к тебе
    for (const g of this.guards) {
      const vx = p.x - g.x, vy = p.y - g.y, d = Math.hypot(vx, vy) || 1;
      const gs = (it === cr ? 34 : 26) * dt;
      g.x += vx / d * gs; g.y += vy / d * gs;
      if (d < 5) return this.die();
    }
  },
  moveRooms() {
    const p = this.p, ex = FORT_ROOMS[p.room].exits;
    if (this.tile(p.x, p.y) === 'G') { Sound.sfx('door'); p.x = 128; p.y = 150; this.enterRoom(3); return; }
    if (p.room === 3 && p.y > F_H - 1) { Sound.sfx('door'); p.x = 136; p.y = 44; this.enterRoom(0); return; }
    const go = (r, x, y) => { p.x = x; p.y = y; this.enterRoom(r); if (r === 6) { Sound.sfx('secret'); this.say('Сквозь стену?! Такого в игре быть не должно…'); } };
    if (p.x < 1 && ex.l !== undefined) go(ex.l, F_W - 3, p.y);
    else if (p.x > F_W - 1 && ex.r !== undefined) go(ex.r, 3, p.y);
    else if (p.y < 1 && ex.u !== undefined) go(ex.u, p.x, F_H - 3);
    else if (p.y > F_H - 1 && ex.d !== undefined) go(ex.d, p.x, 3);
    p.x = clamp(p.x, 0, F_W); p.y = clamp(p.y, 0, F_H);
  },

  // ---------- рисование
  draw() {
    rect(0, 0, W, H, '#0a0612');
    // корпус автомата
    rect(F_OX - 8, F_OY - 6, F_W + 16, F_H + 12, '#2a1a40');
    rect(F_OX - 6, F_OY - 4, F_W + 12, F_H + 8, '#140c22');
    const room = FORT_ROOMS[this.p.room], r = this.p.room;
    const rainbow = i => 'hsl(' + ((this.t * 120 + i * 40) % 360) + ',90%,60%)';
    const wallCol = r === 6 ? rainbow(0) : room.wall;
    ctx.save();
    ctx.beginPath(); ctx.rect(F_OX, F_OY, F_W, F_H); ctx.clip();
    rect(F_OX, F_OY, F_W, F_H, this.flash > 0 && this.state !== 'dead' ? rainbow(3) : room.floor);
    room.map.forEach((row, y) => [...row].forEach((c, x) => {
      const sx = F_OX + x * F_CELL, sy = F_OY + y * F_CELL;
      if (c === '#') rect(sx, sy, 8, 8, wallCol);
      else if (c === 'C') { rect(sx, sy, 8, 8, '#d8d8d8'); rect(sx, sy + 7, 8, 1, '#a0a0a0'); }
      else if (c === 'T') { rect(sx, sy, 8, 8, '#3a8a2a'); rect(sx + 3, sy + 5, 2, 3, '#5a3a1a'); }
      else if (c === '~') rect(sx, sy, 8, 8, (x + y + (this.t * 2 | 0)) % 4 ? '#1a3a6a' : '#22468a');
      else if (c === 'A') rect(sx, sy, 8, 8, '#ffd35c');
      else if (c === 'G') rect(sx, sy, 8, 8, '#05030c');
      else if (c === '|' ) {
        if (!this.barrierOpen()) rect(sx, sy, 8, 8, rainbow(y));
        else if ((this.t * 10 + y | 0) % 3 === 0) rect(sx, sy, 8, 8, rainbow(y));
      }
    }));
    // предметы
    for (const k in this.items) {
      const o = this.items[k];
      if (o.room !== r) continue;
      const x = F_OX + o.x, y = F_OY + o.y;
      if (k === 'crown') {
        rect(x - 3, y - 1, 7, 3, '#ffd35c'); rect(x - 3, y - 3, 1, 2, '#ffd35c'); rect(x, y - 3, 1, 2, '#ffd35c'); rect(x + 3, y - 3, 1, 2, '#ffd35c');
        rect(x, y, 1, 1, '#ff3b5c');
      } else rect(x, y, 1, 1, '#34344c'); // «точка, которой нет» — почти цвета пола
    }
    // стражи
    for (const g of this.guards) {
      const x = F_OX + g.x, y = F_OY + g.y, f = (this.t * 6 | 0) % 2;
      rect(x - 3, y - 4, 6, 7, '#e83a3a'); rect(x - 3, y + 3, 2, 1 + f, '#e83a3a'); rect(x + 1, y + 3, 2, 2 - f, '#e83a3a');
      rect(x - 2, y - 2, 1, 1, '#fff'); rect(x + 1, y - 2, 1, 1, '#fff');
    }
    // игрок — квадратик, как и положено в старой игре
    if (this.state !== 'dead' || (this.t * 12 | 0) % 2) {
      const x = F_OX + this.p.x, y = F_OY + this.p.y;
      rect(x - 2, y - 2, 4, 4, r === 6 ? '#ffffff' : '#ffd35c');
    }
    // развёртка ЭЛТ
    for (let y = 0; y < F_H; y += 2) rect(F_OX, F_OY + y, F_W, 1, 'rgba(0,0,0,0.18)');
    ctx.restore();
  },
  ui() {
    const room = FORT_ROOMS[this.p.room];
    const hue = (this.t * 60) % 360;
    text('КРЕПОСТЬ', 160, 3, { size: 7, align: 'center', color: 'hsl(' + hue + ',90%,65%)' });
    text('ВРЕМЯ ' + fmtTime(this.t), 4, 3, { size: 5 });
    text(room.name + ' · смерти ' + this.deaths, 316, 3, { size: 5, align: 'right', color: '#9fe8ff' });
    if (this.p.room === 6) {
      const s = 'СОЗДАТЕЛЬ: ГАРРИ ЛЭНГФОРД';
      [...s].forEach((ch, i) => text(ch, 160 - s.length * 3 + i * 6 + 3, 60 + Math.sin(this.t * 4 + i * 0.5) * 2, { size: 7, align: 'center', color: 'hsl(' + ((this.t * 120 + i * 20) % 360) + ',90%,65%)' }));
      text('прикоснись к имени', 160, 126, { size: 5, align: 'center', color: '#8a84a0' });
    }
    if (this.near && this.state === 'play') text('[E] Взять', F_OX + this.p.x, F_OY + this.p.y - 14, { size: 5, align: 'center', color: '#ffd35c' });
    else if (this.carried() && this.state === 'play') text('[E] Положить', F_OX + this.p.x, F_OY + this.p.y - 14, { size: 5, align: 'center', color: '#8a84a0' });
    if (this.msgT > 0 && this.state === 'play') {
      vctx.globalAlpha = Math.min(1, this.msgT);
      wrapText(this.msg, 240, 6).forEach((l, k) => text(l, 160, 150 + k * 8, { size: 6, align: 'center', color: '#ffffff', shadow: true }));
      vctx.globalAlpha = 1;
    }
    if (this.state === 'dead') text('СЪЕДЕН!', 160, 80, { size: 14, align: 'center', color: '#e83a3a' });
    if (this.state === 'pause') {
      panel(100, 56, 120, 60, '#7b5cff');
      text('ПАУЗА', 160, 60, { align: 'center', color: '#c9b8ff' });
      menuUi(this.pause, 160, 74, 6, 12);
    }
    if (this.state === 'done' && !Over.stack.length) {
      const r = this.result, b = Save.data.best.fort;
      panel(40, 26, 240, 128, '#c9f0ff');
      text('ИМЯ НАЙДЕНО!', 160, 32, { size: 12, align: 'center', color: '#c9f0ff' });
      text('Время: ' + fmtTime(r.t) + (r.newTime ? '   НОВЫЙ РЕКОРД!' : ''), 60, 60, { size: 7, color: r.newTime ? '#ffd35c' : '#fff' });
      text('Очки: ' + r.score + (r.newScore ? '   НОВЫЙ РЕКОРД!' : ''), 60, 72, { size: 7, color: r.newScore ? '#ffd35c' : '#fff' });
      if (b) text('Лучшее: ' + fmtTime(b.time) + ' · ' + b.score + ' очк. · попыток: ' + b.runs, 60, 86, { size: 5, color: '#9fe8ff' });
      if (r.prev && r.newTime) text('Прошлый рекорд: ' + fmtTime(r.prev.time) + ' (−' + (r.prev.time - r.t).toFixed(2) + ' с)', 60, 96, { size: 5, color: '#8a84a0' });
      text('Смерти: ' + this.deaths + ' · корона: ' + (this.crownDone ? 'возвращена (+300)' : 'нет'), 60, 106, { size: 5, color: '#8a84a0' });
      medalLine('fort', r.t, 118);
      text('E — ещё раз · Esc — в город', 160, 138, { size: 6, align: 'center', color: '#c9c0e8' });
    }
  },
};
