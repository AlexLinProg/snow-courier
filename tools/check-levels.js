// node tools/check-levels.js
// Каждый уровень должен проходиться, а лимит ходов не должен быть слишком щедрым.
var E = require('../js/engine.js');
var S = require('../js/solver.js');
var LEVELS = require('../js/levels.js');

var failed = 0;

LEVELS.forEach(function (def, i) {
  var level = E.parseLevel(def);
  // ищем без лимита, чтобы знать настоящий минимум
  var free = Object.assign({}, level, { moves: 999 });
  var best = S.solve(free, null, 999);
  var slack = def.slack != null ? def.slack : 2;
  var line = (i + 1) + '. ' + def.name + ': лимит ' + level.moves;

  if (!best) {
    failed++;
    console.log('FAIL ' + line + ', решения нет');
    return;
  }
  line += ', минимум ' + best.moves;

  if (best.moves > level.moves) {
    failed++;
    console.log('FAIL ' + line + ', не уложиться');
  } else if (level.moves - best.moves > slack) {
    failed++;
    console.log('FAIL ' + line + ', запас больше ' + slack);
  } else {
    console.log('ok   ' + line);
  }
  if (process.argv.indexOf('-v') !== -1) console.log('     ' + best.path.join(' '));
});

if (failed) process.exit(1);
