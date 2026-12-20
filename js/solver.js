// Поиск в ширину по состояниям: самый короткий путь до победы.
// Нужен для проверки уровней и для подсказки в игре.
(function (root) {
  'use strict';

  var E = root.Engine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  var ACTIONS = ['up', 'down', 'left', 'right', 'wait'];

  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  // общий период всех переездов, дальше картина повторяется
  function crossPeriod(level) {
    var p = 1;
    level.cells.forEach(function (c) {
      if (c.type === 'cross') {
        var q = c.cross.open + c.cross.closed;
        p = p / gcd(p, q) * q;
      }
    });
    return p;
  }

  function key(s, period) {
    return s.x + ',' + s.y + ',' + s.delivered + ',' + s.load + ',' + (s.t % period);
  }

  // from - состояние, с которого ищем (по умолчанию старт уровня)
  function solve(level, from, limit) {
    var start = from || E.createState(level);
    var period = crossPeriod(level);
    var maxT = limit || level.moves;
    if (E.isWon(level, start)) return { moves: 0, path: [] };

    var seen = {};
    seen[key(start, period)] = true;
    var queue = [{ s: start, prev: null, a: null }];
    var head = 0;

    while (head < queue.length) {
      var node = queue[head++];
      if (node.s.t >= maxT) continue;
      for (var i = 0; i < ACTIONS.length; i++) {
        var r = E.step(level, node.s, ACTIONS[i]);
        if (!r.ok) continue;
        var k = key(r.state, period);
        if (seen[k]) continue;
        seen[k] = true;
        var next = { s: r.state, prev: node, a: ACTIONS[i] };
        if (E.isWon(level, r.state)) return { moves: r.state.t - start.t, path: unwind(next), visited: queue.length };
        queue.push(next);
      }
    }
    return null;
  }

  function unwind(node) {
    var path = [];
    while (node.prev) {
      path.push(node.a);
      node = node.prev;
    }
    return path.reverse();
  }

  var Solver = { solve: solve, crossPeriod: crossPeriod };

  if (typeof module !== 'undefined' && module.exports) module.exports = Solver;
  else root.Solver = Solver;
})(this);
