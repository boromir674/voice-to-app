import { createClient } from './github.js';
import { buildRequest } from './prompts.js';
import { isComplete, loadSettings, saveSettings } from './settings.js';
import { createRecognizer } from './speech.js';

const $ = (id) => document.getElementById(id);
let settings = loadSettings(localStorage, location);
let apps = [];

function setStatus(message, isError = false) {
  const status = $('status');
  status.textContent = message;
  status.classList.toggle('error', isError);
}

function client() {
  if (!isComplete(settings)) {
    $('settings').showModal();
    throw new Error('Fill in the settings first.');
  }
  return createClient(settings);
}

const appsBase = () => settings.appsBase || new URL('./', location.href).href;

function element(tag, { text, className, href, attributes } = {}) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  if (href) node.href = href;
  Object.entries(attributes ?? {}).forEach(([key, value]) => node.setAttribute(key, value));
  return node;
}

function renderList(list, rows, emptyText) {
  list.replaceChildren(...(rows.length ? rows : [element('li', { text: emptyText })]));
}

function renderApps() {
  const target = $('target');
  const selected = target.value;
  target.replaceChildren(
    element('option', { text: 'New app', attributes: { value: '' } }),
    ...apps.map((app) => element('option', { text: `Improve: ${app.name}`, attributes: { value: app.slug } })),
  );
  target.value = apps.some((app) => app.slug === selected) ? selected : '';

  renderList($('apps'), apps.map((app) => {
    const info = element('div', { className: 'grow' });
    info.append(element('strong', { text: app.name }), element('small', { text: app.description }));
    const open = element('a', { text: 'Open', href: new URL(app.path, appsBase()).href });
    const versions = element('button', { text: 'Versions', attributes: { type: 'button' } });
    versions.addEventListener('click', () => showVersions(app));
    const row = element('li');
    row.append(element('img', { attributes: { src: new URL(app.icon, appsBase()).href, alt: '', width: 44, height: 44 } }), info, open, versions);
    return row;
  }), 'No apps yet.');
}

async function loadApps() {
  try {
    const response = await fetch(new URL('apps.json', appsBase()), { cache: 'no-store' });
    if (!response.ok) throw new Error(String(response.status));
    apps = (await response.json()).apps;
  } catch {
    setStatus('Could not load the app list. Check the apps address in Settings.', true);
  }
  renderApps();
}

async function loadWork() {
  if (!isComplete(settings)) return renderList($('work'), [], 'Fill in the settings to see agent work.');
  try {
    const github = createClient(settings);
    const pulls = await github.listPulls();
    const requests = await github.listRequests();
    const rows = [
      ...pulls.map((pull) => ({ ...pull, label: pull.status })),
      ...requests.filter((request) => request.state === 'open').map((request) => ({ ...request, label: 'queued' })),
    ].map((item) => {
      const info = element('div', { className: 'grow' });
      info.append(element('strong', { text: item.title }), element('small', { text: `#${item.number}` }));
      const row = element('li');
      row.append(info, element('span', { text: item.label, className: 'badge' }), element('a', { text: 'View', href: item.url }));
      return row;
    });
    renderList($('work'), rows, 'No agent work yet.');
  } catch (error) {
    renderList($('work'), [element('li', { text: error.message })], '');
  }
}

async function showVersions(app) {
  $('versions-title').textContent = `Versions of ${app.name}`;
  renderList($('version-list'), [element('li', { text: 'Loading…' })], '');
  $('versions').showModal();
  try {
    const versions = await client().listVersions(app.slug);
    renderList($('version-list'), versions.map((entry, index) => {
      const row = element('li');
      const rollback = element('button', { text: index === 0 ? 'Current' : 'Roll back', attributes: { type: 'button' } });
      rollback.disabled = index === 0;
      rollback.addEventListener('click', async () => {
        if (!confirm(`Roll ${app.name} back to version ${entry.version}?`)) return;
        try {
          await client().rollback(app.slug, entry.tag);
          $('versions').close();
          setStatus(`Rollback of ${app.name} to version ${entry.version} started. It is live in about 2 minutes.`);
        } catch (error) {
          setStatus(error.message, true);
        }
      });
      row.append(element('div', { text: `Version ${entry.version}`, className: 'grow' }), rollback);
      return row;
    }), 'No versions yet. A version appears after the first deploy.');
  } catch (error) {
    renderList($('version-list'), [element('li', { text: error.message })], '');
  }
}

$('compose').addEventListener('submit', async (event) => {
  event.preventDefault();
  const send = $('send');
  send.disabled = true;
  try {
    const slug = $('target').value;
    const request = buildRequest({ kind: slug ? 'improve' : 'new', slug, text: $('text').value });
    const issue = await client().createRequest(request);
    $('text').value = '';
    setStatus(issue.agentAssigned
      ? `Sent as issue #${issue.number}. The agent is working. GitHub will notify you.`
      : `Issue #${issue.number} was created, but the agent was not assigned. Check that Copilot is enabled for the repository.`, !issue.agentAssigned);
    loadWork();
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    send.disabled = false;
  }
});

const mic = $('mic');
let textBeforeSpeech = '';
let listening = false;
const recognizer = createRecognizer({
  onText: (transcript) => { $('text').value = `${textBeforeSpeech} ${transcript}`.trim(); },
  onState: (state) => {
    listening = state;
    mic.textContent = state ? 'Stop' : 'Speak';
  },
  onError: (code) => setStatus(`Speech input stopped: ${code}. You can use the keyboard microphone.`, true),
});
if (recognizer) {
  mic.hidden = false;
  mic.addEventListener('click', () => {
    if (listening) return recognizer.stop();
    textBeforeSpeech = $('text').value;
    return recognizer.start();
  });
}

$('settings-open').addEventListener('click', () => {
  ['owner', 'repo', 'token', 'branch'].forEach((key) => { $(key).value = settings[key]; });
  $('apps-base').value = settings.appsBase;
  $('settings').showModal();
});
$('settings-cancel').addEventListener('click', () => $('settings').close());
$('settings-form').addEventListener('submit', () => {
  settings = {
    owner: $('owner').value.trim(),
    repo: $('repo').value.trim(),
    token: $('token').value.trim(),
    branch: $('branch').value.trim() || 'main',
    appsBase: $('apps-base').value.trim(),
  };
  saveSettings(localStorage, settings);
  loadApps();
  loadWork();
});
$('versions-close').addEventListener('click', () => $('versions').close());
$('refresh').addEventListener('click', () => { loadApps(); loadWork(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
loadApps();
loadWork();
