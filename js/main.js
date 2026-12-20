'use strict';
Save.load();
Sound.setMuted(Save.data.muted);
Game.set(Title);
Online.flush(); // отправить то, что не ушло в прошлый раз
requestAnimationFrame(t => { lastT = t; frame(t); });
