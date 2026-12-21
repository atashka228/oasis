'use strict';
// Испытание II: Отель «Полночь». Хоррор-лабиринт в темноте с фонариком.
// Разгадка: Гарри опоздал на бал к Кларе, потому что чинил баг, и так и не решился её пригласить.
// Нужно выключить его компьютер, успеть в бальный зал до 19:40 и сказать «потанцуем?».
// Тогда пол рушится, и вы танцуете вальс над бездной, а вокруг кружат мёртвые пары.

// # стена, D дверь «4» в стене, O дверь кабинета, . ковёр, , мрамор холла, L светильник,
// C часы, E лифт, Y стол с компьютером, X выход, K пропуск, f фрагмент, S тень,
// B стена бального зала, = паркет, e прибытие лифта, k Клара, P старт.
const HOTEL_MAP = [
  '#'.repeat(48),
  '#.......#.......#..........#....#......#',
  '#.K.....#.......#..........#....#......#',
  '#.......#.......#..........#....#...Y..#',
  '#....S..#.......#....S.....#....#......#',
  '#.......#...L...#..........#....#......#',
  '#..S....#.......#..........#....#......#',
  '####.#######.########..######.#####O####',
  '#.....L...........L...........L........#',
  '#......................................#',
  '####.##############..##############.####',
  '#........##########..##########........#',
  '#........##########..##########....S...#',
  '#.f......##########..##########........#',
  '#........##########..##########........#',
  '###################..###################',
  '#'.repeat(10) + ',,,,C,,,,,,,,,,,,,,,' + '#'.repeat(18),
  '#'.repeat(10) + ','.repeat(20) + '#'.repeat(18),
  '#'.repeat(10) + ',,,,,,,,,L,,,,,,,,,,' + '#'.repeat(18),
  '#'.repeat(9) + 'E' + ','.repeat(20) + '##D##D##D##D##D###',
  '#'.repeat(10) + ','.repeat(20) + '.'.repeat(17) + '#',
  '#'.repeat(10) + ','.repeat(20) + '.'.repeat(17) + '#',
  '#'.repeat(10) + ','.repeat(20) + '#'.repeat(18),
  '#'.repeat(10) + ','.repeat(20) + '#'.repeat(18),
  '#'.repeat(10) + ',,,,,,,,,P,,,,,,,,,,' + '#'.repeat(18),
  '#'.repeat(10) + ',,,,,,,,,X,,,,,,,,,,' + '#'.repeat(18),
  '#'.repeat(48),
  '#'.repeat(48),
  '#' + 'B'.repeat(38) + '#'.repeat(9),
  '#' + 'B'.repeat(38) + '#'.repeat(9),
  // бальный зал: 5 клеток в высоту, на паркете танцуют мертвецы (см. WALTZ)
  '#' + '='.repeat(38) + '#'.repeat(9),
  '#' + '='.repeat(38) + '#'.repeat(9),
  '#e' + '='.repeat(30) + 'k' + '='.repeat(6) + '#'.repeat(9),
  '#' + '='.repeat(38) + '#'.repeat(9),
  '#' + '='.repeat(38) + '#'.repeat(9),
  '#'.repeat(48),
];
const HW = 48, HH = HOTEL_MAP.length;
const H_SOLID = new Set(['#', 'C', 'E', 'Y', 'B', 'D', 'O']);
const HOTEL = {
  RUN_SECONDS: 60,                  // от выключения компьютера до 19:40
  LOOP_X: 42 * 16 + 8, LOOP_SHIFT: 96, // бесконечный коридор: незаметно отбрасывает назад
  LOOP_Y1: 20 * 16, LOOP_Y2: 22 * 16,
  PLATFORM_Y: 27 * 16,
};
// Вальс мертвецов в бальном зале: пары кружатся и качаются вверх-вниз в такт, не преследуют.
// Проход открывается то сверху, то снизу — нужно поймать ритм.
const WALTZ = {
  COLS: [7, 12, 17, 22, 27],   // где стоят пары (номер клетки по x)
  MID: 30 * 16 + 40,           // середина зала по y (по «телу», как у теней)
  AMP: 22,                     // размах качания пары вверх-вниз
  PERIOD: 3.75,                // три такта вальса
  R: 7,                        // радиус кружения партнёров
  HIT: 8,
};
// Танец с Кларой над бездной: нажимать E на «РАЗ» каждого такта.
const DANCE = { BAR: 1.25, INTRO: 2, BARS: 8, WIN: 0.2, MISSES: 3 };
const PAL_DEAD_M = { hair: '#2a2a3a', skin: '#c8d8e0', body: '#1a1a2a', legs: '#101018', visor: null };
const PAL_DEAD_W = { hair: '#a8b8c8', skin: '#c8d8e0', body: '#d8e0f0', legs: '#b0b8d0', visor: null };
const PAL_YOUNG = { hair: '#5a3a1e', skin: '#e8b48a', body: '#2a3a5c', legs: '#1a1a2a', visor: null };
const PAL_KLARA = { hair: '#7a2a10', skin: '#f0c29a', body: '#ff3b5c', legs: '#3a2030', visor: null };
const WHISPERS = ['…ты опять опоздаешь…', '…она не будет ждать вечно…', '…ещё пять минут…', '…19:40… 19:40… 19:40…', '…за дверью кто-то дышит…'];

const darkCv = document.createElement('canvas');
darkCv.width = W; darkCv.height = H;
const dctx = darkCv.getContext('2d');

const Hotel = {
  playClock: true,
  enter() { this.reset(); },
  reset() {
    this.tiles = HOTEL_MAP.map(r => r.padEnd(HW, '#').slice(0, HW).split(''));
    this.shadows = []; this.lamps = []; this.doors = [];
    for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
      const c = this.tiles[y][x], cx = x * 16 + 8, cy = y * 16 + 8;
      const floor = y >= 27 ? '=' : y >= 16 && x < 30 ? ',' : '.';
      if (c === 'P') { this.start = { x: cx, y: cy + 4 }; this.tiles[y][x] = floor; }
      if (c === 'K') { this.passPos = { x: cx, y: cy }; this.tiles[y][x] = floor; }
      if (c === 'f') { this.fragPos = { x: cx, y: cy }; this.tiles[y][x] = floor; }
      if (c === 'S') { this.shadows.push({ x: cx, y: cy, hx: cx, hy: cy, ph: hash2(x, y) * 6 }); this.tiles[y][x] = floor; }
      if (c === 'L') { this.lamps.push({ x: cx, y: cy }); this.tiles[y][x] = floor; }
      if (c === 'e') { this.arrive = { x: cx, y: cy + 4 }; this.tiles[y][x] = '='; }
      if (c === 'k') { this.klara = { x: cx, y: cy + 4 }; this.tiles[y][x] = '='; }
      if (c === 'Y') this.desk = { x: cx, y: cy };
      if (c === 'X') this.exit = { x: cx, y: cy };
      if (c === 'O') this.officeDoor = { tx: x, ty: y, x: cx, y: cy };
      if (c === 'C') this.clock = { x: cx, y: cy };
      if (c === 'E') this.elev = { x: cx, y: cy };
      if (c === 'D') this.doors.push({ x: cx, y: cy });
    }
    this.p = { x: this.start.x, y: this.start.y, dir: 'up', moving: false };
    this.anim = 0; this.t = 0; this.state = 'play'; this.shake = 0;
    this.hasPass = false; this.running = false; this.clockT = 0; this.lastTick = 0;
    this.youngAtDesk = true; this.scares = 0; this.lates = 0; this.loops = 0;
    this.waltzT = 0; this.result = null; this.fragHint = false; this.lateMsg = ''; this.wT = 0; this.wMsg = '';
    this.pause = { i: 0, items: ['Продолжить', 'Начать заново', 'Выйти в город'] };
    Sound.play(MUSIC.hotel);
    this.whisper('Отель «Полночь». Здесь всегда без одной минуты 19:40.');
  },
  // Позиции всех танцоров в момент времени t (центр «тела», как у теней).
  dancers(t) {
    const out = [], w = 2 * Math.PI / WALTZ.PERIOD;
    WALTZ.COLS.forEach((c, i) => {
      const cx = c * 16 + 8, cy = WALTZ.MID + Math.sin(w * t + i * 1.9) * WALTZ.AMP, a = w * 2 * t + i;
      out.push({ x: cx + Math.cos(a) * WALTZ.R, y: cy + Math.sin(a) * WALTZ.R * 0.6, pal: PAL_DEAD_M, a, i });
      out.push({ x: cx - Math.cos(a) * WALTZ.R, y: cy - Math.sin(a) * WALTZ.R * 0.6, pal: PAL_DEAD_W, a: a + Math.PI, i });
    });
    return out;
  },
  // Пойман танцорами: закружили и вернули к лифту. Часы идут дальше.
  spin() {
    this.state = 'spin'; this.spinT = 1.4; this.scares++;
    Sound.sfx('whisper'); this.shake = 0.3;
  },
  whisper(msg) { this.wMsg = msg; this.wT = 4; Sound.sfx('whisper'); },
  onPlatform() { return this.p.y > HOTEL.PLATFORM_Y; },
  solidAt(px, py) {
    const tx = Math.floor(px / 16), ty = Math.floor(py / 16);
    if (tx < 0 || ty < 0 || tx >= HW || ty >= HH) return true;
    return H_SOLID.has(this.tiles[ty][tx]);
  },
  blocked(x, y) { return this.solidAt(x - 3, y - 3) || this.solidAt(x + 3, y - 3) || this.solidAt(x - 3, y) || this.solidAt(x + 3, y); },
  toLobby() { this.p.x = this.start.x; this.p.y = this.start.y; this.p.dir = 'up'; },

  // ---------- события
  scare() {
    this.state = 'scare'; this.scareT = 1.2; this.scares++;
    Sound.sfx('scream'); this.shake = 0.8;
  },
  late(msg) {
    this.state = 'late'; this.lateT = 3.2; this.lates++; this.lateMsg = msg;
    Sound.play(null); Sound.sfx('deny');
  },
  startRun() {
    this.running = true; this.clockT = 0; this.lastTick = 0; this.youngAtDesk = false;
    Sound.play(MUSIC.hotelRun); Sound.sfx('alarm');
    this.whisper('Часы пошли! До 19:40 — одна минута. Лифт в холле!');
  },
  talkYoung() {
    Over.push(Dialog, 'Молодой Гарри', ['Ещё пять минут… Баг почти побеждён.', 'Клара поймёт. Она всегда понимает. Последний вальс ведь только в 19:40.'], () =>
      Over.push(Choice, 'Молодой Гарри', 'Что сделать?', ['Помочь найти баг', 'Выключить компьютер', 'Уйти'], k => {
        if (k === 0) Over.push(Dialog, '', ['Вы вдвоём ищете ошибку. Строка за строкой. Где-то в коридоре бьют часы…'], () => this.late('Баг найден. Часы бьют 19:40. ТЫ ОПОЗДАЛ.'));
        if (k === 1) Over.push(Dialog, 'Молодой Гарри', ['Эй! Что ты делаешь?!', '…', 'Подожди. Который час? Бал… Клара! Беги!'], () => this.startRun());
      }));
  },
  talkKlara() {
    Over.push(Dialog, 'Клара', ['Гарри?.. Ты всё-таки пришёл?', 'Музыка вот-вот закончится.'], () =>
      Over.push(Choice, 'Клара', 'Она смотрит на тебя и ждёт. Что ты скажешь?', ['Прости, что так поздно.', 'Потанцуем?', '(промолчать)'], k => {
        if (k === 1) Over.push(Dialog, 'Клара', ['…Я думала, ты никогда не спросишь.'], () => this.startDance());
        else this.late(k === 0 ? 'Клара грустно улыбается: «Ты опять говоришь не то». Музыка смолкает.' : 'Ты промолчал. Как и он тогда. Музыка смолкает.');
      }));
  },
  // Танец над бездной: пол рушится, мёртвые пары кружат вокруг. Часы на это время замирают.
  startDance() {
    this.state = 'dance'; this.danceT = 0; this.judged = []; this.danceMiss = 0; this.danceHit = 0; this.beatFx = 0; this.beatOk = false;
    Sound.play(MUSIC.waltzDance); Sound.sfx('slam'); this.shake = 0.6;
  },
  danceUpdate(dt) {
    this.danceT += dt;
    if (this.beatFx > 0) this.beatFx -= dt;
    const at = k => DANCE.BAR * (DANCE.INTRO + k), judge = (k, ok) => {
      this.judged[k] = ok ? 'hit' : 'miss'; this.beatFx = 0.35; this.beatOk = ok;
      if (ok) { this.danceHit++; Sound.sfx('blip'); } else { this.danceMiss++; Sound.sfx('deny'); this.shake = 0.25; }
    };
    if (tap('act')) {
      const k = Math.round(this.danceT / DANCE.BAR) - DANCE.INTRO;
      if (k >= 0 && k < DANCE.BARS && !this.judged[k]) judge(k, Math.abs(this.danceT - at(k)) <= DANCE.WIN);
    }
    for (let k = 0; k < DANCE.BARS; k++) if (!this.judged[k] && this.danceT > at(k) + DANCE.WIN) judge(k, false);
    if (this.danceMiss >= DANCE.MISSES) {
      // сбился с ритма — сорвался в бездну, снова у лифта
      this.scares++; this.state = 'play'; Sound.sfx('fall'); Sound.play(MUSIC.waltz);
      this.p.x = this.arrive.x; this.p.y = this.arrive.y; this.p.dir = 'right';
      this.whisper('Ты сбился с ритма и сорвался в бездну… Попробуй ещё раз.');
      return;
    }
    if (this.danceT > at(DANCE.BARS - 1) + DANCE.BAR) {
      this.state = 'play';
      Over.push(Dialog, 'Клара', ['Я ждала этого танца двадцать лет.', 'Спасибо. Теперь я могу уйти спокойно.'], () => this.finish());
    }
  },
  useElevator() {
    if (!this.running) return Over.push(Dialog, 'Лифт', 'Лифт не работает. Табло над дверью: «БАЛЬНЫЙ ЗАЛ · ПОСЛЕДНИЙ ВАЛЬС 19:40».');
    Sound.sfx('door');
    this.p.x = this.arrive.x; this.p.y = this.arrive.y; this.p.dir = 'right';
    Sound.play(MUSIC.waltz);
    this.whisper('Бальный зал. Мёртвые танцуют вальс. Лови ритм — Клара в конце зала.');
  },
  openOffice() {
    if (!this.hasPass) return Over.push(Dialog, 'Дверь', 'Заперто. Табличка: «Г. Лэнгфорд. НЕ БЕСПОКОИТЬ». Нужен пропуск.');
    const d = this.officeDoor;
    this.tiles[d.ty][d.tx] = '.';
    Sound.sfx('door');
    Game.toast('Пропуск подошёл. Дверь открыта');
  },
  finish() {
    this.state = 'done';
    const t = this.t;
    const score = Math.max(100, Math.round(1000 + Math.max(0, (300 - t) * 8) - this.scares * 80 - this.lates * 150));
    const res = recordResult('hotel', t, score, { scares: this.scares, lates: this.lates });
    const firstKey = giveKey('sapphire');
    if (!this.scares) giveAch('hotel_brave');
    if (!this.lates) giveAch('hotel_ontime');
    checkGolden();
    this.result = { t, score, ...res, firstKey };
    Sound.play(null);
    if (firstKey) Over.push(KeyReveal, 'sapphire');
    else Sound.sfx((res.newTime || res.newScore) ? 'record' : 'select');
  },

  // ---------- обновление
  update(dt) {
    if (this.wT > 0) this.wT -= dt;
    if (this.shake > 0) this.shake -= dt;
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
    if (this.state === 'play' && tap('back')) { this.state = 'pause'; this.pause.i = 0; return; }
    this.t += dt;
    this.waltzT += dt;
    if (this.state === 'dance') return this.danceUpdate(dt);
    if (this.state === 'spin') {
      this.spinT -= dt;
      this.p.dir = ['down', 'left', 'up', 'right'][(this.spinT * 10 | 0) % 4];
      if (this.spinT <= 0) {
        this.state = 'play';
        this.p.x = this.arrive.x; this.p.y = this.arrive.y; this.p.dir = 'right';
        this.whisper('Мертвецы закружили тебя и вернули к лифту.');
      }
      return;
    }
    if (this.state === 'scare') {
      this.scareT -= dt;
      if (this.scareT <= 0) { this.state = 'play'; this.toLobby(); }
      return;
    }
    if (this.state === 'late') {
      this.lateT -= dt;
      if (this.lateT <= 0) {
        this.state = 'play'; this.running = false; this.youngAtDesk = true;
        this.toLobby();
        Sound.play(MUSIC.hotel);
        this.whisper('Он снова за работой. И снова опоздает.');
      }
      return;
    }
    if (this.running) {
      this.clockT += dt;
      if ((this.clockT | 0) !== this.lastTick) { this.lastTick = this.clockT | 0; Sound.sfx('tick'); }
      if (this.clockT >= HOTEL.RUN_SECONDS) return this.late('19:40. Последний вальс отзвучал. ТЫ ОПОЗДАЛ.');
    }
    this.move(dt);
    const p = this.p;
    // бесконечный коридор
    if (p.y > HOTEL.LOOP_Y1 && p.y < HOTEL.LOOP_Y2 && p.x > HOTEL.LOOP_X) {
      p.x -= HOTEL.LOOP_SHIFT; this.loops++;
      if (this.loops === 3) this.whisper('Ты ходишь по кругу. Как и он.');
      if (this.loops === 7) { this.whisper('Выхода здесь нет. Только назад.'); giveAch('lost'); }
    }
    if (!this.hasPass && Math.hypot(p.x - this.passPos.x, p.y - 4 - this.passPos.y) < 10) {
      this.hasPass = true; Sound.sfx('pickup'); Game.toast('Найден пропуск сотрудника «Г. Л.»');
    }
    const fd = Math.hypot(p.x - this.fragPos.x, p.y - 4 - this.fragPos.y);
    if (!Save.data.frags.o1 && !this.fragHint && fd < 110) {
      this.fragHint = true; Sound.sfx('zoom'); this.whisper('Где-то рядом что-то мерцает…');
    }
    if (!Save.data.frags.o1 && fd < 10) {
      giveFrag('o1'); Over.push(Viewer, 'o1'); return;
    }
    if (Math.random() < dt / 25 && !this.onPlatform()) this.whisper(WHISPERS[Math.random() * WHISPERS.length | 0]);
    for (const s of this.shadows) {
      const dx = p.x - s.x, dy = p.y - 6 - s.y, d = Math.hypot(dx, dy);
      const home = Math.hypot(s.x - s.hx, s.y - s.hy);
      let tx, ty, sp;
      // тени ослаблены: радиус обнаружения 80→68, скорость погони 32/50→21/33
      s.chase = d < 68 && home < 170;
      if (s.chase) { tx = p.x; ty = p.y - 6; sp = this.running ? 33 : 21; }
      else { s.ph += dt * 0.7; tx = s.hx + Math.cos(s.ph) * 24; ty = s.hy + Math.sin(s.ph * 1.3) * 16; sp = 18; }
      const vx = tx - s.x, vy = ty - s.y, vd = Math.hypot(vx, vy) || 1, step = Math.min(vd, sp * dt);
      s.x += vx / vd * step; s.y += vy / vd * step; // тени проходят сквозь стены
      if (d < 9) { this.scare(); return; }
    }
    if (this.onPlatform() && this.running) {
      for (const d of this.dancers(this.waltzT)) if (Math.hypot(p.x - d.x, p.y - 6 - d.y) < WALTZ.HIT) { this.spin(); return; }
    }
    let best = null, bd = 22;
    for (const it of this.interactables()) {
      const d = Math.hypot(it.x - p.x, it.y - p.y);
      if (d < bd) { bd = d; best = it; }
    }
    this.near = best;
    if (best && tap('act')) best.act();
  },
  move(dt) {
    const p = this.p, sp = (this.running ? 80 : 68) * dt;
    let dx = 0, dy = 0;
    if (held('left')) dx -= 1; if (held('right')) dx += 1;
    if (held('up')) dy -= 1; if (held('down')) dy += 1;
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }
    p.moving = !!(dx || dy);
    if (dx) p.dir = dx < 0 ? 'left' : 'right'; else if (dy) p.dir = dy < 0 ? 'up' : 'down';
    if (dx && !this.blocked(p.x + dx * sp, p.y)) p.x += dx * sp;
    if (dy && !this.blocked(p.x, p.y + dy * sp)) p.y += dy * sp;
    if (p.moving) this.anim += dt * 8;
  },
  interactables() {
    const L = [];
    L.push({ x: this.clock.x, y: this.clock.y + 12, label: 'Часы', act: () => Over.push(Dialog, 'Часы', this.running ? 'Стрелки бегут! Скорее!' : 'Огромные часы застыли на 19:39. Маятник дёргается, но не может качнуться.') });
    L.push({ x: this.elev.x + 14, y: this.elev.y + 6, label: 'Лифт', act: () => this.useElevator() });
    const od = this.officeDoor;
    if (this.tiles[od.ty][od.tx] === 'O') L.push({ x: od.x, y: od.y + 16, label: 'Дверь кабинета', act: () => this.openOffice() });
    if (this.youngAtDesk) L.push({ x: this.desk.x, y: this.desk.y + 16, label: 'Говорить: молодой Гарри', act: () => this.talkYoung() });
    L.push({ x: this.exit.x, y: this.exit.y + 4, label: 'Выйти из отеля', act: () => Game.go(Hub, 'resume') });
    for (const d of this.doors) L.push({ x: d.x, y: d.y + 16, label: 'Дверь «4»', act: () => this.whisper(WHISPERS[Math.random() * WHISPERS.length | 0]) });
    if (this.onPlatform() && this.running) L.push({ x: this.klara.x, y: this.klara.y, label: 'Говорить: Клара', act: () => this.talkKlara() });
    return L;
  },

  // ---------- рисование
  cam() {
    return {
      x: Math.round(clamp(this.p.x - W / 2, 0, HW * 16 - W)),
      y: Math.round(clamp(this.p.y - H / 2, 0, HH * 16 - H)),
    };
  },
  isFloor(c) { return c === '.' || c === ',' || c === '=' || c === 'X' || c === 'Y'; },
  drawTile(c, tx, ty, sx, sy) {
    const below = this.tiles[ty + 1] && this.tiles[ty + 1][tx];
    const wall = () => {
      rect(sx, sy, 16, 16, '#3a1420');
      for (let i = 0; i < 4; i++) rect(sx + i * 4 + 1, sy, 1, 16, '#2e0f19');
      if (this.isFloor(below)) { rect(sx, sy + 12, 16, 4, '#24090f'); rect(sx, sy + 11, 16, 1, '#6a4a2a'); }
    };
    const carpet = () => {
      rect(sx, sy, 16, 16, '#3b1630');
      if ((tx + ty) & 1) rect(sx + 6, sy + 6, 4, 4, '#5c2a2a'); else rect(sx + 7, sy + 2, 2, 12, '#4a1e3a');
      rect(sx, sy, 1, 1, '#7a5a2a');
    };
    const marble = () => rect(sx, sy, 16, 16, ((tx + ty) & 1) ? '#2a2630' : '#1e1b24');
    switch (c) {
      case '#': wall(); break;
      case 'D': case 'O':
        wall();
        rect(sx + 3, sy + 2, 10, 14, '#4a2a14'); rect(sx + 4, sy + 3, 8, 12, '#5a341a');
        rect(sx + 6, sy + 5, 4, 3, '#c9a24a'); rect(sx + 10, sy + 10, 1, 1, '#ffd35c');
        if (c === 'O') rect(sx + 5, sy + 9, 6, 1, '#ff3b5c');
        break;
      case '.': carpet(); break;
      case ',': marble(); break;
      case 'X':
        marble();
        rect(sx + 2, sy + 6, 12, 6, 'rgba(123,92,255,' + (0.3 + Math.sin(this.t * 3) * 0.2) + ')');
        break;
      case 'C': {
        marble();
        const sw = Math.sin(this.t * (this.running ? 6 : 20)) * (this.running ? 2 : 0.5);
        rect(sx + 3, sy - 12, 10, 28, '#4a2a14'); rect(sx + 4, sy - 10, 8, 8, '#e8e0c8');
        rect(sx + 8, sy - 9, 1, 4, '#111'); rect(sx + 5, sy - 6, 3, 1, '#111');
        rect(sx + 7 + sw, sy + 1, 2, 8, '#c9a24a');
        break;
      }
      case 'E':
        wall();
        rect(sx + 1, sy + 1, 14, 15, '#8a6a2a'); rect(sx + 2, sy + 2, 5, 14, '#a8843a'); rect(sx + 9, sy + 2, 5, 14, '#a8843a');
        rect(sx + 4, sy + 1, 8, 1, this.running ? '#3bff6b' : '#ff2020');
        break;
      case 'Y':
        carpet();
        rect(sx - 4, sy + 4, 24, 8, '#5a3d26'); rect(sx + 4, sy - 1, 8, 6, '#c8c0a8');
        rect(sx + 5, sy, 6, 4, this.youngAtDesk ? ((this.t * 3 | 0) % 2 ? '#3bff6b' : '#2bd94b') : '#05030c');
        break;
      case 'B': {
        // стена бального зала: тяжёлые шторы и золотые канделябры
        const upper = this.tiles[ty - 1] && this.tiles[ty - 1][tx] !== 'B';
        rect(sx, sy, 16, 16, '#4a1020');
        for (let i = 0; i < 4; i++) rect(sx + i * 4 + 1, sy, 2, 16, '#3a0818');
        if (upper) { rect(sx, sy, 16, 3, '#c9a24a'); if (tx % 4 === 1) { rect(sx + 7, sy + 3, 2, 8, '#8a6a2a'); rect(sx + 5, sy + 10, 6, 2, '#c9a24a'); rect(sx + 7, sy + 1, 2, 2, (this.t * 7 + tx | 0) % 9 ? '#ffd35c' : '#ff9a3a'); } }
        else rect(sx, sy + 14, 16, 2, '#c9a24a');
        break;
      }
      case '=': {
        // паркет ёлочкой
        rect(sx, sy, 16, 16, '#3a2416');
        for (let i = 0; i < 4; i++) rect(sx + ((i + tx + ty) & 1) * 8, sy + i * 4, 8, 3, (tx + ty + i) & 1 ? '#4a2e1a' : '#43291a');
        break;
      }
      default: carpet();
    }
  },
  draw() {
    const cam = this.cam();
    if (this.state === 'scare' && this.scareT > 0.5) return this.drawScare();
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
    const x0 = Math.floor(cam.x / 16), y0 = Math.floor(cam.y / 16);
    if (this.state === 'dance') { ctx.restore(); return this.drawDance(); }
    // бальный зал — отдельное «место»: из отеля его не видно, и наоборот
    const plat = this.onPlatform(), sameRegion = ty => (ty >= 27) === plat;
    for (let ty = y0; ty <= y0 + 12 && ty < HH; ty++) for (let tx = x0; tx <= x0 + 20 && tx < HW; tx++)
      if (sameRegion(ty)) this.drawTile(this.tiles[ty][tx], tx, ty, tx * 16 - cam.x, ty * 16 - cam.y);
    // предметы
    const pp = this.passPos;
    if (!this.hasPass) { rect(pp.x - 3 - cam.x, pp.y - 2 - cam.y, 7, 5, '#e8e0c8'); rect(pp.x - 2 - cam.x, pp.y - 1 - cam.y, 2, 2, '#3b8bff'); }
    if (!Save.data.frags.o1 && !plat) drawFragGem(this.fragPos.x - cam.x, this.fragPos.y - cam.y, this.t);
    // персонажи
    const ppl = [{ ...this.p, pal: PAL.hero, frame: this.p.moving ? (this.anim | 0) : 0 }];
    if (this.youngAtDesk) ppl.push({ x: this.desk.x, y: this.desk.y - 2, dir: 'down', frame: (this.t * 6 | 0) % 2, pal: PAL_YOUNG });
    if (plat && (this.running || this.state === 'done')) ppl.push({ x: this.klara.x, y: this.klara.y, dir: 'left', frame: 0, pal: PAL_KLARA });
    ppl.sort((a, b) => a.y - b.y);
    for (const q of ppl) drawChar(q.x - cam.x, q.y - cam.y, q.dir, q.frame, q.pal);
    const shadows = this.shadows.filter(s => (s.hy >= HOTEL.PLATFORM_Y) === plat);
    // тени: силуэт виден только в свете, а глаза — всегда
    for (const s of shadows) {
      const sx = s.x - cam.x, sy = s.y - cam.y, wob = Math.sin(this.t * 5 + s.ph);
      rect(sx - 4, sy - 7 + wob, 8, 14, 'rgba(0,0,0,0.85)'); rect(sx - 3, sy - 10 + wob, 6, 4, 'rgba(0,0,0,0.85)');
    }
    this.drawDark(cam);
    // люстры: видно сам источник света и тёплый отблеск под ним
    this.lamps.forEach((l, i) => {
      const lx = l.x - cam.x, ly = l.y - cam.y;
      if (lx < -50 || lx > W + 50 || ly < -50 || ly > H + 50 || plat) return;
      if (this.lampOn[i]) {
        const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 40);
        g.addColorStop(0, 'rgba(255,190,90,0.22)'); g.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = g; ctx.fillRect(lx - 40, ly - 40, 80, 80);
      }
      rect(lx, ly - 8, 1, 4, '#3a2a1a');
      rect(lx - 3, ly - 4, 7, 2, '#6a4a2a');
      rect(lx - 2, ly - 2, 5, 2, this.lampOn[i] ? '#ffd35c' : '#3a3020');
      if (this.lampOn[i]) rect(lx - 1, ly - 2, 3, 1, '#fff6d0');
    });
    if (plat && (this.running || this.state === 'spin')) this.drawWaltz(cam);
    for (const s of shadows) {
      const sx = s.x - cam.x, sy = s.y - cam.y + Math.sin(this.t * 5 + s.ph);
      if ((this.t * 3 + s.ph | 0) % 7 === 0) continue; // моргают
      const col = s.chase ? '#ff2020' : '#8a1010';
      rect(sx - 2, sy - 9, 1, 1, col); rect(sx + 1, sy - 9, 1, 1, col);
    }
    ctx.restore();
    if (this.state === 'scare') rect(0, 0, W, H, 'rgba(0,0,0,' + clamp(1 - this.scareT / 0.5, 0, 1) + ')');
    if (this.state === 'late') rect(0, 0, W, H, 'rgba(20,0,0,0.55)');
    if (this.state === 'spin') rect(0, 0, W, H, 'rgba(120,160,220,' + (0.25 * Math.sin(this.spinT * 9) ** 2).toFixed(3) + ')');
  },
  drawDance() {
    const t = this.danceT, cx = 160, cy = 92;
    // бездна: тёмная воронка
    rect(0, 0, W, H, '#020108');
    for (let i = 0; i < 70; i++) {
      const a = hash2(i, 3) * 6.283 + t * 0.3 * (1 + hash2(i, 4)), r = ((hash2(i, 5) * 200 - t * 30) % 200 + 200) % 200;
      rect(cx + Math.cos(a) * r, cy + 30 + Math.sin(a) * r * 0.45, 1, 1, r < 40 ? '#2a2050' : '#5a4a8a');
    }
    // обломки паркета падают вниз
    for (let i = 0; i < 26; i++) {
      const fx = hash2(i, 9) * W, fall = Math.max(0, t - hash2(i, 8) * 1.2);
      const fy = 60 + hash2(i, 7) * 100 + fall * fall * 120;
      if (fy < H + 10) rect(fx, fy, 10, 6, (i & 1) ? '#4a2e1a' : '#3a2416');
    }
    // островок под вами
    const island = Math.max(26, 160 - t * 140);
    ctx.fillStyle = '#3a2416'; ctx.beginPath(); ctx.ellipse(cx, cy + 14, island, island * 0.35, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy + 14, island, island * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
    // мёртвые пары кружат над бездной
    const pairs = [];
    for (let i = 0; i < 6; i++) {
      const a = t * 0.9 + i * Math.PI / 3, px = cx + Math.cos(a) * 118, py = cy + 10 + Math.sin(a) * 52 + Math.sin(t * 2 + i) * 3;
      pairs.push({ x: px, y: py, a: t * 3 + i });
    }
    const people = [];
    for (const p of pairs) {
      people.push({ x: p.x + Math.cos(p.a) * 5, y: p.y + Math.sin(p.a) * 2, pal: PAL_DEAD_M, ghost: true, dir: Math.cos(p.a) > 0 ? 'left' : 'right' });
      people.push({ x: p.x - Math.cos(p.a) * 5, y: p.y - Math.sin(p.a) * 2, pal: PAL_DEAD_W, ghost: true, dir: Math.cos(p.a) > 0 ? 'right' : 'left' });
    }
    // вы с Кларой
    const a = t * 2 * Math.PI / (DANCE.BAR * 2);
    people.push({ x: cx + Math.cos(a) * 5, y: cy + 18 + Math.sin(a) * 2, pal: PAL.hero, dir: Math.cos(a) > 0 ? 'left' : 'right' });
    people.push({ x: cx - Math.cos(a) * 5, y: cy + 18 - Math.sin(a) * 2, pal: PAL_KLARA, dir: Math.cos(a) > 0 ? 'right' : 'left' });
    people.sort((p, q) => p.y - q.y);
    for (const q of people) {
      if (q.ghost) {
        const g = ctx.createRadialGradient(q.x, q.y - 6, 0, q.x, q.y - 6, 12);
        g.addColorStop(0, 'rgba(160,200,255,0.2)'); g.addColorStop(1, 'rgba(160,200,255,0)');
        ctx.fillStyle = g; ctx.fillRect(q.x - 12, q.y - 18, 24, 24);
        ctx.globalAlpha = 0.8;
      }
      drawChar(q.x, q.y, q.dir, (t * 2.4 | 0) % 2, q.pal);
      ctx.globalAlpha = 1;
    }
    // метроном: кольцо сжимается к «РАЗ»
    const ph = (t % DANCE.BAR) / DANCE.BAR, started = t >= DANCE.BAR * DANCE.INTRO - DANCE.BAR;
    if (started) {
      ctx.strokeStyle = 'rgba(255,211,92,' + (0.3 + ph * 0.6).toFixed(2) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy + 6, 8 + (1 - ph) * 34, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffd35c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy + 6, 8, 0, Math.PI * 2); ctx.stroke();
    }
    if (this.beatFx > 0) {
      ctx.strokeStyle = this.beatOk ? 'rgba(59,255,107,0.8)' : 'rgba(255,59,92,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy + 6, 8 + (0.35 - this.beatFx) * 60, 0, Math.PI * 2); ctx.stroke();
    }
    if (this.shake > 0) rect(0, 0, W, H, 'rgba(255,32,64,' + (this.shake * 0.15).toFixed(3) + ')');
  },
  danceUi() {
    const t = this.danceT, intro = t < DANCE.BAR * DANCE.INTRO;
    text('ВАЛЬС НАД БЕЗДНОЙ', 160, 6, { size: 8, align: 'center', color: '#c9b8ff' });
    if (intro) {
      const beat = Math.floor(t / (DANCE.BAR / 3)) % 3;
      text(t < DANCE.BAR ? 'Пол рушится!..' : ['раз', 'два', 'три'][beat] + '…', 160, 150, { size: 8, align: 'center', color: '#ffd35c' });
    } else if (this.beatFx > 0) text(this.beatOk ? 'РАЗ!' : 'мимо', 160, 150, { size: 9, align: 'center', color: this.beatOk ? '#3bff6b' : '#ff3b5c' });
    text('Жми E, когда кольцо сожмётся, — на каждое «раз»', 160, 166, { size: 5, align: 'center', color: '#8a84a0' });
    text('Такт ' + Math.min(DANCE.BARS, this.judged.filter(Boolean).length) + '/' + DANCE.BARS, 6, 20, { size: 6, color: '#ffd35c' });
    let s = ''; for (let i = 0; i < DANCE.MISSES; i++) s += i < DANCE.MISSES - this.danceMiss ? '♥' : '·';
    text('ритм ' + s, 314, 20, { size: 6, align: 'right', color: '#ff7b8b' });
  },
  drawWaltz(cam) {
    const ds = this.dancers(this.waltzT).sort((a, b) => a.y - b.y);
    for (const d of ds) {
      const x = d.x - cam.x, y = d.y - cam.y;
      if (x < -20 || x > W + 20) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 14);
      g.addColorStop(0, 'rgba(160,200,255,0.18)'); g.addColorStop(1, 'rgba(160,200,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 14, y - 14, 28, 28);
      ctx.globalAlpha = 0.85;
      const dir = Math.cos(d.a) > 0 ? 'left' : 'right'; // партнёры смотрят друг на друга
      drawChar(x, y + 6, dir, (this.waltzT * 3 + d.i | 0) % 2, d.pal);
      ctx.globalAlpha = 1;
      rect(x - 1, y - 3, 1, 1, '#0a1a2a'); rect(x + 1, y - 3, 1, 1, '#0a1a2a'); // пустые глаза
    }
  },
  drawDark(cam) {
    const p = this.p, plat = this.onPlatform();
    dctx.globalCompositeOperation = 'source-over';
    dctx.clearRect(0, 0, W, H);
    dctx.fillStyle = plat ? 'rgba(0,0,10,0.7)' : 'rgba(0,0,4,0.96)';
    dctx.fillRect(0, 0, W, H);
    dctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const g = dctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(0.6, 'rgba(0,0,0,' + a * 0.8 + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g; dctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    // фонарик чуть смещён туда, куда смотришь, и иногда мигает
    const off = { up: [0, -10], down: [0, 10], left: [-10, 0], right: [10, 0] }[p.dir];
    const flick = Math.random() < 0.015 ? 0.4 : 1;
    hole(p.x - cam.x + off[0], p.y - 6 - cam.y + off[1], 54 + Math.sin(this.t * 13) * 1.5, flick);
    this.lampOn = this.lamps.map(l => !plat && hash2(l.x, this.t * 5 | 0) > 0.1);
    this.lamps.forEach((l, i) => { if (this.lampOn[i]) hole(l.x - cam.x, l.y - cam.y, 44, 0.75); });
    if (this.youngAtDesk) hole(this.desk.x - cam.x + 8, this.desk.y - cam.y, 22, 0.6);
    // фрагмент сам светится в темноте
    if (!plat && !Save.data.frags.o1) hole(this.fragPos.x - cam.x, this.fragPos.y - cam.y, 24 + Math.sin(this.t * 4) * 4, 0.9);
    ctx.drawImage(darkCv, 0, 0);
  },
  drawScare() {
    rect(0, 0, W, H, '#000');
    const j = () => (Math.random() - 0.5) * 6;
    const x = 100 + j(), y = 20 + j();
    rect(x, y, 120, 140, '#d8d0c0'); rect(x + 10, y - 6, 100, 10, '#d8d0c0');
    rect(x + 18, y + 34, 30, 34, '#000'); rect(x + 72, y + 34, 30, 34, '#000');
    rect(x + 28, y + 46, 8, 8, '#ff2020'); rect(x + 84, y + 46, 8, 8, '#ff2020');
    rect(x + 54, y + 74, 12, 14, '#3a3030');
    rect(x + 26, y + 98, 68, 30, '#000');
    for (let i = 0; i < 8; i++) rect(x + 28 + i * 8, y + 98, 5, 7, '#e8e0c8');
    for (let i = 0; i < 20; i++) rect(0, Math.random() * H, W, 1, 'rgba(255,255,255,0.15)');
  },
  ui() {
    const cam = this.cam();
    if (this.state === 'scare' && this.scareT > 0.5) return;
    if (this.state === 'dance') return this.danceUi();
    // часы
    const secs = this.clockT | 0;
    const clockStr = this.running ? '19:39:' + String(secs).padStart(2, '0') : ((this.t * 2 | 0) % 2 ? '19:39' : '19 39');
    panel(136, 2, 48, 14, this.running ? '#ff2020' : '#7b5cff');
    text(clockStr, 160, 5, { size: 7, align: 'center', color: this.running && secs >= 45 ? '#ff3b5c' : '#e8e0c8' });
    panel(2, 2, 92, 26, '#3b8bff');
    text('ВРЕМЯ ' + fmtTime(this.t), 6, 5, { size: 6 });
    text('испуги ' + this.scares + ' · опоздания ' + this.lates, 6, 15, { size: 4.5, color: '#9fe8ff' });
    if (this.hasPass) text('▣ пропуск', 316, 5, { size: 5, align: 'right', color: '#e8e0c8' });
    if (this.near && this.state === 'play') {
      const s = '[E] ' + this.near.label, tw = textWidth(s, 5) + 8;
      const x = clamp(this.near.x - cam.x, tw / 2 + 2, W - tw / 2 - 2), y = this.near.y - cam.y - 32;
      panel(x - tw / 2, y, tw, 10, '#ffd35c');
      text(s, x, y + 2, { size: 5, align: 'center', color: '#ffd35c' });
    }
    if (this.wT > 0 && this.state === 'play') {
      vctx.globalAlpha = Math.min(1, this.wT);
      text(this.wMsg, 160, 156, { size: 6, align: 'center', color: '#ff7b8b' });
      vctx.globalAlpha = 1;
    }
    if (this.state === 'late') {
      text('19:40', 160, 50, { size: 24, align: 'center', color: '#ff2020' });
      wrapText(this.lateMsg, 260, 7).forEach((l, k) => text(l, 160, 90 + k * 10, { size: 7, align: 'center', color: '#ffd0d0' }));
      text('Он опять не успел…', 160, 120, { size: 5, align: 'center', color: '#8a84a0' });
    }
    if (this.state === 'pause') {
      panel(100, 56, 120, 60, '#7b5cff');
      text('ПАУЗА', 160, 60, { align: 'center', color: '#c9b8ff' });
      menuUi(this.pause, 160, 74, 6, 12);
    }
    if (this.state === 'done') {
      const r = this.result, d = Save.data;
      panel(40, 26, 240, 128, '#3b8bff');
      text('УСПЕЛ!', 160, 32, { size: 12, align: 'center', color: '#3bff6b' });
      if (r.firstKey) text('ПОЛУЧЕН САПФИРОВЫЙ КЛЮЧ!', 160, 52, { size: 8, align: 'center', color: KEY_COLORS.sapphire });
      text('Время: ' + fmtTime(r.t) + (r.newTime ? '   НОВЫЙ РЕКОРД!' : ''), 60, 68, { size: 7, color: r.newTime ? '#ffd35c' : '#fff' });
      text('Очки: ' + r.score + (r.newScore ? '   НОВЫЙ РЕКОРД!' : ''), 60, 80, { size: 7, color: r.newScore ? '#ffd35c' : '#fff' });
      const b = d.best.hotel;
      if (b) text('Лучшее: ' + fmtTime(b.time) + ' · ' + b.score + ' очк. · попыток: ' + b.runs, 60, 94, { size: 5, color: '#9fe8ff' });
      if (r.prev && r.newTime) text('Прошлый рекорд: ' + fmtTime(r.prev.time) + ' (−' + (r.prev.time - r.t).toFixed(2) + ' с)', 60, 104, { size: 5, color: '#8a84a0' });
      text('Испуги: ' + this.scares + ' · опоздания: ' + this.lates, 60, 114, { size: 5, color: '#8a84a0' });
      medalLine('hotel', r.t, 124);
      text('E — ещё раз · Esc — в город', 160, 138, { size: 6, align: 'center', color: '#c9c0e8' });
    }
  },
};
