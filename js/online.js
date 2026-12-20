'use strict';
// Онлайн-таблица рекордов на Supabase: анонимный вход, отправка результатов, таблица и призрак лидера.
// Результаты сначала кладутся в очередь в localStorage — если интернета нет, отправятся позже.

const Online = {
  SESSION: 'mirage.online.session',
  OUTBOX: 'mirage.online.outbox',
  busy: false,
  ghostCache: null,

  enabled() { return !!(ONLINE_CONFIG.url && ONLINE_CONFIG.key); },
  load(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } },
  store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* без очереди */ } },

  async http(path, body, token) {
    const headers = { apikey: ONLINE_CONFIG.key, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(ONLINE_CONFIG.url.replace(/\/+$/, '') + path, { method: 'POST', headers, body: JSON.stringify(body || {}) });
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      const e = new Error((data && (data.message || data.msg || data.error_description || data.error)) || 'HTTP ' + r.status);
      e.status = r.status;
      throw e;
    }
    return data;
  },
  // Анонимный аккаунт Supabase: создаётся один раз и хранится в браузере.
  async token() {
    const now = Date.now() / 1000;
    let s = this.load(this.SESSION, null);
    if (s && s.exp > now + 60) return s.access;
    let d;
    if (s) {
      try { d = await this.http('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh }); }
      catch (e) { if (!e.status) throw e; } // нет сети — пробуем позже; протухший токен — входим заново
    }
    if (!d) d = await this.http('/auth/v1/signup', {});
    s = { access: d.access_token, refresh: d.refresh_token, exp: d.expires_at || now + d.expires_in };
    this.store(this.SESSION, s);
    return s.access;
  },
  async rpc(name, args, auth) {
    return this.http('/rest/v1/rpc/' + name, args, auth ? await this.token() : null);
  },
  profile(nick = Save.data.nick) { return this.rpc('set_profile', { p_nick: nick, p_frags: fragCount(), p_ach: achCount() }, true); },

  // Понятное сообщение об ошибке для игрока.
  explain(e) {
    const m = String(e && e.message || e);
    if (!e || !e.status) return 'Нет связи с сервером';
    if (m.includes('nick_taken')) return 'Этот ник уже занят другим игроком — выбери другой';
    if (m.includes('already_done')) return 'Первое прохождение засчитывается только один раз';
    if (/anonymous/i.test(m)) return 'В Supabase не включён анонимный вход (см. README)';
    if (m.includes('bad_time') || m.includes('bad_stats')) return 'Сервер не принял результат: он выглядит невозможным';
    if (m.includes('Could not find the function')) return 'На сервере не выполнен supabase/schema.sql';
    return 'Ошибка сервера: ' + m.slice(0, 60);
  },

  submit(id, time, stats, ghost) {
    if (!this.enabled() || !Save.data.nick) return;
    const box = this.load(this.OUTBOX, []);
    box.push({ id, time: Math.round(time * 100) / 100, stats, ghost: ghost || null });
    this.store(this.OUTBOX, box.slice(-20));
    this.flush();
  },
  submitFirst(t) { this.submit('first', t, {}); },
  async flush() {
    if (!this.enabled() || !Save.data.nick || this.busy) return;
    const box = this.load(this.OUTBOX, []);
    if (!box.length) return;
    this.busy = true;
    try {
      await this.profile();
      while (box.length) {
        const r = box[0];
        try {
          const score = await this.rpc('submit_run', { p_challenge: r.id, p_time: r.time, p_stats: r.stats, p_ghost: r.ghost }, true);
          Game.toast('Онлайн-таблица: результат принят (' + score + ' очк.)');
        } catch (e) {
          if (!e.status) throw e;                                      // нет сети — оставим в очереди
          if (String(e.message).includes('too_fast')) { setTimeout(() => this.flush(), 11000); break; }
          if (String(e.message).includes('already_done')) { box.shift(); this.store(this.OUTBOX, box); continue; } // тихо: первое уже засчитано
          Game.toast(this.explain(e));                                  // сервер отказал — не повторяем
        }
        box.shift(); this.store(this.OUTBOX, box);
        this.ghostCache = null;
      }
    } catch (e) {
      Game.toast(this.explain(e));
    } finally { this.busy = false; }
  },
  board(id) { return id === 'all' ? this.rpc('get_overall', {}, false) : this.rpc('get_board', { p_challenge: id }, false); },
  // Призрак самого быстрого соперника для гонки; кэш на минуту.
  async ghost() {
    if (!this.enabled()) return null;
    if (this.ghostCache && Date.now() - this.ghostCache.at < 60000) return this.ghostCache.g;
    const rows = await this.rpc('get_ghost', { p_challenge: 'race' }, true);
    const r = rows && rows[0];
    const g = r && r.ghost && r.ghost.pts ? { nick: r.nick, time: r.best_time, hz: r.ghost.hz, pts: r.ghost.pts } : null;
    this.ghostCache = { at: Date.now(), g };
    return g;
  },
};

const OnlineBoard = {
  TABS: [['all', 'Общий зачёт'], ['race', 'Гонка Колосса'], ['hotel', 'Отель «Полночь»'], ['fort', 'Крепость'], ['first', 'Первое прохождение'], ['full', 'Забег на время']],
  enter(back) { this.back = back || Title; this.tab = 0; this.load(); },
  load() {
    this.rows = null; this.err = '';
    if (!Online.enabled()) { this.err = 'Онлайн-таблица не настроена: заполни js/config.js (см. README)'; return; }
    const tab = this.tab;
    Online.flush();
    Online.board(this.TABS[tab][0])
      .then(rows => { if (this.tab === tab) this.rows = rows || []; })
      .catch(e => { if (this.tab === tab) this.err = Online.explain(e); });
  },
  update() {
    const n = this.TABS.length;
    if (tap('left')) { this.tab = (this.tab + n - 1) % n; Sound.sfx('blip'); this.load(); }
    if (tap('right')) { this.tab = (this.tab + 1) % n; Sound.sfx('blip'); this.load(); }
    if (tap('back') || tap('act')) Game.go(Records, this.back);
  },
  draw() { Records.draw(); },
  ui() {
    text('ОНЛАЙН-ТАБЛИЦА', 160, 5, { size: 8, align: 'center', color: '#ffd35c' });
    text('◀ ' + this.TABS[this.tab][1] + ' ▶', 160, 18, { size: 7, align: 'center', color: '#9fe8ff' });
    panel(8, 30, 304, 134, '#ff2bd6');
    const all = this.TABS[this.tab][0] === 'all', y0 = 36;
    const cols = all ? ['#', 'Ник', 'Очки', 'Испытания', 'Фрагменты'] : ['#', 'Ник', 'Время', 'Очки', 'Фрагменты'];
    const xs = [14, 30, 130, 190, 250];
    cols.forEach((c, i) => text(c, xs[i], y0, { size: 5, color: '#8a84a0' }));
    if (this.err) wrapText(this.err, 280, 6).forEach((l, k) => text(l, 160, 80 + k * 10, { size: 6, align: 'center', color: '#ff7b8b' }));
    else if (!this.rows) text('Загрузка…', 160, 90, { size: 6, align: 'center', color: '#8a84a0' });
    else if (!this.rows.length) text('Пока никого. Пройди испытание первым!', 160, 90, { size: 6, align: 'center', color: '#8a84a0' });
    else this.rows.slice(0, 12).forEach((r, k) => {
      const y = y0 + 11 + k * 10, me = r.nick === Save.data.nick, col = me ? '#ffd35c' : k === 0 ? '#3bff6b' : '#e8e0c8';
      const pct = Math.round(r.frags / FRAGMENTS.length * 100) + '%';
      const md = medalText(this.TABS[this.tab][0], r.best_time);
      const vals = all ? [k + 1, r.nick, r.total, r.done + '/3', pct] : [k + 1, r.nick, fmtTime(r.best_time) + (md ? ' ●' : ''), r.best_score, pct];
      vals.forEach((v, i) => text(String(v), xs[i], y, { size: 5.5, color: col }));
    });
    text('←/→ — раздел · E/Esc — назад', 160, 170, { size: 5, align: 'center', color: '#8a84a0' });
  },
};
