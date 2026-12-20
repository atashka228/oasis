'use strict';
// Испытание I: Гонка Колосса. Мировая Y растёт вперёд по трассе.
// Секрет: позади стартовой линии начинается тоннель, ведущий к настоящему финишу.

const RACE = {
  COLOSSUS_Y: 5400,   // отсюда Колосс бьёт кулаками
  GRAB_Y: 6350,       // здесь он хватает любого — проехать нельзя
  TUNNEL_Y: -150,     // начало сужения позади старта
  END_Y: -3000,       // секретный финиш
  GHOST_HZ: 20,
  RAMP_Y: 3400, GAP_A: 3460, GAP_B: 3560, JUMP_V: 140, // трамплин и провал
  NARROW: [{ a: 1900, b: 2500, l: 100, r: 220 }, { a: 4100, b: 4700, l: 70, r: 170 }],
};
const SOLID_KINDS = new Set(['block', 'pillar', 'sweep']);

const Race = {
  playClock: true,
  enter() { this.reset(); },
  reset() {
    const r = rng(2045);
    this.car = { x: 160, y: 0, v: 0, stun: 0, boost: 0, air: false };
    this.t = 0; this.count = 3.99; this.state = 'count';
    this.crashes = 0; this.nitro = 0; this.nitroGot = 0; this.anchor = 135; this.shake = 0;
    this.obst = []; this.pick = []; this.fists = []; this.craters = []; this.debris = [];
    this.fistT = 1; this.msg = ''; this.result = null; this.grabT = 0; this.fallT = 0;
    this.rec = []; this.tick = 0;
    this.ghost = Ghosts.get('race');
    this.rival = null;
    Online.ghost().then(g => { this.rival = g; }).catch(() => {});
    this.pause = { i: 0, items: ['Продолжить', 'Начать заново', 'Выйти в город'] };
    // препятствия на прямой трассе
    for (let y = 700; y < 5300; y += 90 + r() * 80) {
      if (y > RACE.RAMP_Y - 150 && y < RACE.GAP_B + 120) continue;
      const [l, rr] = this.bounds(y), width = rr - l;
      const n = width > 150 && r() < 0.3 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const w = 14 + (r() * 10 | 0);
        this.obst.push({ x: l + 4 + r() * (width - 8 - w), y, w, h: 8, kind: 'block' });
      }
      if (width > 150 && r() < 0.12) this.obst.push({ kind: 'sweep', y: y + 45, w: 26, h: 6, base: (l + rr) / 2, amp: (width - 30) / 2, ph: r() * 6, sp: 1.5 + r(), x: 0 });
      if (r() < 0.2) this.obst.push({ kind: 'mine', x: l + 8 + r() * (width - 16), y: y + 50, w: 6, h: 6 });
    }
    // падающие балки: рушатся, когда к ним подъезжают
    for (const by of [1300, 2950, 3950, 4950]) {
      const [l, rr] = this.bounds(by), w = Math.round((rr - l) * 0.55);
      this.obst.push({ kind: 'beam', x: r() < 0.5 ? l : rr - w, y: by, w, h: 6, phase: 'armed', ft: 0 });
    }
    // колонны в тоннеле
    for (let y = -420; y > RACE.END_Y + 150; y -= 110 + r() * 60) {
      this.obst.push({ x: 104 + r() * (112 - 12), y, w: 12, h: 12, kind: 'pillar' });
    }
    for (const y of [1500, 2600, 3900, -900, -1700, -2400]) {
      const [l, rr] = this.bounds(y);
      this.pick.push({ kind: 'nitro', x: l + 14 + r() * (rr - l - 28), y });
    }
    this.pick.push({ kind: 'frag', id: 'r1', x: 266, y: 3200 });
    this.pick.push({ kind: 'frag', id: 'r2', x: 108, y: -2000 });
    // соперники NOX: примерно твоей скорости, объезжают препятствия, некоторые таранят
    const cols = ['#e0e0f0', '#b8b8d0', '#f0e0e0', '#c8d0e8', '#d8d8d8'];
    this.bots = [[95, 16], [128, 32], [192, 16], [225, 32], [160, 40]].map(([x, y], i) => ({
      x, y, tx: x, v: 0, max: 206 + i * 7, color: cols[i], stun: 0, ramCd: 2 + i, aggr: i % 2 === 0,
      air: false, dead: false, fist: false, wreckAt: RACE.COLOSSUS_Y + 100 + r() * 700,
    }));
    Sound.play(MUSIC.race);
  },
  bounds(y) {
    if (y < RACE.TUNNEL_Y) {
      if (y > RACE.TUNNEL_Y - 150) { const k = (RACE.TUNNEL_Y - y) / 150; return [lerp(60, 100, k), lerp(260, 220, k)]; }
      return [100, 220];
    }
    for (const n of RACE.NARROW) {
      let k = 0;
      if (y > n.a - 100 && y < n.a) k = (y - (n.a - 100)) / 100;
      else if (y >= n.a && y <= n.b) k = 1;
      else if (y > n.b && y < n.b + 100) k = 1 - (y - n.b) / 100;
      if (k > 0) return [lerp(60, n.l, k), lerp(260, n.r, k)];
    }
    return [60, 260];
  },
  // в тоннеле и сужениях по бокам стены, на остальной трассе — обочина
  walled(y) { return y < RACE.TUNNEL_Y || RACE.NARROW.some(n => y > n.a - 100 && y < n.b + 100); },
  inGap(y) { return y >= RACE.GAP_A && y < RACE.GAP_B; },
  sy(wy) { return this.anchor - (wy - this.car.y); },
  solid(o) { return SOLID_KINDS.has(o.kind) || (o.kind === 'beam' && o.phase === 'down'); },
  overlap(a, o) { return a.x + 4 > o.x && a.x - 4 < o.x + o.w && a.y + 7 > o.y && a.y - 7 < o.y + o.h; },
  hitAt(a) { return this.obst.find(o => this.solid(o) && Math.abs(o.y - a.y) < 30 && this.overlap(a, o)); },
  rank() {
    const c = this.car;
    if (c.y < RACE.TUNNEL_Y) return 1;
    return 1 + this.bots.filter(b => !b.dead && b.y > c.y).length;
  },
  wreck(msg) {
    if (this.state !== 'run' && this.state !== 'grab') return;
    this.state = 'wreck'; this.wreckT = 2.6; this.msg = msg;
    Save.data.stats.wrecks++; Save.write();
    if (Save.data.stats.wrecks >= 5) giveAch('colossus');
    Sound.sfx('crash'); this.shake = 0.6;
  },
  killBot(b) {
    if (b.dead) return;
    b.dead = true;
    this.debris.push({ x: b.x, y: b.y });
  },
  update(dt) {
    if (this.shake > 0) this.shake -= dt;
    if (this.state === 'pause') {
      const k = menuUpdate(this.pause);
      if (tap('back') || k === 0) this.state = this.prevState;
      if (k === 1) this.reset();
      if (k === 2) Game.go(Hub, 'resume');
      return;
    }
    if (tap('back') && (this.state === 'run' || this.state === 'count')) {
      this.prevState = this.state; this.state = 'pause'; this.pause.i = 0; return;
    }
    if (this.state === 'done') {
      if (tap('act')) this.reset();
      if (tap('back')) Game.go(Hub, 'resume');
      return;
    }
    if (this.state === 'count') {
      const before = Math.ceil(this.count);
      this.count -= dt;
      const after = Math.ceil(this.count);
      if (after !== before) Sound.sfx(after > 0 ? 'count' : 'go');
      if (this.count <= 0) this.state = 'run';
      return;
    }
    this.updateBots(dt);
    this.updateFists(dt);
    if (this.state === 'wreck') {
      this.wreckT -= dt;
      this.car.v *= 0.9;
      if (this.wreckT <= 0) this.reset();
      return;
    }
    if (this.state === 'grab') {
      this.grabT += dt;
      this.car.v *= 0.92;
      if (this.grabT > 1.1) this.wreck('КОЛОСС СХВАТИЛ ТЕБЯ!');
      return;
    }
    this.t += dt;
    // призрак пишем и во время падения, иначе он отстаёт от таймера
    if (this.tick++ % (60 / RACE.GHOST_HZ) === 0) this.rec.push(Math.round(this.car.x), Math.round(this.car.y));
    if (this.state === 'fall') {
      this.fallT -= dt;
      if (this.fallT <= 0) {
        const c = this.car;
        c.y = RACE.RAMP_Y - 100; c.x = 160; c.v = 0; c.air = false; c.stun = 0.3;
        this.state = 'run';
      }
      return;
    }
    this.drive(dt);
    if (this.state !== 'run') return;
    this.colossus(dt);
    // финиш в тоннеле
    if (this.car.y <= RACE.END_Y) this.finish();
  },
  drive(dt) {
    const c = this.car, prevY = c.y;
    if (c.stun > 0) c.stun -= dt;
    const ctl = c.stun <= 0;
    let a = 0;
    if (!c.air) {
      if (ctl && held('up')) a = c.v < 0 ? 340 : 150;
      else if (ctl && held('down')) a = c.v > 0 ? -340 : -150;
      c.v += a * dt;
      if (!a) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 80 * dt);
    }
    if (ctl && tap('boost') && this.nitro > 0 && c.boost <= 0) { this.nitro--; c.boost = 1.6; Sound.sfx('boost'); }
    const [l, r] = this.bounds(c.y);
    const walled = this.walled(c.y);
    const off = !walled && (c.x - 5 < l || c.x + 5 > r);
    let maxF = 230, maxB = 210;
    if (c.boost > 0) { c.boost -= dt; maxF = 330; maxB = 300; if (c.v > 0) c.v += 200 * dt; else if (c.v < 0) c.v -= 200 * dt; }
    if (off && !c.air) { maxF = 80; maxB = 80; }
    c.v = clamp(c.v, -maxB, maxF);
    this.updateHazards(dt);
    // Столкновения считаем по осям отдельно: боковое касание только не пускает вбок,
    // а удар носом или кормой — это авария. Иначе машина застревала в препятствии боком.
    const inside = !c.air && this.hitAt(c); // движущийся барьер сам наехал на машину — выталкиваем вбок
    if (inside) c.x = c.x < inside.x + inside.w / 2 ? inside.x - 5 : inside.x + inside.w + 5;
    const prevX = c.x;
    if (ctl) {
      const s = 115 * Math.min(1, 0.35 + Math.abs(c.v) / 200);
      if (held('left')) c.x -= s * dt;
      if (held('right')) c.x += s * dt;
    }
    if (walled) {
      if (c.x < l + 5 || c.x > r - 5) { c.x = clamp(c.x, l + 5, r - 5); c.v *= 0.97; }
    } else c.x = clamp(c.x, l - 22, r + 22);
    if (!c.air && this.hitAt(c)) { c.x = prevX; c.v *= 0.97; }
    c.y += c.v * dt;
    if (c.y > RACE.GRAB_Y + 400) c.y = RACE.GRAB_Y + 400;
    if (!c.air && this.hitAt(c)) {
      c.y = prevY; c.v = -c.v * 0.35; c.stun = 0.5; this.crashes++;
      Sound.sfx('crash'); this.shake = 0.25;
    }
    // трамплин: на скорости перелетаешь провал, медленно — падаешь
    if (!c.air && prevY < RACE.GAP_A && c.y >= RACE.GAP_A && c.v >= RACE.JUMP_V) { c.air = true; Sound.sfx('boost'); }
    if (c.air && !this.inGap(c.y)) { c.air = false; Sound.sfx('land'); this.shake = 0.15; }
    if (!c.air && this.inGap(c.y)) {
      this.state = 'fall'; this.fallT = 1.1; this.crashes++;
      Sound.sfx('fall');
      return;
    }
    for (const p of this.pick) {
      if (p.got || c.air || Math.hypot(p.x - c.x, p.y - c.y) > 11) continue;
      if (p.kind === 'nitro') { p.got = true; this.nitro++; this.nitroGot++; Sound.sfx('pickup'); }
      else if (!Save.data.frags[p.id]) { p.got = true; giveFrag(p.id); }
    }
  },
  // балки, мины и барьеры-сметатели
  updateHazards(dt) {
    const c = this.car;
    const racers = [c, ...this.bots.filter(b => !b.dead)];
    for (const o of this.obst) {
      if (o.kind === 'sweep') o.x = o.base + Math.sin(this.t * o.sp + o.ph) * o.amp - o.w / 2;
      if (o.kind === 'beam') {
        if (o.phase === 'armed' && racers.some(q => q.y > o.y - 150 && q.y < o.y)) { o.phase = 'falling'; o.ft = 0.75; }
        if (o.phase === 'falling') {
          o.ft -= dt;
          if (o.ft <= 0) {
            o.phase = 'down';
            if (Math.abs(this.sy(o.y)) < H + 40) { Sound.sfx('slam'); this.shake = Math.max(this.shake, 0.2); }
            for (const q of racers) {
              if (q.air || !this.overlap(q, o)) continue;
              q.y = q.y < o.y + o.h / 2 ? o.y - 8 : o.y + o.h + 8;
              q.v = 0; q.stun = 0.8;
              if (q === c) { this.crashes++; Sound.sfx('crash'); }
            }
          }
        }
      }
      if (o.kind === 'mine' && !o.gone) {
        for (const q of racers) {
          if (q.air || Math.hypot(q.x - (o.x + 3), q.y - (o.y + 3)) > 9) continue;
          o.gone = true;
          q.v *= 0.2; q.stun = 0.9;
          this.craters.push({ x: o.x + 3, y: o.y + 3, life: 2 });
          if (q === c) { this.crashes++; Sound.sfx('mine'); this.shake = 0.4; }
          else if (Math.abs(this.sy(o.y)) < H + 40) Sound.sfx('mine');
          break;
        }
      }
    }
  },
  // Ближайшая к боту полоса, свободная сразу от всех препятствий впереди
  // (по одному препятствию за раз бот метался между блоком и миной рядом).
  freeLane(b, l, r) {
    const obs = this.obst.filter(o => !o.gone && o.y + o.h >= b.y - 8 && o.y <= b.y + 80 &&
      (this.solid(o) || o.kind === 'mine' || o.kind === 'beam'));
    const free = x => obs.every(o => x + 7 <= o.x || x - 7 >= o.x + o.w);
    const want = clamp(b.tx, l + 6, r - 6);
    if (free(want)) return want;
    let best = want, bd = Infinity;
    for (let x = l + 6; x <= r - 6; x += 3) {
      if (free(x) && Math.abs(x - b.x) < bd) { bd = Math.abs(x - b.x); best = x; }
    }
    return best;
  },
  unstick(b) {
    const [l, r] = this.bounds(b.y);
    for (let k = 0; k < 24; k++) {
      const x = l + 8 + ((k * 37) % (r - l - 16));
      if (!this.hitAt({ x, y: b.y }) && !this.hitAt({ x, y: b.y + 20 })) { b.x = b.tx = x; b.stun = 0; return; }
    }
  },
  updateBots(dt) {
    const c = this.car;
    const live = this.bots.filter(b => !b.dead);
    for (const b of live) {
      const prevY = b.y;
      const [l, r] = this.bounds(b.y + 40);
      if (b.stun > 0) { b.stun -= dt; b.v *= 0.96; }
      else {
        // «резинка»: не уезжают далеко вперёд и не отстают навсегда
        let max = b.max;
        const ahead = b.y - c.y;
        if (c.y >= 0) { if (ahead > 260) max -= 45; else if (ahead < -220) max += 50; }
        if (!b.air) b.v = b.v < max ? Math.min(max, b.v + 120 * dt) : Math.max(max, b.v - 120 * dt);
        if (b.ramCd > 0) b.ramCd -= dt;
        if (b.aggr && b.ramCd <= 0 && !c.air && Math.abs(c.y - b.y) < 18 && Math.abs(c.x - b.x) < 34) b.tx = c.x;
      }
      // Объезд: смотрим и на то, что уже прямо перед носом, иначе бот упирался и стоял.
      // Руль работает и во время оглушения, чтобы бот мог выбраться после удара.
      b.tx = this.freeLane(b, l, r);
      b.x += clamp(b.tx - b.x, -90 * dt, 90 * dt);
      b.y += b.v * dt;
      const [l2, r2] = this.bounds(b.y);
      b.x = this.walled(b.y) ? clamp(b.x, l2 + 5, r2 - 5) : clamp(b.x, l2 - 10, r2 + 10);
      const hitO = !b.air && this.hitAt(b);
      if (hitO) { b.y = prevY; b.v *= 0.3; b.stun = 0.4; }
      // страховка: если за 2 секунды почти не продвинулся — переставляем на свободную полосу
      b.chkT = (b.chkT ?? 2) - dt;
      if (b.chkT <= 0) {
        if (this.state === 'run' && b.y - (b.chkY ?? b.y - 100) < 25) this.unstick(b);
        b.chkT = 2; b.chkY = b.y;
      }
      if (!b.air && prevY < RACE.GAP_A && b.y >= RACE.GAP_A) {
        if (b.v >= RACE.JUMP_V) b.air = true; else { this.killBot(b); continue; }
      }
      if (b.air && !this.inGap(b.y)) b.air = false;
      // Колосс охотится и на них
      if (b.y > b.wreckAt && !b.fist) {
        b.fist = true;
        this.fists.push({ x: b.x, y: b.y + b.v * 0.9, t: 0.9, bot: b });
      }
      if (b.y >= RACE.GRAB_Y) this.killBot(b);
      // толкотня с игроком
      if (this.state === 'run' && !c.air && !b.air && Math.abs(b.x - c.x) < 10 && Math.abs(b.y - c.y) < 16) {
        const ox = 10 - Math.abs(b.x - c.x), oy = 16 - Math.abs(b.y - c.y);
        if (ox < oy) {
          const s = Math.sign(c.x - b.x) || 1;
          c.x += s * ox * 0.6; b.x -= s * ox * 0.4;
          c.stun = Math.max(c.stun, 0.15);
          b.ramCd = 1.5; b.tx = b.x - s * 12;
        } else if (b.y < c.y) {
          b.y = c.y - 16; b.v = Math.min(b.v, c.v * 0.8); c.v += 25;
        } else {
          b.y = c.y + 16; c.v = Math.min(c.v, b.v * 0.8);
        }
        Sound.sfx('bump'); this.shake = Math.max(this.shake, 0.1);
      }
    }
    // боты не наезжают друг на друга
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (Math.abs(a.x - b.x) < 10 && Math.abs(a.y - b.y) < 18) {
        // задний пристраивается в хвост, а не выталкивается вбок на препятствие
        const rear = a.y < b.y ? a : b, front = rear === a ? b : a;
        rear.y = front.y - 18;
        rear.v = Math.min(rear.v, front.v);
        rear.tx = front.x + (rear.x < front.x ? -14 : 14); // пробует обогнать сбоку

      }
    }
  },
  updateFists(dt) {
    const c = this.car;
    for (const f of this.fists) {
      f.t -= dt;
      if (f.t > 0 || f.done) continue;
      f.done = true;
      if (Math.abs(this.sy(f.y)) < H + 60) { Sound.sfx('slam'); this.shake = 0.3; }
      this.craters.push({ x: f.x, y: f.y, life: 3 });
      for (const b of this.bots) if (!b.dead && Math.hypot(f.x - b.x, f.y - b.y) < 20) this.killBot(b);
      if (f.bot && !f.bot.dead) { f.bot.fist = false; f.bot.wreckAt = f.bot.y + 150; }
      if (this.state === 'run' && !c.air && Math.hypot(f.x - c.x, f.y - c.y) < 18) this.wreck('КОЛОСС РАЗДАВИЛ ТЕБЯ!');
    }
    this.fists = this.fists.filter(f => !f.done);
    for (const cr of this.craters) cr.life -= dt;
    this.craters = this.craters.filter(cr => cr.life > 0);
  },
  colossus(dt) {
    const c = this.car;
    const inZone = c.y > RACE.COLOSSUS_Y;
    Sound.play(inZone ? MUSIC.danger : MUSIC.race);
    if (inZone) {
      this.fistT -= dt;
      if (this.fistT <= 0) {
        this.fistT = 0.8;
        this.fists.push({ x: clamp(c.x + (Math.random() - 0.5) * 40, 70, 250), y: c.y + Math.max(50, c.v * 0.8), t: 0.9 });
      }
    }
    if (c.y >= RACE.GRAB_Y) { this.state = 'grab'; this.grabT = 0; Sound.sfx('slam'); }
  },
  finish() {
    this.state = 'done';
    const t = this.t;
    const score = Math.max(100, Math.round(1000 + Math.max(0, (90 - t) * 40) - this.crashes * 50 + this.nitroGot * 25));
    const res = recordResult('race', t, score, { crashes: this.crashes, nitro: this.nitroGot }, { hz: RACE.GHOST_HZ, pts: this.rec });
    if (res.newTime) Ghosts.set('race', { time: t, hz: RACE.GHOST_HZ, pts: this.rec });
    const firstKey = giveKey('ruby');
    if (!this.crashes) giveAch('race_clean');
    checkGolden();
    this.result = { t, score, ...res, firstKey, rank: 1, out: this.bots.filter(b => b.dead).length };
    Sound.play(null);
    if (firstKey) Over.push(KeyReveal, 'ruby'); // итоги заезда покажутся после сцены с ключом
    else Sound.sfx((res.newTime || res.newScore) ? 'record' : 'select');
  },
  ghostPos(g) {
    if (!g || !g.pts || this.state === 'count') return null;
    const k = this.t * g.hz, i = Math.floor(k), f = k - i, n = g.pts.length / 2;
    if (i >= n - 1) return null;
    const p = g.pts;
    return { x: lerp(p[i * 2], p[i * 2 + 2], f), y: lerp(p[i * 2 + 1], p[i * 2 + 3], f) };
  },

  // ---------- рисование
  // высота прыжка над провалом
  lift(q) { return q.air ? Math.sin(clamp((q.y - RACE.GAP_A) / (RACE.GAP_B - RACE.GAP_A), 0, 1) * Math.PI) * 12 : 0; },
  drawRacer(q, color, o = {}) {
    const s = this.sy(q.y);
    if (s < -24 || s > H + 24) return;
    const h = this.lift(q);
    if (h > 0) rect(q.x - 5, s - 6, 10, 14, 'rgba(0,0,0,0.45)');
    drawCar(q.x, s - h, color, o);
  },
  draw() {
    const c = this.car;
    const want = c.v < -5 ? 50 : 135;
    this.anchor = lerp(this.anchor, want, 0.04);
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    for (let sy = -4; sy < H + 4; sy += 2) {
      const wy = c.y + this.anchor - sy;
      const [l, r] = this.bounds(wy);
      const tunnel = wy < RACE.TUNNEL_Y, walled = this.walled(wy);
      if (this.inGap(wy)) {
        rect(0, sy, W, 2, '#020108');
        if (hash2(Math.floor(wy / 2), 3) > 0.6) rect(hash2(Math.floor(wy / 2), 7) * W, sy, 1, 1, '#5c4a9a');
        continue;
      }
      if (tunnel) {
        const brick = (Math.floor(wy / 6) & 1) ? '#140a20' : '#180c26';
        rect(0, sy, l, 2, brick); rect(r, sy, W - r, 2, brick);
        if (((wy % 120) + 120) % 120 < 3) { rect(l - 4, sy, 3, 2, '#ffb020'); rect(r + 1, sy, 3, 2, '#ffb020'); }
      } else {
        rect(0, sy, W, 2, '#0b0820');
        if (((wy % 40) + 40) % 40 < 2) { rect(0, sy, l - 24, 1, '#1b1040'); rect(r + 24, sy, W - r - 24, 1, '#1b1040'); }
        if (walled) {
          rect(0, sy, l, 2, '#160a14'); rect(r, sy, W - r, 2, '#160a14');
          const st = (Math.floor(wy / 8) & 1) ? '#ff3b5c' : '#f0f0f0';
          rect(l - 5, sy, 4, 2, st); rect(r + 1, sy, 4, 2, st);
        } else { rect(l - 22, sy, 22, 2, '#120e24'); rect(r, sy, 22, 2, '#120e24'); }
      }
      const ramp = wy >= RACE.RAMP_Y && wy < RACE.GAP_A;
      rect(l, sy, r - l, 2, ramp ? '#3a3020' : tunnel ? '#1d1424' : '#1a1530');
      if (ramp && ((wy - RACE.RAMP_Y) % 14) < 4) {
        const k = (wy - RACE.RAMP_Y) % 14;
        for (let x = l + 6; x < r - 10; x += 22) rect(x + k * 2, sy, 6, 2, '#ffd35c');
      }
      if (!walled || tunnel) {
        rect(l - 2, sy, 2, 2, tunnel ? '#ff7b3b' : '#ff2bd6');
        rect(r, sy, 2, 2, tunnel ? '#ff7b3b' : '#2bd9ff');
      }
      const dash = (Math.floor(wy / 24) & 1) === 0;
      if (dash && !tunnel && !ramp && r - l > 150) { rect(126, sy, 2, 2, '#3a3060'); rect(193, sy, 2, 2, '#3a3060'); }
      if (dash && (tunnel || (walled && r - l <= 150))) rect(Math.round((l + r) / 2) - 1, sy, 2, 2, '#5c4a20');
    }
    // старт и финиши
    const line = (wy, a, b) => {
      const s = this.sy(wy);
      if (s < -8 || s > H + 8) return;
      const [l, r] = this.bounds(wy);
      for (let x = l; x < r; x += 4) for (let k = 0; k < 2; k++) rect(x, s - 4 + k * 4, 4, 4, ((x / 4 + k) & 1) ? a : b);
    };
    line(0, '#fff', '#111');
    line(RACE.END_Y, '#ffd35c', '#5c3b00');
    const s0 = this.sy(-6);
    if (s0 > -20 && s0 < H + 20) { rect(54, s0 - 14, 4, 16, '#3a3456'); rect(262, s0 - 14, 4, 16, '#3a3456'); rect(54, s0 - 16, 212, 4, '#3a3456'); }
    // воронки и обломки
    for (const cr of this.craters) { const s = this.sy(cr.y); rect(cr.x - 14, s - 6, 28, 12, '#08060f'); rect(cr.x - 10, s - 4, 20, 8, '#140e22'); }
    for (const d of this.debris) {
      const s = this.sy(d.y);
      if (s < -20 || s > H + 20) continue;
      rect(d.x - 7, s - 5, 14, 10, '#2a2a34'); rect(d.x - 3, s - 3, 7, 5, '#14141c');
      rect(d.x - 2 + Math.random() * 4, s - 8 - Math.random() * 4, 3, 3, Math.random() < 0.5 ? '#ff7b3b' : '#ffd35c');
    }
    // препятствия
    for (const o of this.obst) {
      const s = this.sy(o.y + o.h);
      if (o.gone || s < -30 || s > H + 30) continue;
      if (o.kind === 'block') { rect(o.x, s, o.w, o.h, '#ff2bd6'); rect(o.x + 1, s + 1, o.w - 2, o.h - 2, '#5c1050'); }
      else if (o.kind === 'sweep') { rect(o.x, s, o.w, o.h, '#ffd35c'); rect(o.x + 2, s + 2, o.w - 4, 2, '#ff7b3b'); }
      else if (o.kind === 'mine') {
        rect(o.x, s, 6, 6, '#3a3456'); rect(o.x + 1, s + 1, 4, 4, '#1a1530');
        if ((Game.t * 3 | 0) % 2) rect(o.x + 2, s + 2, 2, 2, '#ff2020');
      } else if (o.kind === 'beam') this.drawBeam(o, s);
      else { rect(o.x, s, o.w, o.h, '#4a3a5c'); rect(o.x + 2, s + 2, o.w - 4, o.h - 4, '#2a2040'); }
    }
    for (const p of this.pick) {
      if (p.got || (p.kind === 'frag' && Save.data.frags[p.id])) continue;
      const s = this.sy(p.y);
      if (s < -10 || s > H + 10) continue;
      const bob = Math.sin(Game.t * 5) * 1.5;
      if (p.kind === 'nitro') { rect(p.x - 3, s - 5 + bob, 6, 10, '#2bd9ff'); rect(p.x - 1, s - 7 + bob, 2, 2, '#fff'); }
      else drawFragGem(p.x, s + bob, Game.t);
    }
    // соперники и призрак
    for (const b of this.bots) if (!b.dead) this.drawRacer(b, b.stun > 0 && (Game.t * 16 | 0) % 2 ? '#808090' : b.color);
    const g = this.ghostPos(this.ghost), rv = this.ghostPos(this.rival);
    if (g) drawCar(g.x, this.sy(g.y), '#9fe8ff', { alpha: 0.35 });
    if (rv) drawCar(rv.x, this.sy(rv.y), '#ffd35c', { alpha: 0.35 });
    this.drawColossus();
    // игрок
    const st = this.state === 'wreck';
    if (this.state === 'fall') {
      const k = this.fallT / 1.1, s = this.sy(c.y);
      rect(c.x - 4 * k, s - 6 * k, 8 * k + 1, 12 * k + 1, '#ff3b5c');
    } else if (!st || (Game.t * 10 | 0) % 2) {
      this.drawRacer(c, c.stun > 0 && (Game.t * 20 | 0) % 2 ? '#ffffff' : '#ff3b5c', { brake: held('down'), boost: c.boost > 0 });
    }
    if (st) for (let i = 0; i < 6; i++) rect(c.x - 8 + Math.random() * 16, this.sy(c.y) - 8 + Math.random() * 16, 3, 3, i % 2 ? '#ff7b3b' : '#ffd35c');
    ctx.restore();
  },
  drawBeam(o, s) {
    if (o.phase === 'armed') {
      // висит над трассой на тросах
      rect(o.x + 2, -10, 1, s + 2, '#3a3456'); rect(o.x + o.w - 3, -10, 1, s + 2, '#3a3456');
      rect(o.x, s - 22, o.w, o.h, '#8a6a3b'); rect(o.x, s - 22, o.w, 2, '#b08a4a');
      return;
    }
    if (o.phase === 'falling') {
      const k = 1 - o.ft / 0.75;
      rect(o.x - 2, s - 1, o.w + 4, o.h + 2, 'rgba(0,0,0,' + (0.2 + k * 0.4) + ')');
      rect(o.x, s - 22 * (1 - k), o.w, o.h, '#8a6a3b');
      return;
    }
    rect(o.x, s, o.w, o.h, '#8a6a3b'); rect(o.x, s, o.w, 2, '#b08a4a');
    for (let x = o.x + 3; x < o.x + o.w - 3; x += 8) rect(x, s + 3, 4, 2, '#ffd35c');
  },
  drawColossus() {
    const c = this.car;
    if (c.y < RACE.COLOSSUS_Y - 700 || c.y > RACE.GRAB_Y + 600) { this.drawFists(); return; }
    // держится у верхнего края экрана и выходит навстречу, когда ты близко
    const top = Math.max(2, this.sy(RACE.GRAB_Y) - 90);
    const sway = Math.sin(Game.t * 1.3) * 4;
    const x = 238 + sway + Math.max(0, RACE.COLOSSUS_Y - c.y) / 6;
    rect(x - 2, top + 38, 100, 124, '#120e1e');  // контур
    rect(x, top + 40, 96, 120, '#2a2440');       // корпус
    for (let i = 0; i < 4; i++) rect(x + 6, top + 50 + i * 22, 84, 3, '#3a3456');
    const pulse = (Math.sin(Game.t * 6) + 1) / 2;
    rect(x + 34, top + 70, 26, 20, '#120e1e'); rect(x + 38, top + 74, 18, 12, pulse > 0.5 ? '#ff2020' : '#a01010');
    rect(x + 18, top - 2, 54, 44, '#120e1e');
    rect(x + 20, top, 50, 40, '#3a3456');        // голова
    rect(x + 24, top + 4, 42, 4, '#4a4466');
    const eye = (Game.t * 4 | 0) % 5 ? '#ff2020' : '#ff9090';
    rect(x + 28, top + 16, 12, 6, eye); rect(x + 50, top + 16, 12, 6, eye);
    rect(x + 26, top + 30, 38, 3, '#120e1e');
    rect(x - 22, top + 42, 26, 74, '#120e1e');
    rect(x - 20, top + 44, 22, 70, '#3a3456');   // рука
    rect(x - 24, top + 110, 30, 22, '#4a4460');
    rect(x + 30, top + 160, 20, 60, '#2a2440'); rect(x + 64, top + 160, 20, 60, '#2a2440');
    this.drawFists();
    if (this.state === 'grab' || (this.state === 'wreck' && this.msg.includes('СХВАТИЛ'))) {
      const s = this.sy(c.y), k = Math.min(1, this.grabT / 0.8);
      const hy = lerp(-40, s - 18, k);
      rect(c.x - 16, hy, 32, 22, '#4a4460'); rect(c.x - 16, hy + 22, 6, 10, '#4a4460'); rect(c.x + 10, hy + 22, 6, 10, '#4a4460');
      rect(c.x - 4, -10, 8, hy + 10, '#3a3456');
    }
  },
  drawFists() {
    for (const f of this.fists) {
      const s = this.sy(f.y);
      if (s < -60 || s > H + 40) continue;
      const k = 1 - f.t / 0.9, rr = 6 + k * 14;
      rect(f.x - rr, s - rr / 2, rr * 2, rr, 'rgba(0,0,0,0.5)');
      const fy = s - 16 - f.t * 160;
      rect(f.x - 12, fy - 10, 24, 20, '#4a4460'); rect(f.x - 10, fy + 6, 20, 4, '#2a2440');
    }
  },
  ui() {
    const c = this.car, d = Save.data;
    panel(2, 2, 92, 34, '#ff3b5c');
    text('ВРЕМЯ ' + fmtTime(this.t), 6, 5, { size: 6, color: '#fff' });
    const best = d.best.race;
    text('РЕКОРД ' + (best ? fmtTime(best.time) : '—'), 6, 14, { size: 5, color: '#ffd35c' });
    text('НИТРО ×' + this.nitro + ' [Shift] · удары ' + this.crashes, 6, 24, { size: 4.5, color: '#9fe8ff' });
    // место в гонке
    const total = this.bots.length + 1, out = this.bots.filter(b => b.dead).length, rk = this.rank();
    panel(282, 2, 36, 26, rk === 1 ? '#ffd35c' : '#7b5cff');
    text('МЕСТО', 300, 4, { size: 4, align: 'center', color: '#8a84a0' });
    text(rk + '/' + total, 300, 11, { size: 8, align: 'center', color: rk === 1 ? '#ffd35c' : '#fff' });
    if (out) text('выбыло: ' + out, 278, 4, { size: 4.5, align: 'right', color: '#ff7b3b' });
    const sp = Math.abs(c.v) / 330;
    panel(282, 120, 34, 56, '#2bd9ff');
    uiRect(290, 124 + 48 * (1 - sp), 18, 48 * sp, c.boost > 0 ? '#ffb020' : c.v < 0 ? '#ff7b3b' : '#2bd9ff');
    text(c.v < -1 ? 'R' : 'D', 299, 166, { size: 5, align: 'center' });
    if (this.ghost && this.ghost.pts) text('призрак: ' + fmtTime(this.ghost.time), 278, 12, { size: 4.5, align: 'right', color: '#9fe8ff' });
    if (this.rival) text('лидер ' + this.rival.nick + ': ' + fmtTime(this.rival.time), 278, 19, { size: 4.5, align: 'right', color: '#ffd35c' });

    // указатель на фрагмент, который скоро появится на экране
    if (this.state === 'run') for (const p of this.pick) {
      if (p.kind !== 'frag' || p.got || Save.data.frags[p.id]) continue;
      const s = this.sy(p.y), blink = (Game.t * 4 | 0) % 2 ? '#ffffff' : '#c9b8ff';
      if (s < 0 && s > -450) text('▲ ◆ фрагмент', p.x, 30, { size: 5, align: 'center', color: blink });
      if (s > H && s < H + 450) text('▼ ◆ фрагмент', p.x, 150, { size: 5, align: 'center', color: blink });
    }
    const warn = (s, col = '#ff2020') => text(s, 160, 40, { size: 10, align: 'center', color: col });
    if (this.state === 'count') {
      const n = Math.ceil(this.count);
      text(n > 0 ? String(n) : 'СТАРТ!', 160, 60, { size: 24, align: 'center', color: n > 0 ? '#ffd35c' : '#3bff6b' });
      text('W/↑ — газ · S/↓ — тормоз и задний ход · A/D — руль', 160, 100, { size: 5, align: 'center', color: '#c9c0e8' });
    }
    if (this.state === 'run') {
      if (this.t < 3) warn('ГОНКА КОЛОССА', '#ff3b5c');
      else if (c.y > RACE.COLOSSUS_Y && c.y < RACE.COLOSSUS_Y + 300) warn('ВПЕРЕДИ КОЛОСС!');
      else if (c.y > RACE.RAMP_Y - 300 && c.y < RACE.RAMP_Y && c.v > 0) {
        warn('ТРАМПЛИН!', '#ffd35c');
        text('Разгонись — иначе не перелетишь провал', 160, 56, { size: 5, align: 'center', color: '#ffd35c' });
      } else if (RACE.NARROW.some(n => c.y > n.a - 300 && c.y < n.a - 60) && c.v > 0) warn('СУЖЕНИЕ', '#ffb020');
      if (c.y < RACE.TUNNEL_Y - 100 && c.y > RACE.TUNNEL_Y - 400 && !d.keys.ruby) text('…что это за тоннель?', 160, 150, { size: 7, align: 'center', color: '#ffb020' });
    }
    if (this.state === 'fall') {
      panel(70, 60, 180, 30, '#ff7b3b');
      text('ПРОВАЛ!', 160, 64, { size: 8, align: 'center', color: '#ff7b3b' });
      text('Не хватило скорости. Возврат к трамплину…', 160, 78, { size: 5, align: 'center' });
    }
    if (this.state === 'wreck') {
      panel(50, 54, 220, 50, '#ff2020');
      text(this.msg, 160, 60, { size: 8, align: 'center', color: '#ff3b5c' });
      text('Колосс не пропускает никого. Новая попытка…', 160, 76, { size: 5, align: 'center' });
      if (d.stats.wrecks >= 2 && !d.keys.ruby) text('Говорят, Архитектор оставил подсказку в Архиве.', 160, 88, { size: 5, align: 'center', color: '#ffd35c' });
    }
    if (this.state === 'pause') {
      panel(100, 56, 120, 60, '#7b5cff');
      text('ПАУЗА', 160, 60, { align: 'center', color: '#c9b8ff' });
      menuUi(this.pause, 160, 74, 6, 12);
    }
    if (this.state === 'done') {
      const r = this.result;
      panel(40, 22, 240, 136, '#ffd35c');
      text('ФИНИШ!', 160, 28, { size: 12, align: 'center', color: '#3bff6b' });
      if (r.firstKey) text('ПОЛУЧЕН РУБИНОВЫЙ КЛЮЧ!', 160, 48, { size: 8, align: 'center', color: KEY_COLORS.ruby });
      text('Место: ' + r.rank + '/' + (this.bots.length + 1) + ' · Колосс разбил соперников: ' + r.out, 60, 62, { size: 5, color: '#c9c0e8' });
      text('Время: ' + fmtTime(r.t) + (r.newTime ? '   НОВЫЙ РЕКОРД!' : ''), 60, 72, { size: 7, color: r.newTime ? '#ffd35c' : '#fff' });
      text('Очки: ' + r.score + (r.newScore ? '   НОВЫЙ РЕКОРД!' : ''), 60, 84, { size: 7, color: r.newScore ? '#ffd35c' : '#fff' });
      const b = d.best.race;
      if (b) text('Лучшее: ' + fmtTime(b.time) + ' · ' + b.score + ' очк. · попыток: ' + b.runs, 60, 98, { size: 5, color: '#9fe8ff' });
      if (r.prev && r.newTime) text('Прошлый рекорд: ' + fmtTime(r.prev.time) + ' (−' + (r.prev.time - r.t).toFixed(2) + ' с)', 60, 108, { size: 5, color: '#8a84a0' });
      text('Удары: ' + this.crashes + ' · нитро собрано: ' + this.nitroGot, 60, 118, { size: 5, color: '#8a84a0' });
      medalLine('race', r.t, 128);
      text('E — ещё раз · Esc — в город', 160, 142, { size: 6, align: 'center', color: '#c9c0e8' });
    }
  },
};
