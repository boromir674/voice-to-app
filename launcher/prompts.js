export const LABEL = 'voice-to-app';
export const MAX_TEXT = 2000;
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}$/;

export function cleanText(text) {
  return String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
}

const shorten = (text, length) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

const RULES = [
  'Follow `.github/copilot-instructions.md`.',
  'Change only files inside the app folder. Do not change `.github/`, `scripts/`, `launcher/` or `template/`.',
  'Run `npm run validate` before you finish.',
  'Do not ask questions. The request was dictated, so fix obvious speech-to-text mistakes. If the request is unclear, use the simplest reading.',
];

// Builds the issue that the Copilot agent receives.
// kind "new" creates an app. kind "improve" changes the app in `slug`.
export function buildRequest({ kind, slug, text }) {
  const request = cleanText(text);
  if (!request) throw new Error('Say or type what you need.');
  if (kind !== 'new' && kind !== 'improve') throw new Error(`Unknown request kind: ${kind}`);
  if (kind === 'improve' && !SLUG_RE.test(slug ?? '')) throw new Error('Choose an existing app.');

  const task = kind === 'new'
    ? [
      'Create a new app.',
      '1. Choose a short kebab-case folder name from the request. It must not exist in `apps/`.',
      '2. Copy `template/app/` to `apps/<name>/`.',
      '3. Build the smallest working version of the request. Add nothing that was not requested.',
      '4. Set `name`, `short_name` and `description` in `manifest.webmanifest`, and `<title>` in `index.html`.',
    ]
    : [
      `Change the existing app in \`apps/${slug}/\`.`,
      '1. Keep all existing features and data unless the request removes them.',
      '2. Make the smallest change that satisfies the request.',
    ];

  const body = [
    '## Request (dictated)',
    `> ${request}`,
    '',
    '## Task',
    ...task,
    '',
    '## Rules',
    ...RULES.map((rule) => `- ${rule}`),
    '',
    `<!-- voice-to-app: ${JSON.stringify({ kind, slug: kind === 'improve' ? slug : null })} -->`,
  ].join('\n');

  return {
    title: kind === 'new' ? `New app: ${shorten(request, 60)}` : `Improve ${slug}: ${shorten(request, 50)}`,
    body,
    customInstructions: 'Change only files inside apps/. Follow .github/copilot-instructions.md.',
  };
}
