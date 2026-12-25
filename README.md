# Voice to App

Say what you need. A Copilot agent builds it as a Progressive Web App. GitHub Actions publishes it. You install it from your phone.

```
voice → Launcher PWA → issue for the Copilot agent → pull request → checks → merge → GitHub Pages → installed app
```

## Start

Open [docs/index.html](docs/index.html) in a browser. It is the whole documentation in one file, with a tutorial,
how-to guides, reference and explanation. The first setup takes six how-to guides. Start with
"Set up the repository".

## What is in this repository

| Folder | Content |
|---|---|
| `launcher/` | The Launcher PWA: voice input, request, app list, versions, rollback |
| `apps/` | The generated apps. `hello` is a sample. |
| `template/app/` | The starting point that the agent copies for each app |
| `scripts/` | Validation, site build, version tags, smoke test |
| `.github/` | Instructions for the agent, and the workflows |
| `test/` | Unit tests |
| `docs/` | `index.html`: the whole documentation in one file (Diátaxis) |

## Develop locally

```bash
npm install
npm test
npm run validate
npm run build
npx playwright install chromium   # one time
npm run smoke
npm run serve                     # http://127.0.0.1:8080/
```

Node.js 22 or later is required.
