// Рисование поля на canvas. Только картинка, логика в engine.js
(function (root) {
  'use strict';

  var C = {
    bg: '#0b1220',
    road: '#1b2539',
    snow: '#26324a',
    house: '#0f1727',
    houseEdge: '#16213a',
    window: '#f2b46d',
    windowOff: '#1c2840',
    arrow: '#8fb4e0',
    rail: '#2a2f3a',
    sleeper: '#3a4150',
    red: '#e0605a',
    open: '#9fd6a8',
    warm: '#f2b46d',
    text: '#d6deeb',
    muted: '#7c8aa5'
  };

  var ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

  // свой простой генератор, чтобы окна горели всегда одинаково
  function hash(x, y, k) {
    var n = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function create(canvas) {
    var ctx = canvas.getContext('2d');
    var view = { tile: 32, ox: 0, oy: 0, w: 0, h: 0 };

    // подгоняем размер под контейнер и плотность пикселей экрана
    function resize(level) {
      var box = canvas.parentNode.getBoundingClientRect();
      var tile = Math.floor(Math.min(box.width / level.w, box.height / level.h));
      tile = Math.max(16, Math.min(tile, 64));
      var dpr = window.devicePixelRatio || 1;
      view.tile = tile;
      view.w = tile * level.w;
      view.h = tile * level.h;
      canvas.style.width = view.w + 'px';
      canvas.style.height = view.h + 'px';
      canvas.width = Math.round(view.w * dpr);
      canvas.height = Math.round(view.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // клетка под точкой в координатах страницы
    function cellFromPoint(px, py) {
      var r = canvas.getBoundingClientRect();
      return {
        x: Math.floor((px - r.left) / view.tile),
        y: Math.floor((py - r.top) / view.tile)
      };
    }

    function house(x, y, t) {
      ctx.fillStyle = C.house;
      ctx.fillRect(x * t, y * t, t, t);
      ctx.strokeStyle = C.houseEdge;
      ctx.lineWidth = 1;
      ctx.strokeRect(x * t + 0.5, y * t + 0.5, t - 1, t - 1);
      // окна 2x2
      var s = t * 0.18;
      for (var i = 0; i < 2; i++) {
        for (var j = 0; j < 2; j++) {
          ctx.fillStyle = hash(x, y, i * 2 + j) < 0.3 ? C.window : C.windowOff;
          ctx.globalAlpha = 0.85;
          ctx.fillRect(x * t + t * (0.22 + i * 0.38), y * t + t * (0.22 + j * 0.38), s, s);
        }
      }
      ctx.globalAlpha = 1;
    }

    function road(x, y, t) {
      ctx.fillStyle = C.road;
      ctx.fillRect(x * t, y * t, t, t);
      // немного снега по краям
      ctx.fillStyle = C.snow;
      var r = t * 0.06;
      for (var k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(x * t + t * hash(x, y, k + 7), y * t + t * hash(y, x, k + 3), r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function rails(x, y, t, vertical) {
      ctx.save();
      ctx.translate(x * t + t / 2, y * t + t / 2);
      if (!vertical) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = C.sleeper;
      for (var k = -2; k <= 1; k++) ctx.fillRect(-t * 0.35, k * t * 0.25 + t * 0.06, t * 0.7, t * 0.08);
      ctx.fillStyle = C.muted;
      ctx.fillRect(-t * 0.22, -t / 2, t * 0.05, t);
      ctx.fillRect(t * 0.17, -t / 2, t * 0.05, t);
      ctx.restore();
    }

    function arrow(x, y, t, dir) {
      ctx.save();
      ctx.translate(x * t + t / 2, y * t + t / 2);
      ctx.rotate(ANGLE[dir]);
      ctx.strokeStyle = C.arrow;
      ctx.lineWidth = Math.max(2, t * 0.08);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(-t * 0.12, -t * 0.18);
      ctx.lineTo(t * 0.1, 0);
      ctx.lineTo(-t * 0.12, t * 0.18);
      ctx.stroke();
      ctx.restore();
    }

    function door(x, y, t, done) {
      var cx = x * t + t / 2, cy = y * t + t / 2;
      if (!done) {
        var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * 0.6);
        g.addColorStop(0, 'rgba(242,180,109,0.45)');
        g.addColorStop(1, 'rgba(242,180,109,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x * t - t * 0.2, y * t - t * 0.2, t * 1.4, t * 1.4);
      }
      ctx.fillStyle = done ? C.muted : C.warm;
      ctx.fillRect(cx - t * 0.14, cy - t * 0.2, t * 0.28, t * 0.4);
      if (done) {
        ctx.strokeStyle = C.bg;
        ctx.lineWidth = Math.max(1.5, t * 0.05);
        ctx.beginPath();
        ctx.moveTo(cx - t * 0.08, cy);
        ctx.lineTo(cx - t * 0.02, cy + t * 0.07);
        ctx.lineTo(cx + t * 0.09, cy - t * 0.08);
        ctx.stroke();
      }
    }

    function depot(x, y, t) {
      var cx = x * t + t / 2, cy = y * t + t / 2;
      ctx.strokeStyle = C.muted;
      ctx.lineWidth = Math.max(1.5, t * 0.05);
      ctx.strokeRect(cx - t * 0.22, cy - t * 0.16, t * 0.44, t * 0.36);
      ctx.beginPath();
      ctx.moveTo(cx - t * 0.22, cy - t * 0.16);
      ctx.lineTo(cx, cy - t * 0.3);
      ctx.lineTo(cx + t * 0.22, cy - t * 0.16);
      ctx.stroke();
    }

    function crossing(x, y, t, cell, time, now) {
      var E = root.Engine;
      // показываем, можно ли въехать следующим ходом
      var open = E.isOpen(cell.cross, time + 1);
      var left = E.crossTimer(cell.cross, time + 1);
      rails(x, y, t, cell.vertical);
      ctx.fillStyle = open ? C.open : C.red;
      // закрытый переезд мигает, как фонарь
      ctx.globalAlpha = open ? 0.25 : 0.3 + 0.15 * Math.sin(now / 180);
      ctx.fillRect(x * t, y * t, t, t);
      ctx.globalAlpha = 1;
      ctx.fillStyle = C.bg;
      ctx.beginPath();
      ctx.arc(x * t + t / 2, y * t + t / 2, t * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = open ? C.open : C.red;
      ctx.font = '600 ' + Math.round(t * 0.3) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(left), x * t + t / 2, y * t + t / 2 + 1);
    }

    function sled(x, y, t, load, cap) {
      var cx = x * t + t / 2, cy = y * t + t / 2;
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * 0.7);
      g.addColorStop(0, 'rgba(242,180,109,0.35)');
      g.addColorStop(1, 'rgba(242,180,109,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x * t - t * 0.3, y * t - t * 0.3, t * 1.6, t * 1.6);
      ctx.fillStyle = C.warm;
      roundRect(cx - t * 0.3, cy - t * 0.22, t * 0.6, t * 0.44, t * 0.1);
      ctx.fill();
      if (cap > 0) {
        ctx.fillStyle = C.bg;
        ctx.font = '700 ' + Math.round(t * 0.3) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(load), cx, cy + 1);
      }
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    // снежинки живут в долях поля, чтобы не зависеть от размера
    var flakes = [];
    for (var i = 0; i < 70; i++) {
      flakes.push({ x: hash(i, 1, 1), y: hash(i, 2, 2), r: 0.6 + hash(i, 3, 3) * 1.6, v: 0.02 + hash(i, 4, 4) * 0.04 });
    }
    var lastNow = 0;

    function snow(now) {
      var dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      ctx.fillStyle = '#dfe8f5';
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.v * dt;
        f.x += Math.sin(now / 1400 + i) * 0.004 * dt;
        if (f.y > 1) { f.y -= 1; f.x = hash(i, Math.floor(now), 5); }
        ctx.globalAlpha = 0.25 + f.r * 0.15;
        ctx.beginPath();
        ctx.arc(f.x * view.w, f.y * view.h, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function flash(x, y, t, p) {
      // расходящееся тёплое кольцо после доставки, p от 0 до 1
      ctx.strokeStyle = C.warm;
      ctx.globalAlpha = 1 - p;
      ctx.lineWidth = Math.max(1.5, t * 0.06);
      ctx.beginPath();
      ctx.arc(x * t + t / 2, y * t + t / 2, t * (0.25 + p * 0.6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // fx необязателен: { sx, sy } - где сейчас нарисовать сани, flashes, now, snow
    function draw(level, state, fx) {
      fx = fx || {};
      var now = fx.now || 0;
      var t = view.tile;
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, view.w, view.h);

      for (var y = 0; y < level.h; y++) {
        for (var x = 0; x < level.w; x++) {
          var cell = level.cells[y * level.w + x];
          if (cell.type === 'wall') { house(x, y, t); continue; }
          if (cell.type === 'rail') { ctx.fillStyle = C.road; ctx.fillRect(x * t, y * t, t, t); rails(x, y, t, cell.ch === '|'); continue; }
          road(x, y, t);
          if (cell.type === 'oneway') arrow(x, y, t, cell.dir);
          else if (cell.type === 'door') door(x, y, t, !!(state.delivered & (1 << cell.door)));
          else if (cell.type === 'depot') depot(x, y, t);
          else if (cell.type === 'cross') crossing(x, y, t, cell, state.t, now);
        }
      }

      (fx.flashes || []).forEach(function (f) { flash(f.x, f.y, t, f.p); });
      sled(fx.sx != null ? fx.sx : state.x, fx.sy != null ? fx.sy : state.y, t, state.load, level.cap);
      if (fx.snow) snow(now);
    }

    return { view: view, resize: resize, draw: draw, cellFromPoint: cellFromPoint };
  }

  root.Render = { create: create };
})(this);
