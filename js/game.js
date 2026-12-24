// Связывает логику, картинку и управление
(function () {
  'use strict';

  var canvas = document.getElementById('field');
  var render = Render.create(canvas);

  var level = Engine.parseLevel(LEVELS[0]);
  var state = Engine.createState(level);

  function redraw() {
    render.draw(level, state);
  }

  render.resize(level);
  redraw();

  window.addEventListener('resize', function () {
    render.resize(level);
    redraw();
  });
})();
