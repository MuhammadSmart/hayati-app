// The runner must reject malformed shard arguments before starting a browser.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const runner = path.resolve(__dirname, '../../tools/test-all.mjs');
function listSuites(shard) {
  const result = spawnSync(process.execPath, [runner, '--list', '--shard', shard], {
    encoding: 'utf8',
    timeout: 5000,
  });
  if (result.error) throw result.error;
  return result;
}

for (const shard of ['1.5/3', '1/2/3', '0/3', '4/3']) {
  const result = listSuites(shard);
  assert.equal(result.status, 2, shard);
  assert.match(result.stderr, /--shard k\/n/, shard);
}

const valid = listSuites('1/3');
assert.equal(valid.status, 0, valid.stderr);
assert.match(valid.stdout, /^shard 1\/3:/m);
console.log('5 passed, 0 failed');
