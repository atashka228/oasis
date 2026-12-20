'use strict';
// Титульный экран, ввод ника, вступление, экран рекордов.

function drawNeonBackdrop(t) {
  rect(0, 0, W, H, '#07041a');
  for (let i = 0; i < 60; i++) rect(hash2(i, 3) * W, hash2(i, 5) * 90, 1, 1, i % 5 ? '#3a2f6d' : '#c9c0ff');
  rect(0, 92, W, 88, '#0d0624');
  // перспективная сетка
  for (let i = 0; i < 10; i++) {
    const k = ((i + t * 0.8) % 10) / 10;
    rect(0, 92 + Math.pow(k, 2.2) * 88, W, 1, 'rgba(255,43,214,' + (0.15 + k * 0.5) + ')');
  }
  for (let i = -12; i <= 12; i++) {
    for (let y = 92; y < H; y += 3) {
      const x = 160 + i * (6 + (y - 92) * 0.9);
      rect(x, y, 1, 1, 'rgba(43,217,255,0.45)');
    }
  }
  rect(130, 66, 60, 26, '#ff2bd6'); rect(140, 60, 40, 6, '#ff7b3b'); rect(150, 56, 20, 4, '#ffd35c');
  for (let y = 70; y < 92; y += 5) rect(128, y, 64, 2, '#07041a');
}

const Title = {
  enter() {
    this.t = 0; this.confirm = false;
    this.build();
    Sound.play(MUSIC.title);
  },
  // Пункты меню зависят от прогресса: забег на время открывается после финала.
  build() {
    const d = Save.data, L = [];
    L.push(['play', () => !d.nick ? 'Новая игра' : d.run ? 'Продолжить забег' : 'Играть']);
    if (d.run) L.push(['abort', 'Прервать забег']);
    else if (d.ending.finale) L.push(['run', 'Забег на время']);
    L.push(['records', 'Рекорды'], ['sound', () => 'Звук: ' + (d.muted ? 'выкл' : 'вкл')], ['nick', 'Сменить ник'], ['reset', 'Сбросить прогресс']);
    this.ids = L.map(x => x[0]);
    this.m = { i: this.m ? Math.min(this.m.i, L.length - 1) : 0, items: L.map(x => x[1]) };
  },
  update(dt) {
    this.t += dt;
    if (this.confirm) {
      if (tap('act')) { Save.reset(); Sound.setMuted(false); this.confirm = false; this.build(); Game.toast('Прогресс удалён'); }
      if (tap('back')) this.confirm = false;
      return;
    }
    const k = menuUpdate(this.m), id = this.ids[k];
    if (id === 'play') {
      if (!Save.data.nick) Game.go(NameEntry, 'new');
      else if (!Save.data.introSeen) Game.go(Intro);
      else Game.go(Hub);
    }
    if (id === 'run') { Speedrun.start(); this.build(); }
    if (id === 'abort') { Speedrun.stop(); Game.toast('Забег прерван'); this.build(); }
    if (id === 'records') Game.go(Records, Title);
    if (id === 'sound') { Save.data.muted = !Save.data.muted; Sound.setMuted(Save.data.muted); Save.write(); }
    if (id === 'nick') Game.go(NameEntry, 'change');
    if (id === 'reset') this.confirm = true;
  },
  draw() { drawNeonBackdrop(this.t); },
  ui() {
    const glow = 0.6 + Math.sin(this.t * 3) * 0.4;
    text('НЕКСУС', 160, 14, { size: 24, align: 'center', color: '#ff2bd6', shadowColor: 'rgba(43,217,255,' + glow + ')' });
    text('НАСЛЕДИЕ АРХИТЕКТОРА', 160, 42, { size: 7, align: 'center', color: '#9fe8ff' });
    const n = this.m.items.length, gap = n > 5 ? 10 : 12;
    panel(94, 96, 132, n * gap + 6, '#ff2bd6');
    menuUi(this.m, 160, 100, 7, gap);
    if (Save.data.nick) text('Охотник: ' + Save.data.nick + ' · очки: ' + totalScore(), 160, 88, { size: 5, align: 'center', color: '#ffd35c' });
    text('WASD/стрелки — ходить · E/Enter — действие · Esc — назад · M — звук · F — полный экран', 160, 173, { size: 4.5, align: 'center', color: '#8a84a0' });
    if (this.confirm) {
      panel(50, 70, 220, 44, '#ff3b5c');
      text('Удалить весь прогресс и рекорды?', 160, 78, { align: 'center', color: '#ff3b5c' });
      text('E — да, удалить · Esc — отмена', 160, 96, { size: 6, align: 'center' });
    }
  },
};

const NameEntry = {
  enter(mode) {
    this.mode = mode; this.name = mode === 'change' ? Save.data.nick : ''; this.t = 0; this.err = ''; this.busy = false;
    textHandler = e => {
      if (e.code === 'Enter') return this.submit();
      if (this.busy) return;
      if (e.code === 'Escape') { textHandler = null; Game.go(Title); return; }
      if (e.code === 'Backspace') { this.name = this.name.slice(0, -1); return; }
      if (e.key.length === 1 && /^[A-Za-zА-Яа-яЁё0-9_\-]$/.test(e.key) && this.name.length < 12) {
        this.name += e.key; Sound.sfx('blip');
      }
    };
  },
  async submit() {
    if (this.busy) return;
    if (this.name.length < 2) { this.err = 'Минимум 2 символа'; Sound.sfx('deny'); return; }
    // Сначала спрашиваем сервер, свободен ли ник, и только потом меняем его в игре.
    if (Online.enabled() && Save.data.nick !== this.name) {
      this.busy = true; this.err = 'Проверяю ник…';
      try { await Online.profile(this.name); }
      catch (e) {
        this.busy = false;
        if (e.status) { this.err = Online.explain(e); Sound.sfx('deny'); return; }
        Game.toast('Нет связи: ник проверим позже'); // без интернета принимаем, сервер проверит при отправке
      }
      this.busy = false; this.err = '';
    }
    textHandler = null;
    Save.data.nick = this.name; Save.write(); Sound.sfx('select');
    if (this.mode === 'new' || !Save.data.introSeen) Game.go(Intro); else Game.go(Title);
  },
  update(dt) { this.t += dt; },
  draw() { drawNeonBackdrop(this.t); },
  ui() {
    panel(50, 50, 220, 80, '#2bd9ff');
    text('Как тебя зовут, охотник?', 160, 58, { align: 'center', color: '#9fe8ff' });
    text('Этот ник увидит соперник в таблице рекордов', 160, 70, { size: 5, align: 'center', color: '#8a84a0' });
    uiRect(80, 84, 160, 16, '#05030c');
    text(this.name + ((this.t * 2 | 0) % 2 ? '_' : ' '), 160, 87, { size: 8, align: 'center', color: '#ffd35c' });
    text(this.err || 'буквы, цифры, _ и - · до 12 символов', 160, 106, { size: 5, align: 'center', color: this.busy ? '#9fe8ff' : this.err ? '#ff3b5c' : '#8a84a0' });
    text('Enter — готово · Esc — отмена', 160, 117, { size: 5, align: 'center', color: '#8a84a0' });
  },
};

const Intro = {
  enter() { this.i = 0; this.shown = 0; this.t = 0; this.wrapped = null; Sound.play(MUSIC.archive); },
  update(dt) {
    this.t += dt; this.shown += dt * 45;
    const line = STORY.intro[this.i];
    if (tap('back')) return this.finish();
    if (tap('act')) {
      if (this.shown < line.length) this.shown = line.length;
      else if (++this.i >= STORY.intro.length) this.finish();
      else { this.shown = 0; this.wrapped = null; Sound.sfx('blip'); }
    }
  },
  finish() { Save.data.introSeen = true; Save.write(); Game.go(Hub); },
  draw() {
    rect(0, 0, W, H, '#05030c');
    for (let i = 0; i < 50; i++) rect(hash2(i, 8) * W, (hash2(i, 4) * H + this.t * (4 + i % 4)) % H, 1, 1, '#3a2f6d');
    // «видеопослание»: силуэт в рамке
    if (this.i >= 2 && this.i <= 5) {
      rect(110, 20, 100, 70, '#7b5cff'); rect(112, 22, 96, 66, '#0d0a20');
      rect(150, 38, 20, 20, '#c8a080'); rect(148, 34, 24, 6, '#e0e0e0'); rect(140, 58, 40, 30, '#2a2440');
      for (let y = 22; y < 88; y += 3) rect(112, y, 96, 1, 'rgba(255,255,255,0.05)');
    }
  },
  ui() {
    if (!this.wrapped) this.wrapped = wrapText(STORY.intro[this.i], 280, 8);
    let left = this.shown | 0;
    this.wrapped.forEach((l, k) => { if (left > 0) text(l.slice(0, left), 160, 104 + k * 12, { size: 8, align: 'center' }); left -= l.length + 1; });
    text('E — дальше · Esc — пропустить', 160, 170, { size: 5, align: 'center', color: '#8a84a0' });
  },
};

const Records = {
  enter(back) { this.back = back || Title; this.t = 0; this.page = 0; },
  update(dt) {
    this.t += dt;
    if (tap('left') || tap('right')) { this.page = 1 - this.page; Sound.sfx('blip'); }
    if (tap('act')) Game.go(OnlineBoard, this.back);
    else if (tap('back')) Game.go(this.back, 'resume');
  },
  draw() { rect(0, 0, W, H, '#07041a'); for (let y = 0; y < H; y += 4) rect(0, y, W, 1, 'rgba(123,92,255,0.05)'); },
  ui() {
    text(this.page ? '◀ ДОСТИЖЕНИЯ ▶' : '◀ ТАБЛО РЕКОРДОВ ▶', 160, 5, { size: 8, align: 'center', color: '#ffd35c' });
    if (this.page) this.uiAch(); else this.uiMain();
    text('←/→ — страница · E — онлайн-таблица · Esc — назад', 160, 170, { size: 5, align: 'center', color: '#8a84a0' });
  },
  uiAch() {
    panel(8, 18, 304, 148, '#3bff6b');
    text('Открыто: ' + achCount() + ' из ' + ACHIEVEMENTS.length + ' · по ' + ACH_POINTS + ' очков', 14, 22, { size: 6, color: '#3bff6b' });
    ACHIEVEMENTS.forEach((a, k) => {
      const got = !!Save.data.ach[a.id], col = k % 2, row = k >> 1, x = 14 + col * 150, y = 34 + row * 19;
      text((got ? '★ ' : '☆ ') + a.title, x, y, { size: 5.5, color: got ? '#ffd35c' : '#5c5670' });
      text(a.desc, x + 8, y + 8, { size: 4.5, color: got ? '#c9c0e8' : '#4a4460' });
    });
  },
  uiMain() {
    const d = Save.data;
    panel(8, 18, 140, 70, '#2bd9ff');
    text(d.nick || '—', 14, 22, { color: '#9fe8ff' });
    text('Всего очков: ' + totalScore(), 14, 34, { size: 6 });
    text('Фрагменты: ' + fragCount() + '/' + FRAGMENTS.length + ' (' + fragPercent() + '%)', 14, 44, { size: 6 });
    text('Ключи:', 14, 56, { size: 6 });
    ['ruby', 'sapphire', 'diamond'].forEach((k, i) => {
      text(d.keys[k] ? '■' : '□', 50 + i * 12, 55, { size: 7, color: d.keys[k] ? KEY_COLORS[k] : '#4a4460' });
    });
    if (d.ending.finale) text(d.ending.epilogue ? 'Финал ✓ · эпилог ✓' : 'Финал ✓', 142, 56, { size: 5, align: 'right', color: '#3bff6b' });
    text(d.firstRun ? 'Первое прохождение: ' + fmtTime(d.firstRun) : 'Время в пути: ' + fmtTime(d.clock), 14, 67, { size: 5, color: '#ffd35c' });
    const full = d.best.full;
    text(full ? 'Лучший забег: ' + fmtTime(full.time) : 'Крушений о Колосса: ' + d.stats.wrecks, 14, 77, { size: 5, color: '#8a84a0' });

    panel(152, 18, 160, 70, '#ff2bd6');
    text('ЛУЧШЕЕ', 158, 22, { size: 6, color: '#ff2bd6' });
    CHALLENGES.forEach((c, i) => {
      const b = d.best[c.id], y = 34 + i * 17, md = b && medalText(c.id, b.time);
      text(c.name, 158, y, { size: 6, color: b ? '#fff' : '#5c5670' });
      if (md) text('● ' + md.name, 306, y + 1, { size: 4.5, align: 'right', color: md.color });
      text(b ? fmtTime(b.time) + ' · ' + b.score + ' очк. · попыток: ' + b.runs : 'ещё не пройдено', 158, y + 8, { size: 5, color: b ? '#9fe8ff' : '#5c5670' });
    });

    panel(8, 92, 304, 74, '#7b5cff');
    text('ИСТОРИЯ', 14, 96, { size: 6, color: '#c9b8ff' });
    const names = Object.fromEntries(CHALLENGES.map(c => [c.id, c.name]));
    names.full = 'Забег на время';
    if (!d.history.length) text('Пока пусто. Пройди испытание — и результат появится здесь.', 14, 110, { size: 5, color: '#8a84a0' });
    d.history.slice(0, 6).forEach((h, k) => {
      const y = 108 + k * 9, dt = new Date(h.date);
      const ds = dt.toLocaleDateString('ru-RU') + ' ' + dt.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      text(ds, 14, y, { size: 5, color: '#8a84a0' });
      text(names[h.id] || h.id, 100, y, { size: 5 });
      text(fmtTime(h.time), 220, y, { size: 5, color: '#9fe8ff' });
      text(h.score + ' очк.', 306, y, { size: 5, align: 'right', color: '#ffd35c' });
    });
  },
};
