'use strict';
// Хаб — неоновый город НЕКСУСА. Тайл 16x16.

const T = 16;
// # стена, x фальшивая стена (проходима), ~ поток данных, = невидимый мост,
// . улица, , площадь, T фонарь, A вход в Архив, B табло, 1/2/3 порталы,
// h тайник с фрагментом, P старт, I/O NPC, M игровой автомат «Звездопад».
const HUB_MAP = [
  '#'.repeat(40),
  '#' + '~'.repeat(38) + '#',
  '#~~................#########.........~~#',
  '#~...T.............#########.....T....~#',
  '#~.................####A####..........~#',
  '#~...,,,,,..........,,,,,,,.....,,,,,.~#',
  '#~...,,1,,....T.....,,,,,,,.....,,2,,.~#',
  '#~...,,,,,..........,,,,,,,.....,,,,,.~#',
  '#~..................,,,,,,,...........~#',
  '#~...######.........,,,B,,,.....T.....~#',
  '#~...#....#.........,,,P,,,...........~#',
  '#~...#.h..#.......I.,,,,,,,..O..M.....~#',
  '#~...##x###.........,,,,,,,...........~#',
  '#~..........T.......,,,,,,,......####.~#',
  '#~..................,,,,,,,......####.~#',
  '#~...T..............,,,,,,,...........~#',
  '#~..................,,,3,,,......T....~#',
  '#~~.................,,,,,,,...........~#',
  '#' + '~'.repeat(34) + '=~~~#',
  '#' + '~'.repeat(34) + '=~~~#',
  '#' + '~'.repeat(33) + '...~~#',
  '#' + '~'.repeat(33) + '.h.~~#',
  '#' + '~'.repeat(38) + '#',
  '#'.repeat(40),
];
const MAP_W = 40, MAP_H = HUB_MAP.length;
const SOLID = new Set(['#', '~', 'T', 'A', 'B', 'M']);

const Hub = {
  playClock: true,
  built: false,
  build() {
    this.tiles = HUB_MAP.map(r => r.padEnd(MAP_W, '~').slice(0, MAP_W).split(''));
    this.objs = []; this.hides = [];
    let hideN = 0;
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const c = this.tiles[y][x], cx = x * T + 8, cy = y * T + 8;
      if (c === 'P') { this.start = { x: cx, y: cy + 4 }; this.tiles[y][x] = ','; }
      if (c === 'I') { this.npcIskra = { x: cx, y: cy + 4, pal: PAL.iskra, name: 'Ск4рлет', dir: 'down' }; this.tiles[y][x] = '.'; }
      if (c === 'O') { this.npcOld = { x: cx, y: cy + 4, pal: PAL.old, name: 'Дед Пиксель', dir: 'down' }; this.tiles[y][x] = '.'; }
      if (c === 'h') { this.hides.push({ x: cx, y: cy, id: ['h1', 'h2'][hideN++] }); this.tiles[y][x] = '.'; }
      if (c >= '1' && c <= '3') this.objs.push({ kind: 'portal', n: +c, x: cx, y: cy + 4 });
      if (c === 'A') this.objs.push({ kind: 'archive', x: cx, y: cy + 10 });
      if (c === 'B') this.objs.push({ kind: 'board', x: cx, y: cy + 10 });
      if (c === 'M') this.objs.push({ kind: 'arcade', x: cx, y: cy + 12 });
    }
    this.helio = { x: 4 * T, y: 8 * T + 10, pal: PAL.helio, name: 'Ноксер-7', dir: 'right', vx: 22 };
    this.built = true;
  },
  enter(mode) {
    if (!this.built) this.build();
    this.t = 0; this.anim = 0;
    if (mode !== 'resume' || !this.p) {
      const s = Save.data.hub || this.start;
      this.p = { x: s.x, y: s.y, dir: 'down', moving: false };
    }
    this.cut = null;
    Sound.play(MUSIC.hub);
    this.storyCheck();
  },
  // Сюжетные события по возвращении в город: сцены реальности и угрозы Крейна.
  storyCheck() {
    const d = Save.data, s = d.story;
    if (d.run) return;
    const once = (flag, fn) => { s[flag] = Date.now(); Save.write(); fn(); return true; };
    if (d.keys.ruby && !s.real1) return once('real1', () => Game.go(Reality, 1));
    if (d.keys.ruby && !s.krane1) return once('krane1', () => Over.push(Dialog, 'Виктор Крейн · голограмма NOX', KRANE.first));
    if (d.keys.sapphire && !s.real2) return once('real2', () => Game.go(Reality, 2));
    if (d.keys.sapphire && !s.krane2) return once('krane2', () => Over.push(Dialog, 'Виктор Крейн · голограмма NOX', KRANE.second));
  },
  shieldUp() { return Save.data.keys.sapphire && !Save.data.story.shieldDown; },
  leave(scene, ...a) { Save.data.hub = { x: Math.round(this.p.x), y: Math.round(this.p.y) }; Save.write(); Game.go(scene, ...a); },
  solidAt(px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
    return SOLID.has(this.tiles[ty][tx]);
  },
  blocked(x, y) {
    return this.solidAt(x - 3, y - 3) || this.solidAt(x + 3, y - 3) || this.solidAt(x - 3, y) || this.solidAt(x + 3, y);
  },
  npcs() { return Save.data.story.shieldDown ? [this.npcIskra, this.npcOld] : [this.npcIskra, this.npcOld, this.helio]; },
  interactables() {
    const list = [];
    for (const o of this.objs) {
      if (o.kind === 'archive') list.push({ x: o.x, y: o.y, label: 'Войти в Архив', act: () => { Sound.sfx('door'); this.leave(Archive); } });
      if (o.kind === 'board') list.push({ x: o.x, y: o.y, label: 'Табло рекордов', act: () => this.leave(Records, Hub) });
      if (o.kind === 'portal') list.push({ x: o.x, y: o.y, label: o.n === 3 && this.shieldUp() ? 'Купол NOX' : ['', 'Гонка Колосса', 'Отель «Полночь»', 'Крепость'][o.n], act: () => this.enterPortal(o.n) });
      if (o.kind === 'arcade') list.push({ x: o.x, y: o.y, label: 'Автомат «Звездопад»', act: () => { Sound.sfx('door'); this.leave(Arcade); } });
    }
    for (const n of this.npcs()) list.push({ x: n.x, y: n.y, label: 'Говорить: ' + n.name, act: () => this.talk(n) });
    return list;
  },
  enterPortal(n) {
    const d = Save.data, riddle = RIDDLES[n].join('\n');
    const need = n === 1 ? null : n === 2 ? 'ruby' : 'sapphire';
    if (need && !d.keys[need]) {
      Sound.sfx('deny');
      Over.push(Dialog, 'Надпись на вратах', [riddle, 'Врата заперты. Нужен ' + KEY_NAMES[need] + ' ключ.']);
      return;
    }
    if (n === 3 && this.shieldUp()) {
      Sound.sfx('deny');
      Over.push(Dialog, 'Купол NOX', ['Врата накрыты гудящим куполом. На табличке: «Собственность NOX Industries. Посторонним вход воспрещён».', 'Сквозь купол не пробиться. Может, Ск4рлет что-нибудь придумает?']);
      return;
    }
    // загадку врат показываем при первом входе
    if (!d.story['riddle' + n]) {
      d.story['riddle' + n] = 1; Save.write();
      Over.push(Dialog, 'Надпись на вратах', riddle, () => this.enterPortal(n));
      return;
    }
    Sound.sfx('door');
    if (n === 1) return this.leave(Race);
    if (n === 2) return this.leave(Hotel);
    if (!Save.data.keys.diamond) return this.leave(Fort);
    Over.push(Choice, 'Врата', 'Куда идти?', ['Крепость', 'Зал Наследия'], k => this.leave(k ? Finale : Fort));
  },
  talk(n) {
    const d = Save.data, cnt = d.talks[n.name] = (d.talks[n.name] || 0) + 1;
    Save.write();
    const p = this.p;
    n.dir = Math.abs(p.x - n.x) > Math.abs(p.y - n.y) ? (p.x < n.x ? 'left' : 'right') : (p.y < n.y ? 'up' : 'down');
    if (n === this.npcIskra) return this.talkSkarlet(n, cnt);
    if (n === this.npcOld) return this.talkOld(n, cnt);
    if (d.story.krane2) return Over.push(Dialog, n.name, ['Третьи врата закрыты по распоряжению NOX Industries.', 'Проход только для сотрудников. Отойдите от купола, гражданин.']);
    return Over.push(Dialog, n.name, ['Гражданин! Корпорация NOX Industries предлагает вам выгодный контракт.', 'Передайте нам права на найденные ключи — и получите пожизненную премиум-подписку!', '…Отказ зафиксирован. Мы ещё встретимся.']);
  },
  talkSkarlet(n, cnt) {
    const d = Save.data, s = d.story;
    const say = lines => Over.push(Dialog, n.name, lines);
    if (d.ending.finale) return say(['Ну что, владелец НЕКСУСА? Не забывай иногда выходить на улицу.', 'Со мной, например. Я знаю одно кафе с настоящими блинами.']);
    if (d.keys.diamond) return say(['Алмаз! Ты сделал это. Иди к третьим вратам — там Зал Наследия.', 'Что бы тебе там ни предложили… помни, ради чего всё это.']);
    if (s.shieldDown) return say(['Я начала с нуля: первый уровень, пустой инвентарь. Зато купола больше нет!', 'Иди в «Крепость». Покажи им, что Наследие не продаётся.']);
    if (d.keys.sapphire) {
      const lines = d.token
        ? ['Жетон у тебя? Отлично. Значит, рискнём.', 'Учти: меня Обнулитель сотрёт. Но лучше я, чем ты.']
        : ['Купол над третьими вратами питает генератор NOX. Я могу его вырубить.', 'Но Крейн только этого и ждёт: у него Обнулитель. Один взрыв — и все вокруг начнут с нуля.', 'Тебе нужна лишняя жизнь. У Деда Пикселя стоит автомат «Звездопад». Пройди его без единой ошибки — получишь жетон.'];
      return Over.push(Dialog, n.name, lines, () =>
        Over.push(Choice, n.name, 'Вырубить генератор купола?' + (d.token ? '' : ' (жетона нет!)'), ['Вырубай!', 'Подожди, я ещё не готов'], k => { if (k === 0) this.startNullifier(); }, 1));
    }
    if (d.keys.ruby) return say(['Рубиновый ключ! Ты первый в таблице всего НЕКСУСА!', 'Про второе испытание: Архитектор всю жизнь жалел об одном вечере. Поищи в Архиве воспоминание «Бал».', 'И осторожнее: NOX уже знает твой ник.']);
    if (d.stats.wrecks >= 2) return say(['Опять Колосс? Ха. Он разбил всех, кто пробовал.', 'Архитектор говорил: «Смотри туда, куда никто не смотрит». Может, Архив подскажет?']);
    if (cnt === 1) return say(['Привет, новичок! Я Ск4рлет. Мы все ищем Наследие Архитектора.', 'Первые врата — Гонка Колосса. Портал слева. До финиша ещё никто не доехал.', 'Загляни в Архив наверху. Лэнгфорд оставил там свои воспоминания.']);
    return say('Порталы, Архив, табло рекордов… Тут всё, что нужно охотнику. Удачи!');
  },
  talkOld(n, cnt) {
    const d = Save.data;
    if (d.ending.finale && fragCount() === FRAGMENTS.length) {
      if (!d.ending.epilogue) return Over.push(Dialog, n.name, ['Ты собрал всю его жизнь. Каждый кадр.', 'Пойдём со мной. Я давно хотел тебе кое-что рассказать.'], () => this.leave(Finale, 'epilogue'));
      return Over.push(Dialog, n.name, ['Обед был отличный. Заходи ещё, охотник.']);
    }
    if (d.ending.finale) return Over.push(Dialog, n.name, ['Прошёл, значит? Молодец. Но его жизнь собрана не целиком: ' + fragCount() + ' из ' + FRAGMENTS.length + '.', 'Найди всё — и приходи ко мне. Расскажу кое-что.']);
    if (d.keys.sapphire && !d.token && !d.story.shieldDown) return Over.push(Dialog, n.name, ['Нужна лишняя жизнь? Мой «Звездопад» рядом. Лови звёзды, не трогай вирусы.', 'Ни одной ошибки — и жетон твой.']);
    const sets = [
      ['В моё время игры записывали на кассеты, внучок.', 'Гарри, кстати, до сих пор должен мне обед. Двадцать лет обещал.'],
      ['Видишь старый склад слева? Одна из его стен — ненастоящая. Лэнгфорд любил такие шутки.'],
      ['На юго-востоке поток данных иногда мерцает. Говорят, там есть мост, которого не видно.'],
      ['Видишь мой автомат «Звездопад»? Кто пройдёт его без единой ошибки, получит жетон — лишнюю жизнь.', 'Гарри однажды сказал: «Лишняя жизнь всегда пригодится». Он редко ошибался.'],
      ['Мы начинали в гараже. Один паял, другой писал код. Хорошее было время… Эх, о чём это я.'],
    ];
    return Over.push(Dialog, n.name, sets[(cnt - 1) % sets.length]);
  },
  update(dt) {
    this.t += dt;
    if (this.cut) return this.cutUpdate(dt);
    const p = this.p, sp = 72 * dt;
    let dx = 0, dy = 0;
    if (held('left')) dx -= 1; if (held('right')) dx += 1;
    if (held('up')) dy -= 1; if (held('down')) dy += 1;
    if (dx && dy) { dx *= 0.707; dy *= 0.707; }
    p.moving = !!(dx || dy);
    if (dx) p.dir = dx < 0 ? 'left' : 'right';
    else if (dy) p.dir = dy < 0 ? 'up' : 'down';
    if (dx && !this.blocked(p.x + dx * sp, p.y)) p.x += dx * sp;
    if (dy && !this.blocked(p.x, p.y + dy * sp)) p.y += dy * sp;
    if (p.moving) this.anim += dt * 8;

    // патруль Ноксера
    const h = this.helio;
    h.x += h.vx * dt;
    if (h.x > 12 * T) { h.vx = -Math.abs(h.vx); h.dir = 'left'; }
    if (h.x < 3 * T) { h.vx = Math.abs(h.vx); h.dir = 'right'; }

    // тайники
    for (const hd of this.hides) {
      if (!Save.data.frags[hd.id] && Math.hypot(p.x - hd.x, p.y - 4 - hd.y) < 10) {
        giveFrag(hd.id);
        Over.push(Viewer, hd.id);
        return;
      }
    }

    // взаимодействие
    let best = null, bd = 20;
    for (const it of this.interactables()) {
      const d = Math.hypot(it.x - p.x, it.y - p.y);
      if (d < bd) { bd = d; best = it; }
    }
    this.near = best;
    if (best && tap('act')) best.act();
    if (tap('back')) this.pauseMenu();
  },
  pauseMenu() {
    Over.push(Choice, 'Пауза', '', ['Продолжить', 'Табло рекордов', 'Загадки врат', 'Главное меню'], k => {
      if (k === 1) this.leave(Records, Hub);
      if (k === 2) Over.push(Dialog, 'Загадки врат', [1, 2, 3].map(n => ['I', 'II', 'III'][n - 1] + ': ' + RIDDLES[n].join('\n')));
      if (k === 3) this.leave(Title);
    }, 0);
  },
  // Обнулитель: купол падает, Крейн взрывает бомбу, жетон спасает игрока.
  startNullifier() {
    this.cut = { phase: 'collapse', t: 0, portal: this.objs.find(o => o.kind === 'portal' && o.n === 3) };
    Sound.play(MUSIC.danger); Sound.sfx('alarm');
  },
  cutUpdate(dt) {
    const c = this.cut;
    c.t += dt;
    if (c.phase === 'collapse' && c.t > 1.6) {
      c.phase = 'wait'; Sound.sfx('slam');
      Over.push(Dialog, 'Виктор Крейн · голограмма NOX', KRANE.detonate, () => { c.phase = 'blast'; c.t = 0; Sound.sfx('mine'); Sound.sfx('scream'); });
    }
    if (c.phase === 'blast' && c.t > 2) { c.phase = 'white'; c.t = 0; Sound.play(null); }
    if (c.phase === 'white' && c.t > 1.8) {
      const d = Save.data;
      if (!d.token) {
        // без лишней жизни Обнулитель выкидывает к началу, купол остаётся
        this.cut = null; d.hub = null; Save.write();
        this.p = { x: this.start.x, y: this.start.y, dir: 'down', moving: false };
        Sound.play(MUSIC.hub);
        Over.push(Dialog, '', ['Ты обнулён. Тебя выбросило к началу города.', 'Над третьими вратами снова гудит купол. Без лишней жизни Обнулитель не пережить: нужен жетон из «Звездопада».']);
        return;
      }
      c.phase = 'revive'; c.t = 0;
      d.story.shieldDown = Date.now(); d.token = false; Save.write();
      Sound.sfx('key');
    }
    if (c.phase === 'revive' && c.t > 1.4) {
      c.phase = 'wait';
      Over.push(Dialog, '', ['Все вокруг исчезли: Ск4рлет, Ноксер-7, наёмники NOX — обнулены.', 'А ты стоишь на месте. Жетон в кармане рассыпался искрами: лишняя жизнь сработала.'], () =>
        Over.push(Dialog, 'Виктор Крейн · голограмма NOX', KRANE.after, () => { this.cut = null; Sound.play(MUSIC.hub); }));
    }
  },
  cam() {
    return {
      x: Math.round(clamp(this.p.x - W / 2, 0, MAP_W * T - W)),
      y: Math.round(clamp(this.p.y - H / 2, 0, MAP_H * T - H)),
    };
  },
  drawTile(c, tx, ty, sx, sy) {
    const t = this.t;
    const floor = (col, line) => { rect(sx, sy, T, T, col); rect(sx, sy, T, 1, line); rect(sx, sy, 1, T, line); };
    switch (c) {
      case '.': floor('#120c26', '#1b1438'); break;
      case ',': floor('#1a1236', '#241a4a'); rect(sx + 7, sy + 7, 2, 2, '#2e2260'); break;
      case '#': case 'x': {
        rect(sx, sy, T, T, '#2a1f4d');
        const below = this.tiles[ty + 1] && this.tiles[ty + 1][tx];
        if (below !== '#' && below !== 'x' && below !== 'A') rect(sx, sy + 13, T, 3, '#1a1236');
        for (let wy = 0; wy < 2; wy++) for (let wx = 0; wx < 2; wx++) {
          const hv = hash2(tx * 2 + wx, ty * 2 + wy);
          const lit = hv > 0.45 ? (hv > 0.8 ? '#5ce1ff' : '#ffd35c') : '#1d1540';
          rect(sx + 3 + wx * 7, sy + 2 + wy * 6, 3, 3, lit);
        }
        if (c === 'x') rect(sx + 12, sy + 9, 1, 2, '#3a2f6d'); // крошечная трещина
        break;
      }
      case '~': case '=': {
        rect(sx, sy, T, T, '#05030c');
        const k = (t * 3 + hash2(tx, ty) * 10) | 0;
        rect(sx + (hash2(tx, k) * 14), sy + (hash2(k, ty) * 14), 1, 1, '#3a2f6d');
        if (c === '=' && (t * 1.7 + tx) % 3 < 0.35) rect(sx + 2, sy + 7, 12, 1, '#2bd9ff');
        break;
      }
      case 'T':
        floor('#120c26', '#1b1438');
        rect(sx + 7, sy + 2, 2, 13, '#3a3456');
        rect(sx + 5, sy, 6, 3, (t * 2 + tx | 0) % 9 ? '#ff2bd6' : '#ff9ae6');
        rect(sx + 3, sy + 14, 10, 2, 'rgba(255,43,214,0.25)');
        break;
      case 'A':
        rect(sx, sy, T, T, '#2a1f4d');
        rect(sx + 3, sy + 3, 10, 13, '#05030c');
        rect(sx + 3, sy + 3, 10, 1, '#2bd9ff'); rect(sx + 3, sy + 3, 1, 13, '#2bd9ff'); rect(sx + 12, sy + 3, 1, 13, '#2bd9ff');
        break;
      case 'M':
        floor('#120c26', '#1b1438');
        rect(sx + 2, sy - 6, 12, 22, '#3a1a5c'); rect(sx + 3, sy - 4, 10, 8, '#05030c');
        for (let i = 0; i < 3; i++) rect(sx + 4 + ((t * 7 + i * 3) % 8 | 0), sy - 3 + i * 2, 1, 1, i === 1 ? '#ff3b5c' : '#ffd35c');
        rect(sx + 2, sy - 8, 12, 3, (t * 3 | 0) % 2 ? '#ff2bd6' : '#2bd9ff');
        rect(sx + 5, sy + 6, 6, 2, '#ffd35c');
        break;
      case 'B':
        floor('#1a1236', '#241a4a');
        rect(sx + 2, sy + 1, 12, 12, '#3a2f6d'); rect(sx + 3, sy + 2, 10, 8, '#05030c');
        for (let i = 0; i < 3; i++) rect(sx + 4, sy + 3 + i * 2, 3 + ((t * 3 + i) | 0) % 6, 1, '#ffd35c');
        rect(sx + 6, sy + 13, 4, 3, '#3a2f6d');
        break;
      default: floor('#1a1236', '#241a4a');
    }
  },
  draw() {
    const cam = this.cam();
    const x0 = Math.floor(cam.x / T), y0 = Math.floor(cam.y / T);
    for (let ty = y0; ty <= y0 + Math.ceil(H / T); ty++) for (let tx = x0; tx <= x0 + Math.ceil(W / T); tx++) {
      if (ty >= MAP_H || tx >= MAP_W) continue;
      this.drawTile(this.tiles[ty][tx], tx, ty, tx * T - cam.x, ty * T - cam.y);
    }
    // табличка над Архивом
    rect(19 * T - cam.x + 8, 2 * T - cam.y + 2, 128, 10, '#05030c');
    for (const o of this.objs) if (o.kind === 'portal') {
      const locked = (o.n === 2 && !Save.data.keys.ruby) || (o.n === 3 && !Save.data.keys.sapphire);
      drawPortal(o.x - cam.x, o.y - cam.y, ['', '#ff3b5c', '#3b8bff', '#e8f6ff'][o.n], locked, this.t);
      const c = this.cut, collapsing = c && o.n === 3 && c.phase === 'collapse';
      if (o.n === 3 && (this.shieldUp() || collapsing) && !(collapsing && (this.t * 12 | 0) % 2 && c.t > 0.6)) {
        ctx.fillStyle = 'rgba(255,32,32,' + (0.18 + Math.sin(this.t * 4) * 0.06) + ')';
        ctx.beginPath(); ctx.arc(o.x - cam.x, o.y - cam.y - 4, 24, Math.PI, 0); ctx.fill();
        rect(o.x - cam.x - 24, o.y - cam.y - 4, 48, 1, '#ff2020');
      }
    }
    for (const hd of this.hides) if (!Save.data.frags[hd.id] && (this.t * 2 | 0) % 3 === 0)
      rect(hd.x - cam.x - 1, hd.y - cam.y - 1, 2, 2, '#c9b8ff');
    const people = [...this.npcs().map(n => ({ ...n, frame: n === this.helio ? (this.t * 6 | 0) : 0 })),
      { ...this.p, pal: PAL.hero, frame: this.p.moving ? (this.anim | 0) : 0 }];
    if (this.cut && this.cut.phase !== 'white' && this.cut.phase !== 'revive' && !(this.cut.phase === 'blast' && this.cut.t > 0.2)) {
      const pt = this.cut.portal; // голограмма Крейна у врат
      people.push({ x: pt.x + 22, y: pt.y + 6, dir: 'left', frame: 0, pal: PAL_KRANE });
    }
    people.sort((a, b) => a.y - b.y);
    for (const c of people) drawChar(c.x - cam.x, c.y - cam.y, c.dir, c.frame, c.pal);
    this.cutDraw(cam);
  },
  cutDraw(cam) {
    const c = this.cut;
    if (!c) return;
    if (c.phase === 'blast') {
      const pt = c.portal, r = Math.pow(c.t / 2, 1.6) * 420;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(pt.x - cam.x, pt.y - cam.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(pt.x - cam.x, pt.y - cam.y, r, 0, Math.PI * 2); ctx.stroke();
    }
    if (c.phase === 'white') rect(0, 0, W, H, '#ffffff');
    if (c.phase === 'revive') rect(0, 0, W, H, 'rgba(255,255,255,' + clamp(1 - c.t / 1.2, 0, 1).toFixed(3) + ')');
  },
  ui() {
    const cam = this.cam();
    text('А Р Х И В', 23 * T - cam.x + 8, 2 * T - cam.y + 3, { size: 6, align: 'center', color: '#2bd9ff' });
    for (const o of this.objs) if (o.kind === 'portal')
      text(['', 'I', 'II', 'III'][o.n], o.x - cam.x, o.y - cam.y - 22, { size: 5, align: 'center', color: '#c9c0e8' });
    if (this.near && !this.cut) {
      const tw = textWidth('[E] ' + this.near.label, 5) + 8;
      const x = clamp(this.near.x - cam.x, tw / 2 + 2, W - tw / 2 - 2), y = this.near.y - cam.y - 30;
      panel(x - tw / 2, y, tw, 10, '#ffd35c');
      text('[E] ' + this.near.label, x, y + 2, { size: 5, align: 'center', color: '#ffd35c' });
    }
    // HUD
    panel(2, 2, 132, 13, '#7b5cff');
    text(Save.data.nick, 6, 5, { size: 5, color: '#9fe8ff' });
    ['ruby', 'sapphire', 'diamond'].forEach((k, i) => text(Save.data.keys[k] ? '■' : '□', 62 + i * 8, 4, { size: 6, color: Save.data.keys[k] ? KEY_COLORS[k] : '#4a4460' }));
    text('◆ ' + fragCount() + '/' + FRAGMENTS.length, 130, 5, { size: 5, align: 'right', color: '#c9b8ff' });
    if (Save.data.token) text('◎ жетон', 138, 5, { size: 5, color: '#ffd35c' });
    if (this.cut && this.cut.phase === 'white') text('О Б Н У Л Е Н И Е', 160, 80, { size: 12, align: 'center', color: '#ff2bd6', shadow: false });
    text('Esc — пауза', 316, 5, { size: 4.5, align: 'right', color: '#5c5670' });
  },
};
