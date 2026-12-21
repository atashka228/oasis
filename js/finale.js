'use strict';
// Финал: Зал Наследия. Архитектор предлагает контракт — правильный ответ «нет».
// Потом титры. Кто собрал все фрагменты — видит секретный эпилог.

const PAL_ARCH = { hair: '#e8e8e8', skin: '#e8c4a0', body: '#3a1a6a', legs: '#2a1050', visor: null };

const Finale = {
  playClock: true,
  enter(mode) {
    this.t = 0; this.state = 'walk'; this.signs = 0; this.flash = 0; this.roll = 0; this.runRes = null;
    this.p = { x: 160, y: 160, dir: 'up', moving: false }; this.anim = 0;
    this.arch = { x: 160, y: 78 };
    this.stars = Array.from({ length: 60 }, (_, i) => ({ x: hash2(i, 7) * W, y: hash2(i, 8) * H, s: hash2(i, 9) }));
    Sound.play(MUSIC.legacy);
    if (mode === 'epilogue') this.startEpilogue(); // приглашение Деда Пикселя после финала
  },
  allFrags() { return fragCount() === FRAGMENTS.length; },
  talk() {
    Over.push(Dialog, 'Архитектор', ['Три ключа. Ты прошёл весь путь, охотник.', 'Наследие — твоё. Весь НЕКСУС, каждый мир, каждый пиксель.', 'Осталась формальность. Подпиши контракт — и станешь его единственным владельцем.'], () =>
      Over.push(Choice, 'Архитектор', 'Контракт лежит на столе. Перо в твоей руке.', ['Подписать', 'Отказаться'], k => {
        if (k === 0) {
          this.signs++; this.flash = 1; Sound.sfx('slam'); Sound.sfx('deny');
          Over.push(Dialog, 'Архитектор', ['…Я тоже когда-то подписал такой контракт.', 'И потерял лучшего друга. Подумай ещё раз.'], () => { this.p.x = 160; this.p.y = 160; });
        } else {
          Sound.sfx('secret');
          if (!this.signs) giveAch('loyal');
          Over.push(Dialog, 'Архитектор', ['Правильно. Именно это я и надеялся услышать.', 'Я подписал такой же — и выдавил Оуэна из нашего мира. Ты бы так не сделал.', 'НЕКСУС твой. Только не забывай иногда его выключать.'], () => this.startCredits());
        }
      }));
  },
  startCredits() {
    this.state = 'credits'; this.roll = 0;
    const d0 = Save.data;
    if (!d0.ending.finale) {
      // первое прохождение: время от новой игры до отказа от контракта
      d0.firstRun = d0.clock;
      if (Online.enabled()) Online.submitFirst(d0.clock);
    }
    if (d0.run) this.runRes = Speedrun.finish();
    Save.data.ending = Object.assign({}, Save.data.ending, { finale: true });
    Save.write();
    Sound.play(MUSIC.finale);
    const d = Save.data, line = id => { const b = d.best[id]; return b ? fmtTime(b.time) + ' · ' + b.score + ' очк.' : '—'; };
    this.credits = [
      ['НЕКСУС', 14, '#ff2bd6'], ['Наследие Архитектора', 7, '#9fe8ff'], ['', 7],
      ['Охотник: ' + (d.nick || '—'), 7, '#ffd35c'], ['', 7],
      ...(this.runRes ? [['Забег на время: ' + fmtTime(this.runRes.t) + (this.runRes.newTime ? ' — РЕКОРД!' : ''), 7, '#ff7b3b'], ['', 7]] : []),
      ['Первое прохождение: ' + fmtTime(d.firstRun || 0), 6, '#ffd35c'],
      ['Гонка Колосса — ' + line('race'), 6], ['Отель «Полночь» — ' + line('hotel'), 6], ['Крепость — ' + line('fort'), 6], ['', 7],
      ['Фрагменты: ' + fragCount() + '/' + FRAGMENTS.length + ' (' + fragPercent() + '%)', 6, '#c9b8ff'],
      ['Достижения: ' + achCount() + '/' + ACHIEVEMENTS.length, 6, '#c9b8ff'],
      ['Всего очков: ' + totalScore(), 6, '#c9b8ff'], ['', 7],
      ['Гарри Лэнгфорд — Архитектор', 6], ['Оуэн Мэллори — его друг', 6], ['Клара — та, что ждала его на балу', 6],
      ['Ск4рлет — та, что вырубила купол', 6], ['Виктор Крейн — NOX Industries', 6], ['', 7],
      ['Сделано для поединка с Бемом', 6, '#3bff6b'], ['', 7], ['Спасибо за игру!', 9, '#ffd35c'],
    ];
  },
  startEpilogue() {
    this.state = 'epi'; this.t = 0;
    Save.data.ending = Object.assign({}, Save.data.ending, { epilogue: true });
    Save.write();
    Sound.play(MUSIC.title);
    Over.push(Dialog, 'Дед Пиксель', ['Узнал меня? Да, Дед Пиксель — это я. Оуэн Мэллори.', 'Я присматривал за охотниками. Ждал того, кто соберёт всю его жизнь — до последнего кадра.'], () =>
      Over.push(Dialog, 'Оуэн', ['Помнишь, я говорил, что Гарри должен мне обед? Так и не пришёл. Всё обещал — и всё откладывал.', 'Так что давай хоть мы с тобой пообедаем. По-настоящему.', 'Игра — это прекрасно. Но обед с другом — лучше любой игры.'], () => { this.state = 'end'; this.t = 0; }));
  },
  update(dt) {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.state === 'walk') {
      if (tap('back')) { Game.go(Hub, 'resume'); return; }
      const p = this.p, sp = 60 * dt;
      let dx = 0, dy = 0;
      if (held('left')) dx -= 1; if (held('right')) dx += 1;
      if (held('up')) dy -= 1; if (held('down')) dy += 1;
      p.moving = !!(dx || dy);
      if (dx) p.dir = dx < 0 ? 'left' : 'right'; else if (dy) p.dir = dy < 0 ? 'up' : 'down';
      p.x = clamp(p.x + dx * sp, 40, 280); p.y = clamp(p.y + dy * sp, 96, 170);
      if (p.moving) this.anim += dt * 8;
      this.near = Math.hypot(p.x - this.arch.x, p.y - this.arch.y) < 26;
      if (this.near && tap('act')) this.talk();
      return;
    }
    if (this.state === 'credits') {
      this.roll += dt * (held('act') ? 60 : 16);
      const total = this.credits.length * 14 + H;
      if (this.roll > total || tap('back')) {
        if (this.allFrags()) this.startEpilogue();
        else { this.state = 'end'; this.t = 0; }
      }
      return;
    }
    if (this.state === 'end' && this.t > 1.5 && (tap('act') || tap('back'))) Game.go(Hub, 'resume');
  },
  draw() {
    if (this.state === 'epi' || (this.state === 'end' && Save.data.ending && Save.data.ending.epilogue && this.allFrags())) return this.drawDiner();
    rect(0, 0, W, H, '#05030c');
    for (const s of this.stars) rect(s.x, s.y, 1, 1, (this.t * 2 + s.s * 9 | 0) % 4 ? '#4a4470' : '#c9c0e8');
    if (this.state === 'credits' || this.state === 'end') return;
    // врата с тремя ключами
    rect(110, 10, 100, 50, '#1a1030'); rect(114, 14, 92, 46, '#0a0618');
    ['ruby', 'sapphire', 'diamond'].forEach((k, i) => {
      const x = 132 + i * 28, glow = 0.5 + Math.sin(this.t * 3 + i) * 0.3;
      rect(x - 6, 24, 12, 12, 'rgba(255,255,255,' + glow * 0.15 + ')'); drawKey(x - 5, 27, KEY_COLORS[k]);
    });
    // пол-зеркало
    rect(30, 88, 260, 2, '#7b5cff');
    for (let i = 0; i < 9; i++) rect(30, 92 + i * 10, 260, 1, 'rgba(123,92,255,' + (0.25 - i * 0.025) + ')');
    // стол с контрактом
    rect(178, 76, 26, 8, '#5a3d26'); rect(184, 72, 12, 5, '#e8e0c8'); rect(186, 73, 8, 1, '#8a8070'); rect(186, 75, 6, 1, '#8a8070');
    const ppl = [{ x: this.arch.x, y: this.arch.y, dir: 'down', frame: 0, pal: PAL_ARCH }, { ...this.p, pal: PAL.hero, frame: this.p.moving ? (this.anim | 0) : 0 }];
    ppl.sort((a, b) => a.y - b.y);
    for (const q of ppl) drawChar(q.x, q.y, q.dir, q.frame, q.pal);
    if (this.flash > 0) rect(0, 0, W, H, 'rgba(255,32,32,' + this.flash * 0.5 + ')');
  },
  drawDiner() {
    // всё поднято наверх, чтобы диалог внизу не закрывал героев
    rect(0, 0, W, H, '#2a1a14');
    rect(40, 6, 240, 44, '#ffb070'); rect(40, 32, 240, 18, '#ff8a5c');
    for (let i = 0; i < 12; i++) { const h = 18 + (hash2(i, 3) * 16 | 0); rect(44 + i * 20, 50 - h, 14, h, '#3a2030'); }
    rect(40, 6, 240, 2, '#5a3a2a'); rect(158, 6, 4, 44, '#5a3a2a'); rect(40, 48, 240, 3, '#5a3a2a');
    for (let x = 0; x < W; x += 16) for (let y = 56; y < H; y += 16) rect(x, y, 16, 16, (x / 16 + (y - 56) / 16) % 2 ? '#e8e0c8' : '#2a2a2a');
    rect(110, 76, 100, 8, '#c83a3a'); rect(156, 84, 8, 16, '#5a5a5a');
    rect(130, 70, 12, 6, '#e8e0c8'); rect(176, 70, 12, 6, '#e8e0c8'); // тарелки
    rect(133, 68, 6, 3, '#c8803a'); rect(179, 68, 6, 3, '#3bff6b');
    drawChar(100, 90, 'right', 0, PAL.hero);
    drawChar(220, 90, 'left', 0, PAL.old);
  },
  ui() {
    if (this.state === 'walk') {
      text('ЗАЛ НАСЛЕДИЯ', 160, 64, { size: 6, align: 'center', color: '#c9b8ff' });
      if (this.near && !Over.stack.length) text('[E] Говорить: Архитектор', 160, 46 + 50, { size: 5, align: 'center', color: '#ffd35c' });
      text('Esc — вернуться в город', 160, 172, { size: 4.5, align: 'center', color: '#5c5670' });
    }
    if (this.state === 'credits') {
      let y = H - this.roll;
      for (const [s, size, color] of this.credits) {
        if (y > -20 && y < H) text(s, 160, y, { size, align: 'center', color: color || '#e8e0c8' });
        y += size + 8;
      }
      text('держи E — быстрее', 316, 172, { size: 4.5, align: 'right', color: '#5c5670' });
    }
    if (this.state === 'end') {
      const epi = Save.data.ending && Save.data.ending.epilogue && this.allFrags();
      if (epi) {
        text('КОНЕЦ', 160, 150, { size: 10, align: 'center', color: '#ffd35c', shadow: true });
        text('…а теперь позвони другу', 160, 164, { size: 5, align: 'center', color: '#fff', shadow: true });
      } else {
        text('КОНЕЦ', 160, 60, { size: 16, align: 'center', color: '#ffd35c' });
        text('Фрагменты: ' + fragCount() + '/' + FRAGMENTS.length, 160, 90, { size: 7, align: 'center', color: '#c9b8ff' });
        text('Говорят, тот, кто соберёт всю жизнь Архитектора,', 160, 108, { size: 5, align: 'center', color: '#8a84a0' });
        text('увидит ещё одну сцену.', 160, 117, { size: 5, align: 'center', color: '#8a84a0' });
      }
      if (this.t > 1.5) text('E — в город', 160, epi ? 6 : 150, { size: 5, align: 'center', color: '#5c5670' });
    }
  },
};
