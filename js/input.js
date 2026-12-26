// Управление: свайпы и тапы по полю, клавиатура, кнопки под полем.
// Наружу отдаёт только названия действий: up, down, left, right, wait, undo, restart, menu
(function (root) {
  'use strict';

  var KEYS = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
    W: 'up', S: 'down', A: 'left', D: 'right',
    // русская раскладка, чтобы не переключать
    'ц': 'up', 'ы': 'down', 'ф': 'left', 'в': 'right',
    ' ': 'wait', z: 'undo', Z: 'undo', 'я': 'undo', r: 'restart', R: 'restart', 'к': 'restart',
    m: 'menu', M: 'menu', 'ь': 'menu'
  };

  var SWIPE = 24; // пикселей, меньше - это тап

  // canvas - поле, getSled() - где сани, cellFromPoint(px, py) - клетка под пальцем
  function attach(opts) {
    var canvas = opts.canvas;
    var send = opts.onAction;
    var start = null;

    canvas.addEventListener('pointerdown', function (e) {
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    canvas.addEventListener('pointerup', function (e) {
      if (!start || start.id !== e.pointerId) return;
      var dx = e.clientX - start.x;
      var dy = e.clientY - start.y;
      start = null;

      if (Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE) {
        if (Math.abs(dx) > Math.abs(dy)) send(dx > 0 ? 'right' : 'left');
        else send(dy > 0 ? 'down' : 'up');
        return;
      }

      // тап по соседней клетке - едем туда, по саням - стоим на месте
      var c = opts.cellFromPoint(e.clientX, e.clientY);
      var s = opts.getSled();
      var ddx = c.x - s.x, ddy = c.y - s.y;
      if (ddx === 0 && ddy === 0) send('wait');
      else if (Math.abs(ddx) + Math.abs(ddy) === 1) {
        if (ddx === 1) send('right');
        else if (ddx === -1) send('left');
        else if (ddy === 1) send('down');
        else send('up');
      }
    });

    canvas.addEventListener('pointercancel', function () { start = null; });

    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // пробел на кнопке в фокусе должен нажать кнопку, а не ждать
      if (e.key === ' ' && e.target && e.target.tagName === 'BUTTON') return;
      var act = KEYS[e.key];
      if (!act) return;
      e.preventDefault();
      send(act);
    });

    var buttons = document.querySelectorAll('[data-act]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        send(this.getAttribute('data-act'));
      });
    }
  }

  root.Input = { attach: attach };
})(this);
