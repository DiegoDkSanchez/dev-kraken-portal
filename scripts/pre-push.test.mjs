import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const source = path.resolve(import.meta.dirname, '..');
function fixture(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'kraken-hook-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const name of ['.githooks', 'scripts', 'bin']) mkdirSync(path.join(dir, name));
  for (const file of ['.githooks/pre-push', 'scripts/verify-e2e.sh']) {
    copyFileSync(path.join(source, file), path.join(dir, file));
    chmodSync(path.join(dir, file), 0o755);
  }
  writeFileSync(path.join(dir, 'compose.e2e.yaml'), 'services: {}\n');
  writeFileSync(path.join(dir, 'marker'), 'committed');
  const log = path.join(dir, 'docker.log');
  const env = { ...process.env, PATH: `${dir}/bin:${process.env.PATH}`, DOCKER_LOG: log };
  writeFileSync(path.join(dir, 'bin/docker'), `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.DOCKER_LOG, JSON.stringify(args)+'\\n');
if (args.includes('up')) {
 const source = args[args.indexOf('--project-directory')+1];
 if (fs.readFileSync(source+'/marker','utf8') !== 'committed') process.exit(88);
}
if (args.includes('run') && args.at(-1) === 'e2e') process.exit(Number(process.env.FAIL_E2E || 0));
if (args.includes('up')) process.exit(Number(process.env.FAIL_START || 0));
`);
  chmodSync(path.join(dir, 'bin/docker'), 0o755);
  const git = (...args) => {
    const r = spawnSync('git', args, { cwd: dir, env, encoding: 'utf8', timeout: 15000 });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  git('init', '-q');
  git('config', 'user.email', 'hook-test@example.com');
  git('config', 'user.name', 'Hook test');
  git('add', '.githooks', 'scripts', 'compose.e2e.yaml', 'marker');
  git('commit', '-qm', 'fixture');
  const sha = git('rev-parse', 'HEAD');
  const zero = '0'.repeat(40);
  return { dir, env, git, sha, zero,
    run: (input, extra = {}) => spawnSync('bash', ['.githooks/pre-push'], { cwd: dir, env: { ...env, ...extra }, input, encoding: 'utf8', timeout: 15000 }),
    calls: () => readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse),
  };
}

test('tests committed snapshots, deduplicates refs and preserves artifacts after cleanup', t => {
  const f = fixture(t);
  writeFileSync(path.join(f.dir, 'marker'), 'uncommitted');
  const result = f.run(`refs/heads/main ${f.sha} refs/heads/main ${f.zero}\nrefs/heads/other ${f.sha} refs/heads/other ${f.zero}\n`);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(f.calls().filter(a => a.includes('up')).length, 1);
  assert.equal(f.calls().filter(a => a.includes('down')).length, 1);
  assert.ok(f.calls().some(a => a.includes('typecheck')));
  const artifacts = result.stdout.match(/E2E artifacts: (.+)/)[1];
  assert.match(readFileSync(path.join(artifacts, 'run.txt'), 'utf8'), new RegExp(f.sha));
  assert.equal(readFileSync(path.join(f.dir, 'marker'), 'utf8'), 'uncommitted');
});

test('startup and test failures retain their exit status and clean up', t => {
  for (const extra of [{ FAIL_START: '17' }, { FAIL_E2E: '23' }]) {
    const f = fixture(t);
    const result = f.run(`refs/heads/main ${f.sha} refs/heads/main ${f.zero}\n`, extra);
    assert.equal(result.status, Number(Object.values(extra)[0]), result.stderr);
    assert.ok(f.calls().some(a => a.includes('down')));
    assert.match(result.stderr, /push blocked/);
  }
});

test('remote deletion does not require Docker', t => {
  const f = fixture(t);
  assert.equal(f.run(`(delete) ${f.zero} refs/heads/old ${f.sha}\n`).status, 0);
});

test('a failing installed hook blocks a real push to a temporary local remote', t => {
  const f = fixture(t);
  const remote = path.join(f.dir, 'remote.git');
  f.git('init', '--bare', '-q', remote);
  f.git('config', 'core.hooksPath', '.githooks');
  const result = spawnSync('git', ['push', remote, 'HEAD:refs/heads/check'], {
    cwd: f.dir, env: { ...f.env, FAIL_E2E: '23' }, encoding: 'utf8', timeout: 15000,
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /push blocked/);
  assert.equal(f.git('ls-remote', remote, 'refs/heads/check'), '');
});
