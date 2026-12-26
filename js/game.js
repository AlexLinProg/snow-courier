// Связывает логику, картинку, управление и экраны
(function () {
  'use strict';

  var canvas = document.getElementById('field');
  var statusEl = document.getElementById('status');
  var titleEl = document.getElementById('level-title');
  var hintEl = document.getElementById('hint');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var overlayBody = document.getElementById('overlay-body');
  var render = Render.create(canvas);

  var progress = Progress.load();
  var index = 0;
  var level = null;
  var state = null;
  var history = [];

  // анимация: сани едут между клетками, упираются, доставка вспыхивает
  var MOVE_MS = 120;
  var BUMP_MS = 160;
  var FLASH_MS = 600;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var move = null;
  var bump = null;
  var flashes = [];
  var raf = 0;
  var endTimer = 0;

  function popcount(n) {
    var c = 0;
    while (n) { c += n & 1; n >>= 1; }
    return c;
  }

  function updateStatus() {
    var text = 'Ходов: ' + (level.moves - state.t) + '   Посылки: ' +
      popcount(state.delivered) + ' из ' + level.doors.length;
    if (level.cap > 0) text += '   В санях: ' + state.load;
    statusEl.textContent = text;
  }

  function ease(p) {
    return 1 - (1 - p) * (1 - p);
  }

  function frame(now) {
    raf = 0;
    var fx = { now: now, snow: !reduced, flashes: [] };
    var busy = !reduced; // снег идёт всё время

    if (move) {
      var p = (now - move.start) / MOVE_MS;
      if (p < 1 && !reduced) {
        p = ease(p);
        fx.sx = move.x + (state.x - move.x) * p;
        fx.sy = move.y + (state.y - move.y) * p;
        busy = true;
      } else move = null;
    }

    if (bump) {
      var q = (now - bump.start) / BUMP_MS;
      if (q < 1 && !reduced) {
        var off = Math.sin(q * Math.PI) * 0.12;
        fx.sx = state.x + bump.dx * off;
        fx.sy = state.y + bump.dy * off;
        busy = true;
      } else bump = null;
    }

    flashes = flashes.filter(function (f) { return now - f.start < FLASH_MS; });
    flashes.forEach(function (f) {
      fx.flashes.push({ x: f.x, y: f.y, p: (now - f.start) / FLASH_MS });
      busy = true;
    });

    render.draw(level, state, fx);
    if (busy) raf = requestAnimationFrame(frame);
  }

  function redraw() {
    updateStatus();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function startLevel(i) {
    index = i;
    level = Engine.parseLevel(LEVELS[i]);
    state = Engine.createState(level);
    history = [];
    move = bump = null;
    flashes = [];
    clearTimeout(endTimer);
    titleEl.textContent = (i + 1) + '. ' + level.name;
    hintEl.textContent = level.hint;
    hideOverlay();
    render.resize(level);
    redraw();
  }

  // --- экраны поверх поля ---

  function button(text, onClick, extra) {
    var b = document.createElement('button');
    b.textContent = text;
    b.className = 'btn' + (extra ? ' ' + extra : '');
    b.onclick = onClick;
    return b;
  }

  function showOverlay(title, text, buttons, kind) {
    overlayTitle.textContent = title;
    overlayText.textContent = text || '';
    overlayBody.innerHTML = '';
    overlayBody.className = 'overlay-body' + (kind ? ' ' + kind : '');
    buttons.forEach(function (b) { overlayBody.appendChild(b); });
    overlay.hidden = false;
    if (buttons[0] && buttons[0].focus) buttons[0].focus();
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  function showMenu() {
    var list = LEVELS.map(function (def, i) {
      var best = progress.best[i];
      var label = (i + 1) + '. ' + def.name + (best ? '  ·  ' + best + ' ход.' : '');
      var b = button(label, function () { startLevel(i); }, best ? 'done' : '');
      if (i >= progress.open) {
        b.disabled = true;
        b.textContent = (i + 1) + '. ...';
      }
      return b;
    });
    showOverlay('Уровни', 'Следующий открывается, когда пройден предыдущий.', list, 'menu');
  }

  function showWin() {
    var used = state.t;
    var record = Progress.win(progress, index, used, LEVELS.length);
    var last = index === LEVELS.length - 1;
    var text = 'Ходов потрачено: ' + used + ' из ' + level.moves + '.';
    if (record) text += ' Это твой лучший результат.';
    else text += ' Лучший: ' + progress.best[index] + '.';
    var buttons = [];
    if (!last) buttons.push(button('Дальше', function () { startLevel(index + 1); }, 'main'));
    buttons.push(button('Ещё раз', function () { startLevel(index); }));
    buttons.push(button('Уровни', showMenu));
    showOverlay(last ? 'Город развезён' : 'Всё доставлено', last ? text + ' Это был последний уровень.' : text, buttons);
  }

  function showLose() {
    showOverlay('Ходы кончились', 'Посылок осталось: ' + (level.doors.length - popcount(state.delivered)) + '.', [
      button('Отменить ход', function () { act('undo'); }, 'main'),
      button('Заново', function () { act('restart'); }),
      button('Уровни', showMenu)
    ]);
  }

  // --- ходы ---

  function act(a) {
    if (a === 'menu') { showMenu(); return; }
    // пока открыт экран, ход сделать нельзя, а отменить и начать заново можно
    if (!overlay.hidden && a !== 'undo' && a !== 'restart') return;
    clearTimeout(endTimer);
    var now = performance.now();

    if (a === 'undo') {
      if (!history.length) return;
      state = history.pop();
    } else if (a === 'restart') {
      history = [];
      state = Engine.createState(level);
    } else {
      var r = Engine.step(level, state, a);
      if (!r.ok) {
        var d = Engine.DIRS[a];
        if (d && r.reason !== 'over') {
          bump = { dx: d[0], dy: d[1], start: now };
          redraw();
        }
        return;
      }
      history.push(state);
      move = { x: state.x, y: state.y, start: now };
      bump = null;
      state = r.state;
      r.events.forEach(function (e) {
        if (e.type === 'deliver') flashes.push({ x: level.doors[e.door].x, y: level.doors[e.door].y, start: now });
      });
    }
    hideOverlay();
    redraw();

    // экран показываем, когда сани доехали
    if (Engine.isWon(level, state) || Engine.isLost(level, state)) {
      endTimer = setTimeout(function () {
        if (Engine.isWon(level, state)) showWin();
        else if (Engine.isLost(level, state)) showLose();
      }, reduced ? 0 : MOVE_MS + 200);
    }
  }

  Input.attach({
    canvas: canvas,
    onAction: act,
    getSled: function () { return state; },
    cellFromPoint: render.cellFromPoint
  });

  window.addEventListener('resize', function () {
    render.resize(level);
    redraw();
  });

  // начинаем с первого непройденного уровня
  var first = 0;
  while (first < progress.open - 1 && progress.best[first]) first++;
  startLevel(first);
})();
