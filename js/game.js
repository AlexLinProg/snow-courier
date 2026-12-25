// Связывает логику, картинку и управление
(function () {
  'use strict';

  var canvas = document.getElementById('field');
  var statusEl = document.getElementById('status');
  var render = Render.create(canvas);

  var level = Engine.parseLevel(LEVELS[0]);
  var state = Engine.createState(level);
  var history = [];

  function popcount(n) {
    var c = 0;
    while (n) { c += n & 1; n >>= 1; }
    return c;
  }

  function updateStatus() {
    var text = 'Ходов: ' + (level.moves - state.t) + '   Посылки: ' +
      popcount(state.delivered) + ' из ' + level.doors.length;
    if (level.cap > 0) text += '   В санях: ' + state.load;
    if (Engine.isWon(level, state)) text = 'Всё развёз! Ходов осталось: ' + (level.moves - state.t);
    else if (Engine.isLost(level, state)) text = 'Ходы кончились. Отмени ход или начни заново';
    statusEl.textContent = text;
  }

  function redraw() {
    render.draw(level, state);
    updateStatus();
  }

  function act(a) {
    if (a === 'undo') {
      if (history.length) state = history.pop();
    } else if (a === 'restart') {
      history = [];
      state = Engine.createState(level);
    } else {
      var r = Engine.step(level, state, a);
      if (!r.ok) return;
      history.push(state);
      state = r.state;
    }
    redraw();
  }

  Input.attach({
    canvas: canvas,
    onAction: act,
    getSled: function () { return state; },
    cellFromPoint: render.cellFromPoint
  });

  render.resize(level);
  redraw();

  window.addEventListener('resize', function () {
    render.resize(level);
    redraw();
  });
})();
