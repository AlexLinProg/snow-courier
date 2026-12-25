// Прогресс: сколько уровней открыто и лучший результат по каждому
(function (root) {
  'use strict';

  var KEY = 'snow-courier';

  function load() {
    var data = null;
    try {
      data = JSON.parse(root.localStorage.getItem(KEY));
    } catch (e) {
      // приватный режим или битые данные - просто начинаем с нуля
    }
    if (!data || typeof data !== 'object') data = {};
    if (typeof data.open !== 'number') data.open = 1;
    if (!data.best || typeof data.best !== 'object') data.best = {};
    return data;
  }

  function save(data) {
    try {
      root.localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {
      // не сохранилось - не страшно
    }
  }

  // уровень index пройден за moves ходов, возвращает true, если это новый рекорд
  function win(data, index, moves, total) {
    data.open = Math.min(total, Math.max(data.open, index + 2));
    var old = data.best[index];
    var record = !old || moves < old;
    if (record) data.best[index] = moves;
    save(data);
    return record;
  }

  root.Progress = { load: load, save: save, win: win };
})(this);
