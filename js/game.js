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

  function redraw() {
    render.draw(level, state);
    updateStatus();
  }

  function startLevel(i) {
    index = i;
    level = Engine.parseLevel(LEVELS[i]);
    state = Engine.createState(level);
    history = [];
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

    if (a === 'undo') {
      if (!history.length) return;
      state = history.pop();
    } else if (a === 'restart') {
      history = [];
      state = Engine.createState(level);
    } else {
      var r = Engine.step(level, state, a);
      if (!r.ok) return;
      history.push(state);
      state = r.state;
    }
    hideOverlay();
    redraw();

    if (Engine.isWon(level, state)) showWin();
    else if (Engine.isLost(level, state)) showLose();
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
