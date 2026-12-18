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
