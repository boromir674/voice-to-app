export const SETTINGS_KEY = 'v2a.settings';

// On GitHub Pages the address is https://<owner>.github.io/<repo>/.
// Use it to pre-fill the owner and the repository.
export function defaultsFromLocation({ hostname, pathname }) {
  const match = /^([^.]+)\.github\.io$/i.exec(hostname);
  if (!match) return { owner: '', repo: '' };
  return { owner: match[1], repo: pathname.split('/').filter(Boolean)[0] ?? '' };
}

export function loadSettings(storage, location) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(SETTINGS_KEY) ?? '{}');
  } catch {
    saved = {};
  }
  return { token: '', branch: 'main', appsBase: '', ...defaultsFromLocation(location), ...saved };
}

export function saveSettings(storage, settings) {
  storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export const isComplete = (settings) => Boolean(settings.owner && settings.repo && settings.token);
