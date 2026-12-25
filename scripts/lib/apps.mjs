import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { Script } from 'node:vm';

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}$/;
export const MAX_APP_BYTES = 500 * 1024;
export const ALLOWED_EXTENSIONS = new Set([
  '.html', '.css', '.js', '.json', '.webmanifest', '.svg', '.png', '.jpg',
  '.jpeg', '.webp', '.gif', '.ico', '.txt', '.woff2', '.mp3', '.ogg', '.wav',
]);
const REQUIRED_FILES = ['index.html', 'manifest.webmanifest', 'sw.js'];
const DISPLAY_MODES = new Set(['standalone', 'fullscreen', 'minimal-ui']);

export function listApps(appsDir) {
  if (!existsSync(appsDir)) return [];
  return readdirSync(appsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function walk(dir, base = '') {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const relative = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...walk(join(dir, entry.name), relative));
    else files.push(relative);
  }
  return files;
}

function syntaxError(code, label) {
  try {
    new Script(code, { filename: label });
    return null;
  } catch (error) {
    return `${label}: JavaScript syntax error: ${error.message}`;
  }
}

function checkHtml(html, errors) {
  if (!/<link[^>]+rel=["']manifest["']/i.test(html)) errors.push('index.html: missing <link rel="manifest">');
  if (!/<meta[^>]+name=["']viewport["']/i.test(html)) errors.push('index.html: missing viewport meta tag');
  if (!/serviceWorker\s*\.\s*register/.test(html)) errors.push('index.html: does not register sw.js');
  if (/\b(?:src)\s*=\s*["']\s*(?:https?:)?\/\//i.test(html)
    || /<link[^>]+href\s*=\s*["']\s*(?:https?:)?\/\//i.test(html)
    || /@import|url\(\s*["']?\s*(?:https?:)?\/\//i.test(html)) {
    errors.push('index.html: loads an external resource. Use local files only.');
  }
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  scripts.forEach(([, attributes, code], index) => {
    if (/type\s*=\s*["']module["']/i.test(attributes) || !code.trim()) return;
    const problem = syntaxError(code, `index.html inline script ${index + 1}`);
    if (problem) errors.push(problem);
  });
}

function checkManifest(text, errors) {
  let manifest;
  try {
    manifest = JSON.parse(text);
  } catch {
    errors.push('manifest.webmanifest: invalid JSON');
    return;
  }
  if (typeof manifest.name !== 'string' || !manifest.name.trim()) errors.push('manifest.webmanifest: "name" is required');
  if (manifest.start_url !== './') errors.push('manifest.webmanifest: "start_url" must be "./"');
  if (manifest.scope !== './') errors.push('manifest.webmanifest: "scope" must be "./"');
  if (!DISPLAY_MODES.has(manifest.display)) errors.push('manifest.webmanifest: "display" must be standalone, fullscreen or minimal-ui');
}

// Returns a list of error messages. An empty list means the app is valid.
export function validateApp(appsDir, slug) {
  const errors = [];
  const dir = join(appsDir, slug);
  if (!SLUG_RE.test(slug)) {
    errors.push(`folder name "${slug}" must match ${SLUG_RE}`);
    return errors;
  }
  for (const file of REQUIRED_FILES) {
    if (!existsSync(join(dir, file))) errors.push(`${file}: missing`);
  }

  let total = 0;
  for (const file of walk(dir)) {
    const full = join(dir, file);
    const stats = lstatSync(full);
    if (stats.isSymbolicLink()) {
      errors.push(`${file}: symbolic links are not allowed`);
      continue;
    }
    total += stats.size;
    if (!ALLOWED_EXTENSIONS.has(extname(file).toLowerCase())) {
      errors.push(`${file}: file type is not allowed`);
      continue;
    }
    if (/\.(?:js|html|json|webmanifest)$/i.test(file)) {
      const text = readFileSync(full, 'utf8');
      if (text.includes('v2a.')) errors.push(`${file}: the prefix "v2a." is reserved for the Launcher`);
      if (file.endsWith('.js')) {
        const problem = syntaxError(text, file);
        if (problem) errors.push(problem);
      }
    }
  }
  if (total > MAX_APP_BYTES) errors.push(`app is ${total} bytes. The limit is ${MAX_APP_BYTES} bytes.`);

  if (existsSync(join(dir, 'index.html'))) checkHtml(readFileSync(join(dir, 'index.html'), 'utf8'), errors);
  if (existsSync(join(dir, 'manifest.webmanifest'))) {
    checkManifest(readFileSync(join(dir, 'manifest.webmanifest'), 'utf8'), errors);
  }
  return errors;
}

export function validateAll(appsDir) {
  const result = {};
  for (const slug of listApps(appsDir)) {
    const errors = validateApp(appsDir, slug);
    if (errors.length) result[slug] = errors;
  }
  return result;
}
