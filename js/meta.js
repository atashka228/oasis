'use strict';
// Медали, достижения и загадки врат.

// Пороги медалей по времени, секунды: золото, серебро, бронза.
const MEDALS = { race: [16, 20, 28], hotel: [55, 70, 95], fort: [40, 55, 80] };
const MEDAL_NAMES = ['ЗОЛОТО', 'СЕРЕБРО', 'БРОНЗА'];
const MEDAL_COLORS = ['#ffd35c', '#d8e0f0', '#d8884a'];
// Индекс медали (0 — золото) или -1.
function medalOf(id, t) {
  const m = MEDALS[id];
  if (!m || t == null) return -1;
  return m.findIndex(lim => t <= lim);
}
function medalText(id, t) {
  const k = medalOf(id, t);
  return k < 0 ? null : { name: MEDAL_NAMES[k], color: MEDAL_COLORS[k] };
}

const ACHIEVEMENTS = [
  { id: 'race_clean', title: 'Чистый заезд', desc: 'Пройти гонку без единого удара' },
  { id: 'colossus', title: 'Лицом к страху', desc: 'Пять раз попасть в лапы Колосса' },
  { id: 'hotel_brave', title: 'Не страшно', desc: 'Пройти отель без единого испуга' },
  { id: 'hotel_ontime', title: 'Вовремя', desc: 'Пройти отель, ни разу не опоздав' },
  { id: 'lost', title: 'Бесконечный коридор', desc: 'Семь раз пройти коридор по кругу' },
  { id: 'fort_flawless', title: 'Неуязвимый квадрат', desc: 'Пройти «Крепость» без смертей' },
  { id: 'fort_crown', title: 'Король и создатель', desc: 'Вернуть корону и найти имя за один заход' },
  { id: 'perfect', title: 'Лишняя жизнь', desc: 'Пройти «Звездопад» без единой ошибки' },
  { id: 'loyal', title: 'Не продаётся', desc: 'Отказаться от контракта с первого раза' },
  { id: 'explorer', title: 'Следопыт', desc: 'Найти оба тайника в городе' },
  { id: 'archivist', title: 'Вся жизнь', desc: 'Собрать все фрагменты' },
  { id: 'golden', title: 'Золотой охотник', desc: 'Золото во всех трёх испытаниях' },
  { id: 'speedrun', title: 'Против часов', desc: 'Завершить забег на время' },
];
const ACH_POINTS = 100;
const achCount = () => ACHIEVEMENTS.filter(a => Save.data.ach[a.id]).length;
function giveAch(id) {
  if (Save.data.ach[id]) return false;
  const a = ACHIEVEMENTS.find(x => x.id === id);
  if (!a) return false;
  Save.data.ach[id] = Date.now();
  Save.write();
  Sound.sfx('record');
  Game.toast('Достижение: «' + a.title + '» (+' + ACH_POINTS + ')');
  if (Online.enabled()) Online.profile().catch(() => {});
  return true;
}
// После любого результата: золото во всех трёх испытаниях.
function checkGolden() {
  if (['race', 'hotel', 'fort'].every(id => Save.data.best[id] && medalOf(id, Save.data.best[id].time) === 0)) giveAch('golden');
}

// Загадки врат: как стихи Архитектора в фильме, ведут к нужному воспоминанию.
const RIDDLES = {
  1: ['Рубиновый ключ хранит дорога,', 'где гонщиков было слишком много.', 'Но кто ни разу не глядел назад —', 'тот не найдёт ни ключ, ни клад.'],
  2: ['Сапфир — в часах, что встали навсегда.', 'Опоздавший не успеет никогда,', 'пока не выключит своё «потом»', 'и не шагнёт над бездной в вальс вдвоём.'],
  3: ['Алмаз — у мастера, что имя скрыл', 'в той комнате, где ты ещё не был.', 'Возьми с собой ту точку, что незрима, —', 'и стену ты пройдёшь, как дверь, неуязвимо.'],
};

// Забег на время: ключи на время забега обнуляются, после финала или отмены — возвращаются.
const Speedrun = {
  start() {
    const d = Save.data;
    d.run = { t: 0, bak: { keys: { ...d.keys }, hub: d.hub } };
    d.keys = { ruby: false, sapphire: false, diamond: false };
    d.hub = null; Hub.p = null;
    Save.write();
    Game.go(Hub);
  },
  restore() {
    const d = Save.data, b = d.run.bak.keys;
    for (const k in d.keys) d.keys[k] = d.keys[k] || b[k];
    d.run = null;
  },
  stop() { if (Save.data.run) { this.restore(); Save.write(); } },
  // Возвращает итог забега; вызывается из финала после отказа от контракта.
  finish() {
    const t = Save.data.run.t;
    this.restore();
    const res = recordResult('full', t, Math.max(100, Math.round(6000 - t * 10)), {});
    giveAch('speedrun');
    return { t, ...res };
  },
};

// Строка про медаль на экране итогов: какая получена или сколько нужно до бронзы.
function medalLine(id, t, y) {
  const k = medalOf(id, t), m = MEDALS[id];
  if (k >= 0) text('Медаль: ● ' + MEDAL_NAMES[k] + (k > 0 ? '  (до ' + MEDAL_NAMES[k - 1].toLowerCase() + 'а: ' + fmtTime(m[k - 1]) + ')' : ''), 60, y, { size: 5.5, color: MEDAL_COLORS[k] });
  else text('Медали нет · бронза — быстрее ' + fmtTime(m[2]), 60, y, { size: 5.5, color: '#8a84a0' });
}
