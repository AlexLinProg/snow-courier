// Логика игры без отрисовки, чтобы гонять её и в браузере, и в node
(function (root) {
  'use strict';

  var DIRS = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0]
  };

  var ARROWS = { '^': 'up', 'v': 'down', '<': 'left', '>': 'right' };
  var OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

  function isDigit(ch) {
    return ch >= '0' && ch <= '9';
  }

  function isTrack(ch) {
    return ch === '=' || ch === '|' || isDigit(ch);
  }

  function parseLevel(def) {
    var rows = def.map;
    var h = rows.length;
    var w = 0;
    rows.forEach(function (r) { w = Math.max(w, r.length); });

    var cells = [];
    var doors = [];
    var start = null;

    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var ch = rows[y][x] || '#';
        var cell = { ch: ch, type: 'wall' };
        if (ch === '.') {
          cell.type = 'road';
        } else if (ch === 'S') {
          cell.type = 'depot';
          start = { x: x, y: y };
        } else if (ch === 'D') {
          cell.type = 'depot';
        } else if (ch === 'o') {
          cell.type = 'door';
          cell.door = doors.length;
          doors.push({ x: x, y: y });
        } else if (ARROWS[ch]) {
          cell.type = 'oneway';
          cell.dir = ARROWS[ch];
        } else if (ch >= '0' && ch <= '9') {
          var c = (def.cross || {})[ch];
          if (!c) throw new Error('нет цикла для переезда ' + ch + ' в уровне ' + def.name);
          cell.type = 'cross';
          cell.cross = { id: ch, open: c.open, closed: c.closed, shift: c.shift || 0 };
          // рельсы идут поперёк дороги, это нужно только для рисования
          cell.vertical = isTrack(rows[y - 1] && rows[y - 1][x]) || isTrack(rows[y + 1] && rows[y + 1][x]);
        } else if (ch === '=' || ch === '|') {
          cell.type = 'rail';
        }
        cells.push(cell);
      }
    }

    if (!start) throw new Error('нет старта в уровне ' + def.name);

    return {
      name: def.name,
      hint: def.hint || '',
      w: w,
      h: h,
      cells: cells,
      doors: doors,
      start: start,
      moves: def.moves,
      // 0 - без ограничения, везём всё сразу
      cap: def.cap || 0
    };
  }

  function cellAt(level, x, y) {
    if (x < 0 || y < 0 || x >= level.w || y >= level.h) return null;
    return level.cells[y * level.w + x];
  }

  // переезд открыт в момент t (t - сколько ходов уже сделано)
  function isOpen(cross, t) {
    var period = cross.open + cross.closed;
    return (t + cross.shift) % period < cross.open;
  }

  // через сколько ходов переезд переключится
  function crossTimer(cross, t) {
    var period = cross.open + cross.closed;
    var phase = (t + cross.shift) % period;
    return phase < cross.open ? cross.open - phase : period - phase;
  }

  function passable(cell, t) {
    if (!cell) return false;
    if (cell.type === 'wall' || cell.type === 'rail') return false;
    if (cell.type === 'cross') return isOpen(cell.cross, t);
    return true;
  }

  function createState(level) {
    return {
      x: level.start.x,
      y: level.start.y,
      t: 0,
      delivered: 0,
      load: fullLoad(level)
    };
  }

  function fullLoad(level) {
    return level.cap > 0 ? level.cap : level.doors.length;
  }

  function allDelivered(level, s) {
    return s.delivered === (1 << level.doors.length) - 1;
  }

  function isWon(level, s) {
    return allDelivered(level, s);
  }

  function isLost(level, s) {
    return !isWon(level, s) && s.t >= level.moves;
  }

  // Возвращает { ok, state, events } или { ok: false, reason }
  function step(level, s, action) {
    if (isWon(level, s) || isLost(level, s)) return { ok: false, reason: 'over' };

    var from = cellAt(level, s.x, s.y);

    if (action === 'wait') {
      // стоять на переезде, когда он закрывается, нельзя
      if (from.type === 'cross' && !isOpen(from.cross, s.t + 1)) return { ok: false, reason: 'cross' };
      return { ok: true, state: { x: s.x, y: s.y, t: s.t + 1, delivered: s.delivered, load: s.load }, events: [] };
    }

    var d = DIRS[action];
    if (!d) return { ok: false, reason: 'bad-action' };

    // с односторонней улицы съезжаем только по стрелке
    if (from.type === 'oneway' && from.dir !== action) return { ok: false, reason: 'oneway' };

    var nx = s.x + d[0];
    var ny = s.y + d[1];
    var to = cellAt(level, nx, ny);
    if (!to || to.type === 'wall' || to.type === 'rail') return { ok: false, reason: 'wall' };
    // на одностороннюю можно свернуть сбоку, но не въехать навстречу
    if (to.type === 'oneway' && to.dir === OPPOSITE[action]) return { ok: false, reason: 'oneway' };
    if (!passable(to, s.t + 1)) return { ok: false, reason: 'cross' };

    var ns = { x: nx, y: ny, t: s.t + 1, delivered: s.delivered, load: s.load };
    var events = [];

    if (to.type === 'door') {
      var bit = 1 << to.door;
      if (!(ns.delivered & bit)) {
        if (ns.load > 0) {
          ns.delivered |= bit;
          ns.load--;
          events.push({ type: 'deliver', door: to.door });
        } else {
          events.push({ type: 'empty', door: to.door });
        }
      }
    } else if (to.type === 'depot' && level.cap > 0 && ns.load < level.cap) {
      ns.load = level.cap;
      events.push({ type: 'refill' });
    }

    return { ok: true, state: ns, events: events };
  }

  var Engine = {
    DIRS: DIRS,
    parseLevel: parseLevel,
    cellAt: cellAt,
    isOpen: isOpen,
    crossTimer: crossTimer,
    createState: createState,
    fullLoad: fullLoad,
    step: step,
    isWon: isWon,
    isLost: isLost
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  else root.Engine = Engine;
})(this);
