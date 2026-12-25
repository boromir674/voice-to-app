import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { APP_CSP, injectCsp } from '../scripts/lib/csp.mjs';
import { createIcon } from '../scripts/lib/png.mjs';
import { buildSite } from '../scripts/lib/site.mjs';

const work = mkdtempSync(join(tmpdir(), 'v2a-site-'));
after(() => rmSync(work, { recursive: true, force: true }));

describe('injectCsp', () => {
  it('adds the policy right after <head>', () => {
    const html = injectCsp('<html><head><title>x</title></head></html>');
    assert.match(html, /<head>\n<meta http-equiv="Content-Security-Policy"/);
    assert.ok(html.includes(APP_CSP));
  });

  it('adds the policy when the page has no <head>', () => {
    assert.match(injectCsp('<p>x</p>'), /^<meta http-equiv="Content-Security-Policy"/);
  });
});

describe('createIcon', () => {
  it('returns a PNG with the requested size', () => {
    const png = createIcon(192, 'demo');
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(png.readUInt32BE(16), 192);
    assert.equal(png.readUInt32BE(20), 192);
  });

  it('uses a stable color for a name', () => {
    assert.deepEqual(createIcon(64, 'a'), createIcon(64, 'a'));
    assert.notDeepEqual(createIcon(64, 'a'), createIcon(64, 'b'));
  });
});

describe('buildSite', () => {
  const appsDir = join(work, 'apps');
  const out = join(work, 'out');
  cpSync('template/app', join(appsDir, 'demo'), { recursive: true });

  const index = buildSite({ appsDir, launcherDir: 'launcher', outDir: out, commit: 'abc123', now: new Date('2026-01-01T00:00:00Z') });

  it('lists each app in apps.json', () => {
    assert.deepEqual(index.apps.map((app) => app.slug), ['demo']);
    assert.equal(JSON.parse(readFileSync(join(out, 'apps.json'), 'utf8')).commit, 'abc123');
  });

  it('puts the Launcher at the root and the app under apps/<slug>/', () => {
    assert.ok(existsSync(join(out, 'index.html')));
    assert.ok(existsSync(join(out, 'apps', 'demo', 'index.html')));
    assert.ok(existsSync(join(out, '.nojekyll')));
  });

  it('injects the CSP into the app, not into the source', () => {
    assert.ok(readFileSync(join(out, 'apps', 'demo', 'index.html'), 'utf8').includes('Content-Security-Policy'));
    assert.ok(!readFileSync(join(appsDir, 'demo', 'index.html'), 'utf8').includes('Content-Security-Policy'));
  });

  it('creates icons and declares them in the manifest', () => {
    assert.ok(existsSync(join(out, 'apps', 'demo', 'icon-512.png')));
    const manifest = JSON.parse(readFileSync(join(out, 'apps', 'demo', 'manifest.webmanifest'), 'utf8'));
    assert.equal(manifest.icons.length, 2);
    assert.ok(existsSync(join(out, 'icon-192.png')));
  });
});
