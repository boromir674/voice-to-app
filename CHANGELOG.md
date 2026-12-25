# Changelog

All notable changes to this project are in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

Nothing yet. The prioritized backlog from the persona workshop is the input for the next iteration.

## [0.1.0] - 2026-12-25

First version. It covers phases 1 to 4 of the plan: bicycle, scooter, motorbike and car.
The pipeline was tested with unit tests, a headless browser, and a mocked GitHub API.
It has not run against real GitHub yet.

### Added

- **Launcher PWA** (`launcher/`):
  - voice input with the browser speech API, with the keyboard microphone as a fallback;
  - new-app and improve-app requests, sent as a GitHub issue assigned to the Copilot agent;
  - an app list read from `apps.json`;
  - an agent work list with the status queued, working, checking, merged or closed;
  - a version list and a rollback button.
- **Agent guardrails**: `.github/copilot-instructions.md`, `.github/instructions/apps.instructions.md`, and the app template in `template/app/`.
- **Sample app**: `apps/hello`.
- **Scripts** (`scripts/`):
  - an app validator (name, files, manifest, size, file types, external resources, syntax, reserved `v2a.` prefix);
  - a site builder that injects a Content Security Policy and generates icons;
  - a version tagger (`app/<name>/vN`);
  - a scope check for the changed files;
  - a local static server;
  - a headless-browser smoke test.
- **Workflows** (`.github/workflows/`):
  - `validate.yml`: checks agent pull requests with trusted code from `main`, asks `@copilot` to fix failures (default 2 retries), and merges pull requests that only change `apps/<name>/`;
  - `deploy.yml`: validates, builds, publishes to GitHub Pages, and creates version tags;
  - `rollback.yml`: restores an app from a version tag and deploys;
  - `ci.yml`: unit tests, build and smoke test for the tooling.
- **Repository variables**: `AUTOMERGE=off` stops automatic merge. `MAX_RETRIES` sets the retry limit.
- **Unit tests**: 39 tests in `test/`.
- **Documentation**: `docs/index.html` is one self-contained file in the Diátaxis structure.
  It has one tutorial, 11 how-to guides, 3 reference pages, and 2 explanation pages. It includes a flow diagram.
- `README.md` with the repository overview and the local commands.

### Known limits

- Not verified on real GitHub: whether Copilot pull requests leave the draft state when the agent finishes.
- Not verified on real GitHub: whether Actions runs on Copilot pull requests without approval.
- All apps share one origin with the Launcher. A generated app can read the Launcher token from local storage.
  The Content Security Policy blocks network leaks but not navigation leaks.
- The repository has no git remote. Nothing was pushed.
