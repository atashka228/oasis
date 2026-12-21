'use strict';
// Автомат «Звездопад» в городе: ловить звёзды корзинкой, не трогать вирусы.
// Без единой ошибки — жетон «лишняя жизнь», который спасает от Обнулителя.

const ARC = { X: 80, Y: 18, W: 160, H: 150, PAD_W: 22, PAD_Y: 158, PAD_SP: 150, STARS: 40 };

const Arcade = {
  playClock: true,
  enter() { this.reset(); },
  reset() {
    this.items = this.schedule(rng(Date.now() & 0xffffff));
    this.x = ARC.W / 2; this.t = 0; this.state = 'ready'; this.readyT = 2;
    this.caught = 0; this.missed = 0; this.bad = 0; this.flash = 0; this.fx = [];
    Sound.play(MUSIC.arcade);
  },
  // Расписание падений: каждая звезда достижима от предыдущей, вирусы — в стороне от пути корзинки.
  schedule(r) {
    const out = [], fall = sp => (ARC.PAD_Y - ARC.Y) / sp;
    let t = 0, prev = null;
    for (let i = 0; i < ARC.STARS; i++) {
      // сложность снижена (−20%, потом ещё −10%): падение 45..100 → 32..72, вирусы 45% → 32%
      const k = i / ARC.STARS, sp = 32.4 + k * 39.6, gap = 1.15 - k * 0.4;
      t += gap;
      const arrive = t + fall(sp);
      let x;
      if (!prev) x = 30 + r() * (ARC.W - 60);
      else {
        const reach = ARC.PAD_SP * (arrive - prev.arrive) * 0.7;
        x = clamp(prev.x + (r() * 2 - 1) * reach, 12, ARC.W - 12);
      }
      const star = { kind: 'star', x, spawn: t, sp, arrive };
      if (prev && r() < 0.32) {
        // вирус падает между двумя звёздами, но вне коридора, по которому едет корзинка
        const lo = Math.min(prev.x, x) - 30, hi = Math.max(prev.x, x) + 30, opts = [];
        if (lo > 12) opts.push(12 + r() * (lo - 12));
        if (hi < ARC.W - 12) opts.push(hi + r() * (ARC.W - 12 - hi));
        if (opts.length) {
          const vs = sp * 1.1, va = (prev.arrive + arrive) / 2;
          out.push({ kind: 'virus', x: opts[r() * opts.length | 0], sp: vs, spawn: va - fall(vs), arrive: va });
        }
      }
      out.push(star);
      prev = star;
    }
    return out.sort((a, b) => a.spawn - b.spawn);
  },
  update(dt) {
    if (this.flash > 0) this.flash -= dt;
    this.fx = this.fx.filter(f => (f.t -= dt) > 0);
    if (this.state === 'done') {
      if (tap('act')) this.reset();
      if (tap('back')) Game.go(Hub, 'resume');
      return;
    }
    if (tap('back')) return Game.go(Hub, 'resume');
    if (this.state === 'ready') { if ((this.readyT -= dt) <= 0) this.state = 'play'; return; }
    this.t += dt;
    if (held('left')) this.x -= ARC.PAD_SP * dt;
    if (held('right')) this.x += ARC.PAD_SP * dt;
    this.x = clamp(this.x, ARC.PAD_W / 2, ARC.W - ARC.PAD_W / 2);
    for (const it of this.items) {
      if (it.done || this.t < it.spawn) continue;
      it.y = ARC.Y + (this.t - it.spawn) * it.sp - ARC.Y;
      if (it.y >= ARC.PAD_Y - ARC.Y - 4) {
        it.done = true;
        const hit = Math.abs(it.x - this.x) <= ARC.PAD_W / 2 + 3;
        if (it.kind === 'star') {
          if (hit) { this.caught++; Sound.sfx('blip'); this.fx.push({ x: it.x, y: it.y, t: 0.4, c: '#ffd35c' }); }
          else { this.missed++; Sound.sfx('deny'); this.flash = 0.3; }
        } else if (hit) { this.bad++; Sound.sfx('crash'); this.flash = 0.4; this.fx.push({ x: it.x, y: it.y, t: 0.5, c: '#ff3b5c' }); }
      }
    }
    if (this.items.every(it => it.done)) this.finish();
  },
  finish() {
    this.state = 'done';
    const d = Save.data, score = this.caught * 10 - this.bad * 20;
    this.perfect = this.caught === ARC.STARS && !this.bad;
    this.newBest = score > d.arcadeBest;
    if (this.newBest) d.arcadeBest = score;
    this.gotToken = false;
    if (this.perfect) {
      giveAch('perfect');
      if (!d.token && !d.story.shieldDown) { d.token = true; this.gotToken = true; }
    }
    Save.write();
    Sound.play(null);
    Sound.sfx(this.perfect ? 'key' : 'select');
  },
  draw() {
    rect(0, 0, W, H, '#0a0612');
    rect(ARC.X - 8, ARC.Y - 8, ARC.W + 16, ARC.H + 14, '#3a1a5c');
    rect(ARC.X, ARC.Y, ARC.W, ARC.H, this.flash > 0 ? '#3a0a14' : '#05030c');
    for (let i = 0; i < 40; i++) rect(ARC.X + hash2(i, 1) * ARC.W, ARC.Y + (hash2(i, 2) * ARC.H + Game.t * 10 * (1 + i % 3)) % ARC.H, 1, 1, '#2a2050');
    for (const it of this.items) {
      if (it.done || this.t < it.spawn || it.y == null) continue;
      const x = ARC.X + it.x, y = ARC.Y + it.y;
      if (it.kind === 'star') {
        rect(x - 1, y - 3, 2, 6, '#ffd35c'); rect(x - 3, y - 1, 6, 2, '#ffd35c'); rect(x, y, 1, 1, '#fff');
      } else {
        const f = (Game.t * 8 | 0) % 2;
        rect(x - 3, y - 3, 6, 6, '#ff3b5c'); rect(x - 4 - f, y - 1, 1, 2, '#ff3b5c'); rect(x + 3 + f, y - 1, 1, 2, '#ff3b5c');
        rect(x - 2, y - 1, 1, 1, '#fff'); rect(x + 1, y - 1, 1, 1, '#fff');
      }
    }
    for (const f of this.fx) rect(ARC.X + f.x - 4, ARC.Y + f.y - 4 - (0.5 - f.t) * 20, 8, 1, f.c);
    const px = ARC.X + this.x - ARC.PAD_W / 2;
    rect(px, ARC.PAD_Y, ARC.PAD_W, 4, '#2bd9ff'); rect(px, ARC.PAD_Y - 3, 2, 3, '#2bd9ff'); rect(px + ARC.PAD_W - 2, ARC.PAD_Y - 3, 2, 3, '#2bd9ff');
    for (let y = 0; y < ARC.H; y += 2) rect(ARC.X, ARC.Y + y, ARC.W, 1, 'rgba(0,0,0,0.2)');
  },
  ui() {
    text('ЗВЕЗДОПАД', 160, 2, { size: 7, align: 'center', color: 'hsl(' + (Game.t * 80 % 360) + ',90%,65%)' });
    text('★ ' + this.caught + '/' + ARC.STARS, 4, 20, { size: 6, color: '#ffd35c' });
    text('промахи: ' + this.missed, 4, 32, { size: 5, color: this.missed ? '#ff7b8b' : '#8a84a0' });
    text('вирусы: ' + this.bad, 4, 41, { size: 5, color: this.bad ? '#ff7b8b' : '#8a84a0' });
    text('рекорд: ' + Save.data.arcadeBest, 4, 54, { size: 5, color: '#9fe8ff' });
    text('←/→ — корзинка', 316, 20, { size: 5, align: 'right', color: '#8a84a0' });
    text('ловить ★', 316, 30, { size: 5, align: 'right', color: '#ffd35c' });
    text('не трогать ✖', 316, 39, { size: 5, align: 'right', color: '#ff3b5c' });
    text('Esc — выйти', 316, 170, { size: 4.5, align: 'right', color: '#5c5670' });
    if (this.state === 'ready') text('ГОТОВ?', 160, 80, { size: 12, align: 'center', color: '#fff' });
    if (this.state === 'done') {
      panel(60, 50, 200, 80, this.perfect ? '#ffd35c' : '#7b5cff');
      text(this.perfect ? 'ИДЕАЛЬНО!' : 'ИГРА ОКОНЧЕНА', 160, 56, { size: 11, align: 'center', color: this.perfect ? '#ffd35c' : '#c9b8ff' });
      text('Поймано ' + this.caught + ' из ' + ARC.STARS + ' · вирусов: ' + this.bad, 160, 76, { size: 6, align: 'center' });
      const note = this.gotToken ? 'Получен жетон «лишняя жизнь»!' : this.perfect ? (Save.data.token ? 'Жетон у тебя уже есть.' : 'Жетон больше не нужен — но это было красиво.') : 'Для жетона нужна игра без единой ошибки.';
      text(note, 160, 90, { size: 6, align: 'center', color: this.gotToken ? '#3bff6b' : '#8a84a0' });
      if (this.newBest) text('Новый рекорд автомата!', 160, 101, { size: 5, align: 'center', color: '#ffd35c' });
      text('E — ещё раз · Esc — в город', 160, 116, { size: 6, align: 'center', color: '#c9c0e8' });
    }
  },
};
