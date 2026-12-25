import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { listApps } from './apps.mjs';
import { injectCsp } from './csp.mjs';
import { createIcon } from './png.mjs';

const ICON_SIZES = [192, 512];

function ensureIcons(dir, name) {
  const icons = ICON_SIZES.map((size) => ({
    src: `icon-${size}.png`,
    sizes: `${size}x${size}`,
    type: 'image/png',
    purpose: 'any maskable',
  }));
  for (const size of ICON_SIZES) {
    const file = join(dir, `icon-${size}.png`);
    if (!existsSync(file)) writeFileSync(file, createIcon(size, name));
  }
  return icons;
}

// Adds icons to the manifest when the app does not declare any.
function normalizeManifest(dir, slug) {
  const file = join(dir, 'manifest.webmanifest');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(manifest.icons) || manifest.icons.length === 0) {
    manifest.icons = ensureIcons(dir, slug);
    writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  }
  return manifest;
}

// Builds the static site: the Launcher at the root and every app under apps/<slug>/.
// `appsDir` and `launcherDir` are separate inputs, so the pull request check can
// combine trusted Launcher files with untrusted app files.
export function buildSite({ appsDir, launcherDir, outDir, commit = 'unknown', now = new Date() }) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  cpSync(launcherDir, outDir, { recursive: true });
  normalizeManifest(outDir, 'launcher');
  writeFileSync(join(outDir, '.nojekyll'), '');

  const apps = [];
  for (const slug of listApps(appsDir)) {
    const target = join(outDir, 'apps', slug);
    cpSync(join(appsDir, slug), target, { recursive: true });
    const manifest = normalizeManifest(target, slug);
    const indexFile = join(target, 'index.html');
    writeFileSync(indexFile, injectCsp(readFileSync(indexFile, 'utf8')));
    apps.push({
      slug,
      name: manifest.name,
      description: manifest.description ?? '',
      path: `apps/${slug}/`,
      icon: `apps/${slug}/icon-192.png`,
    });
  }

  const index = { schema: 1, generatedAt: now.toISOString(), commit, apps };
  writeFileSync(join(outDir, 'apps.json'), `${JSON.stringify(index, null, 2)}\n`);
  return index;
}
