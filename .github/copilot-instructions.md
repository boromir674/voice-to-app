# Instructions for the Copilot agent

This repository builds small apps from short requests. The requests are dictated on a phone.
Each app is a Progressive Web App (PWA) in `apps/<name>/`. GitHub Pages publishes it.

## Delivery rule: smallest working version first

1. Build the smallest version that solves the request.
2. Do not add a feature that the request does not name.
3. Keep every version installed and usable. Never leave an app half done.
4. Do not ask questions. Use the simplest reading of the request.

The request is speech-to-text. Fix obvious recognition mistakes ("to do list" means a to-do list).

## Where you may change files

- Create or change files only inside `apps/<name>/`.
- Do not change `.github/`, `scripts/`, `launcher/`, `template/`, `docs/` or `package.json`.
- A pull request that touches other paths is not merged automatically. A human must review it.

## How to create an app

1. Choose a folder name in kebab-case. Use 2 to 39 characters: `a-z`, `0-9`, `-`. The name must not exist yet.
2. Copy `template/app/` to `apps/<name>/`.
3. Edit `index.html`, `manifest.webmanifest` and, if needed, add files.
4. Set `name`, `short_name` and `description` in `manifest.webmanifest`. Set `<title>` in `index.html`.

## App contract

Every app must follow these rules. `npm run validate` checks most of them.

| Rule | Detail |
|---|---|
| Files | `index.html`, `manifest.webmanifest` and `sw.js` are required. |
| Manifest | `start_url` and `scope` are `"./"`. `display` is `standalone`. Do not add icons. The build creates them. |
| Service worker | Keep `sw.js` from the template. Do not change its caching strategy. |
| Technology | Plain HTML, CSS and JavaScript. No framework, no build step, no package manager. |
| External resources | None. No CDN, no web font, no analytics, no remote image. Everything is a local file. |
| Network | The app cannot call other servers. A Content Security Policy blocks it. Design the app to work offline. |
| Data | Store data on the device with `localStorage` or `IndexedDB`. Never use a key that starts with `v2a.`. |
| File types | `html css js json webmanifest svg png jpg jpeg webp gif ico txt woff2 mp3 ogg wav` |
| Size | 500 KB maximum for the whole app folder. |
| Scripts | Classic scripts only. Do not use `type="module"`. |

## Quality for a phone

- Make the layout work at 360 px width. Use `viewport-fit=cover` and safe-area insets.
- Make every tap target at least 44 by 44 px.
- Support light and dark mode (`color-scheme: light dark`).
- Use semantic HTML, labels for inputs, and `aria-live` for results.
- Do not use `alert()` or `confirm()`.

## Before you finish

1. Run `npm run validate`. Fix every error.
2. Open the app in your mind as a user: the first screen must show the main function.
3. Write a short pull request description: what the app does and how to use it.

## When you improve an existing app

1. Read all files in `apps/<name>/` first.
2. Keep existing features and stored data compatible, unless the request removes them.
3. Make the smallest change. Do not rewrite the app or rename its folder.
4. Do not change the `name` in `manifest.webmanifest` unless the request asks for it.
