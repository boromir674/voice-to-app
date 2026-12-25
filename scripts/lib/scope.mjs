import { SLUG_RE } from './apps.mjs';

const APP_FILE_RE = /^apps\/([^/]+)\/.+/;

function slugOf(path) {
  if (path.includes('..') || path.includes('\\')) return null;
  const match = APP_FILE_RE.exec(path);
  return match && SLUG_RE.test(match[1]) ? match[1] : null;
}

// Files that are not inside apps/<slug>/. A pull request with such files needs a human.
export function outOfScope(files) {
  return files.filter((file) => slugOf(file) === null);
}

export function affectedSlugs(files) {
  return [...new Set(files.map(slugOf).filter(Boolean))].sort();
}
