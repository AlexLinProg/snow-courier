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
          cell.type = 'road';
          start = { x: x, y: y };
        } else if (ch === 'o') {
          cell.type = 'door';
          cell.door = doors.length;
          doors.push({ x: x, y: y });
        } else if (ARROWS[ch]) {
          cell.type = 'oneway';
          cell.dir = ARROWS[ch];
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
      moves: def.moves
    };
  }

  function cellAt(level, x, y) {
    if (x < 0 || y < 0 || x >= level.w || y >= level.h) return null;
    return level.cells[y * level.w + x];
  }

  function createState(level) {
    return {
      x: level.start.x,
      y: level.start.y,
      t: 0,
      delivered: 0
    };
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

    var d = DIRS[action];
    if (!d) return { ok: false, reason: 'bad-action' };

    // с односторонней улицы съезжаем только по стрелке
    var from = cellAt(level, s.x, s.y);
    if (from.type === 'oneway' && from.dir !== action) return { ok: false, reason: 'oneway' };

    var nx = s.x + d[0];
    var ny = s.y + d[1];
    var to = cellAt(level, nx, ny);
    if (!to || to.type === 'wall') return { ok: false, reason: 'wall' };
    if (to.type === 'oneway' && to.dir !== action) return { ok: false, reason: 'oneway' };

    var ns = { x: nx, y: ny, t: s.t + 1, delivered: s.delivered };
    var events = [];

    if (to.type === 'door') {
      var bit = 1 << to.door;
      if (!(ns.delivered & bit)) {
        ns.delivered |= bit;
        events.push({ type: 'deliver', door: to.door });
      }
    }

    return { ok: true, state: ns, events: events };
  }

  var Engine = {
    DIRS: DIRS,
    parseLevel: parseLevel,
    cellAt: cellAt,
    createState: createState,
    step: step,
    isWon: isWon,
    isLost: isLost
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  else root.Engine = Engine;
})(this);
