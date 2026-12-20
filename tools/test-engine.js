// node tools/test-engine.js
var assert = require('assert');
var E = require('../js/engine.js');

var tests = [];
function test(name, fn) { tests.push({ name: name, fn: fn }); }

function play(level, s, actions) {
  actions.forEach(function (a) {
    var r = E.step(level, s, a);
    assert.ok(r.ok, 'ход ' + a + ' не прошёл: ' + r.reason);
    s = r.state;
  });
  return s;
}

test('ходьба и стены', function () {
  var lv = E.parseLevel({ name: 't', moves: 10, map: [
    '#####',
    '#S.o#',
    '#####'
  ] });
  var s = E.createState(lv);
  assert.strictEqual(E.step(lv, s, 'up').reason, 'wall');
  s = play(lv, s, ['right']);
  assert.strictEqual(s.x, 2);
  assert.strictEqual(s.t, 1);
});

test('доставка и победа', function () {
  var lv = E.parseLevel({ name: 't', moves: 10, map: [
    '#####',
    '#S.o#',
    '#####'
  ] });
  var s = play(lv, E.createState(lv), ['right', 'right']);
  assert.ok(E.isWon(lv, s));
  assert.strictEqual(E.step(lv, s, 'left').reason, 'over');
});

test('кончились ходы', function () {
  var lv = E.parseLevel({ name: 't', moves: 1, map: [
    '#####',
    '#S.o#',
    '#####'
  ] });
  var s = play(lv, E.createState(lv), ['right']);
  assert.ok(E.isLost(lv, s));
});

test('односторонняя улица', function () {
  var lv = E.parseLevel({ name: 't', moves: 10, map: [
    '######',
    '#S>>o#',
    '#.##.#',
    '#....#',
    '######'
  ] });
  var s = E.createState(lv);
  s = play(lv, s, ['right', 'right', 'right']);
  assert.ok(E.isWon(lv, s));

  // въезд против стрелки
  var lv2 = E.parseLevel({ name: 't', moves: 10, map: [
    '######',
    '#o<<S#',
    '######'
  ] });
  var s2 = E.createState(lv2);
  assert.ok(E.step(lv2, s2, 'left').ok);
  var lv3 = E.parseLevel({ name: 't', moves: 10, map: [
    '######',
    '#o>>S#',
    '######'
  ] });
  assert.strictEqual(E.step(lv3, E.createState(lv3), 'left').reason, 'oneway');
});

test('на одностороннюю можно свернуть сбоку', function () {
  var lv = E.parseLevel({ name: 't', moves: 10, map: [
    '#####',
    '#S..#',
    '#.#.#',
    '#o<<#',
    '#####'
  ] });
  var s = play(lv, E.createState(lv), ['right', 'right', 'down', 'down', 'left', 'left']);
  assert.ok(E.isWon(lv, s));
});

test('со стрелки не свернуть вбок', function () {
  var lv = E.parseLevel({ name: 't', moves: 10, map: [
    '#####',
    '#S>.#',
    '#..o#',
    '#####'
  ] });
  var s = play(lv, E.createState(lv), ['right']);
  assert.strictEqual(E.step(lv, s, 'down').reason, 'oneway');
  assert.strictEqual(E.step(lv, s, 'left').reason, 'oneway');
  assert.ok(E.step(lv, s, 'right').ok);
});

test('цикл переезда', function () {
  var c = { open: 2, closed: 3, shift: 0 };
  var states = [];
  for (var t = 0; t < 10; t++) states.push(E.isOpen(c, t) ? 'o' : 'x');
  assert.strictEqual(states.join(''), 'ooxxxooxxx');
  assert.strictEqual(E.crossTimer(c, 0), 2);
  assert.strictEqual(E.crossTimer(c, 1), 1);
  assert.strictEqual(E.crossTimer(c, 2), 3);
  assert.strictEqual(E.crossTimer({ open: 2, closed: 3, shift: 2 }, 0), 3);
});

test('переезд и ожидание', function () {
  var lv = E.parseLevel({ name: 't', moves: 10, cross: { 1: { open: 1, closed: 2 } }, map: [
    '###=###',
    '#S.1.o#',
    '###=###'
  ] });
  var s = play(lv, E.createState(lv), ['right']);
  // t=1 -> 2: закрыт
  assert.strictEqual(E.step(lv, s, 'right').reason, 'cross');
  s = play(lv, s, ['wait', 'right', 'right', 'right']);
  assert.ok(E.isWon(lv, s));
  assert.strictEqual(s.t, 5);
  assert.strictEqual(E.cellAt(lv, 3, 1).vertical, true);
});

test('на переезде не постоять, когда он закрывается', function () {
  var lv = E.parseLevel({ name: 't', moves: 10, cross: { 1: { open: 2, closed: 1 } }, map: [
    '##|##',
    '#S1o#',
    '##|##'
  ] });
  var s = play(lv, E.createState(lv), ['right']);
  assert.strictEqual(E.step(lv, s, 'wait').reason, 'cross');
  assert.ok(E.step(lv, s, 'right').ok);
});

test('рельсы не проехать', function () {
  var lv = E.parseLevel({ name: 't', moves: 10, map: [
    '#####',
    '#S=o#',
    '#####'
  ] });
  assert.strictEqual(E.step(lv, E.createState(lv), 'right').reason, 'wall');
});

test('груз и склад', function () {
  var lv = E.parseLevel({ name: 't', moves: 20, cap: 1, map: [
    '######',
    '#Soo.#',
    '######'
  ] });
  var s = E.createState(lv);
  assert.strictEqual(s.load, 1);
  s = play(lv, s, ['right']);
  assert.strictEqual(s.load, 0);
  // пустые сани: до второго адресата доехали, но отдать нечего
  var r = E.step(lv, s, 'right');
  assert.strictEqual(r.events[0].type, 'empty');
  s = r.state;
  assert.ok(!E.isWon(lv, s));
  s = play(lv, s, ['left', 'left']);
  assert.strictEqual(s.load, 1);
  s = play(lv, s, ['right', 'right']);
  assert.ok(E.isWon(lv, s));
});

test('без вместимости везём всё', function () {
  var lv = E.parseLevel({ name: 't', moves: 20, map: [
    '#######',
    '#o.S.o#',
    '#######'
  ] });
  var s = play(lv, E.createState(lv), ['left', 'left', 'right', 'right', 'right', 'right']);
  assert.ok(E.isWon(lv, s));
});

var failed = 0;
tests.forEach(function (t) {
  try {
    t.fn();
    console.log('ok   ' + t.name);
  } catch (e) {
    failed++;
    console.log('FAIL ' + t.name + '\n     ' + e.message);
  }
});
if (failed) process.exit(1);
