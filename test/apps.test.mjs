import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { validateApp, validateAll } from '../scripts/lib/apps.mjs';

const root = mkdtempSync(join(tmpdir(), 'v2a-apps-'));
after(() => rmSync(root, { recursive: true, force: true }));

function appFrom(slug, patch = (dir) => dir) {
  const dir = join(root, slug);
  cpSync('template/app', dir, { recursive: true });
  patch(dir);
  return slug;
}

describe('validateApp', () => {
  it('accepts the template', () => {
    appFrom('good-app');
    assert.deepEqual(validateApp(root, 'good-app'), []);
  });

  it('rejects an invalid folder name', () => {
    appFrom('Bad_Name');
    assert.match(validateApp(root, 'Bad_Name')[0], /must match/);
  });

  it('rejects a missing service worker', () => {
    appFrom('no-sw', (dir) => rmSync(join(dir, 'sw.js')));
    assert.ok(validateApp(root, 'no-sw').includes('sw.js: missing'));
  });

  it('rejects an external script', () => {
    appFrom('external', (dir) => {
      const file = join(dir, 'index.html');
      writeFileSync(file, `<head><link rel="manifest" href="m"><meta name="viewport" content="x"></head><script src="https://cdn.example.com/x.js"></script><script>navigator.serviceWorker.register('sw.js')</script>`);
    });
    assert.ok(validateApp(root, 'external').some((error) => /external resource/.test(error)));
  });

  it('rejects a script with a syntax error', () => {
    appFrom('syntax', (dir) => writeFileSync(join(dir, 'extra.js'), 'const = ;'));
    assert.ok(validateApp(root, 'syntax').some((error) => /syntax error/.test(error)));
  });

  it('rejects a manifest with the wrong start_url', () => {
    appFrom('manifest', (dir) => writeFileSync(join(dir, 'manifest.webmanifest'), JSON.stringify({ name: 'x', start_url: '/', scope: './', display: 'standalone' })));
    assert.ok(validateApp(root, 'manifest').some((error) => /start_url/.test(error)));
  });

  it('rejects a file type that is not allowed', () => {
    appFrom('type', (dir) => writeFileSync(join(dir, 'run.sh'), 'echo hi'));
    assert.ok(validateApp(root, 'type').some((error) => /not allowed/.test(error)));
  });

  it('rejects a symbolic link', () => {
    appFrom('link', (dir) => symlinkSync('/etc/hosts', join(dir, 'hosts.txt')));
    assert.ok(validateApp(root, 'link').some((error) => /symbolic links/.test(error)));
  });

  it('rejects use of the Launcher storage prefix', () => {
    appFrom('prefix', (dir) => writeFileSync(join(dir, 'steal.js'), "localStorage.getItem('v2a.settings')"));
    assert.ok(validateApp(root, 'prefix').some((error) => /reserved/.test(error)));
  });

  it('rejects an app over the size limit', () => {
    appFrom('big', (dir) => writeFileSync(join(dir, 'big.txt'), 'x'.repeat(501 * 1024)));
    assert.ok(validateApp(root, 'big').some((error) => /limit/.test(error)));
  });
});

describe('validateAll', () => {
  it('reports only the apps that fail', () => {
    const dir = mkdtempSync(join(tmpdir(), 'v2a-all-'));
    mkdirSync(join(dir, 'ok'));
    cpSync('template/app', join(dir, 'ok'), { recursive: true });
    mkdirSync(join(dir, 'broken'));
    const result = validateAll(dir);
    assert.deepEqual(Object.keys(result), ['broken']);
    rmSync(dir, { recursive: true, force: true });
  });
});
