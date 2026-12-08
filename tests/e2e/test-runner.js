// The runner must reject malformed shard arguments before starting a browser.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const runner = path.resolve(__dirname, '../../tools/test-all.mjs');
function listSuites(...args) {
  const result = spawnSync(process.execPath, [runner, '--list', ...args], {
    encoding: 'utf8',
    timeout: 5000,
  });
  if (result.error) throw result.error;
  return result;
}

const invalid = [
  ['--shard', '1.5/3'],
  ['--shard', '1/2/3'],
  ['--shard', '0/3'],
  ['--shard', '4/3'],
  ['--shard'],
  ['--shard', ''],
  ['--shard=1/3'],
  ['--shard', '1/3', '--shard', 'bogus'],
  ['--shard', '1/4294967296'],
  ['test-runner', '--shard', '2/2'],
];
for (const args of invalid) {
  const result = listSuites(...args);
  assert.equal(result.status, 2, JSON.stringify(args));
  assert.match(result.stderr, /--shard k\/n/, JSON.stringify(args));
}

const partitions = ['1/3', '2/3', '3/3'];
const suitesOf = result => result.stdout.split('\n')
  .filter(line => line.startsWith('  '))
  .map(line => line.trim());
const partitioned = [];
for (const partition of partitions) {
  const result = listSuites('--shard', partition);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.startsWith(`shard ${partition}:`));
  partitioned.push(...suitesOf(result));
}
const unsharded = listSuites();
assert.equal(unsharded.status, 0, unsharded.stderr);
assert.deepEqual(partitioned.sort(), suitesOf(unsharded).sort());
console.log(`${invalid.length + partitions.length + 1} passed, 0 failed`);
