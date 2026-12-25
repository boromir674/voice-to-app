import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createClient, GitHubError, pullStatus } from '../launcher/github.js';
import { buildRequest, cleanText } from '../launcher/prompts.js';
import { defaultsFromLocation, isComplete, loadSettings } from '../launcher/settings.js';

function fakeFetch(responses) {
  const calls = [];
  const impl = async (url, options) => {
    calls.push({ url, options, body: options.body ? JSON.parse(options.body) : null });
    const next = responses.shift();
    return {
      ok: next.status < 400,
      status: next.status,
      json: async () => next.json,
    };
  };
  return { impl, calls };
}

const base = { owner: 'me', repo: 'apps', token: 't0ken' };

describe('buildRequest', () => {
  it('builds a new-app issue', () => {
    const request = buildRequest({ kind: 'new', text: '  a calculator   for me ' });
    assert.equal(request.title, 'New app: a calculator for me');
    assert.match(request.body, /> a calculator for me/);
    assert.match(request.body, /Copy `template\/app\/`/);
    assert.match(request.body, /"kind":"new","slug":null/);
  });

  it('builds an improve issue for one app', () => {
    const request = buildRequest({ kind: 'improve', slug: 'todo', text: 'add dark mode' });
    assert.match(request.title, /^Improve todo:/);
    assert.match(request.body, /apps\/todo\//);
  });

  it('rejects empty text, a bad slug and a bad kind', () => {
    assert.throws(() => buildRequest({ kind: 'new', text: '   ' }), /Say or type/);
    assert.throws(() => buildRequest({ kind: 'improve', slug: '../x', text: 'a' }), /existing app/);
    assert.throws(() => buildRequest({ kind: 'delete', text: 'a' }), /Unknown request kind/);
  });

  it('limits the text length', () => {
    assert.equal(cleanText('x'.repeat(5000)).length, 2000);
  });
});

describe('GitHub client', () => {
  it('creates an issue and assigns the Copilot agent', async () => {
    const { impl, calls } = fakeFetch([{ status: 201, json: { number: 7, html_url: 'https://github.com/me/apps/issues/7', assignees: [{ login: 'Copilot' }] } }]);
    const result = await createClient({ ...base, fetchImpl: impl }).createRequest({ title: 'T', body: 'B', customInstructions: 'C' });
    assert.deepEqual(result, { number: 7, url: 'https://github.com/me/apps/issues/7', agentAssigned: true });
    assert.equal(calls[0].url, 'https://api.github.com/repos/me/apps/issues');
    assert.deepEqual(calls[0].body.assignees, ['copilot-swe-agent[bot]']);
    assert.equal(calls[0].body.agent_assignment.target_repo, 'me/apps');
    assert.equal(calls[0].options.headers.Authorization, 'Bearer t0ken');
  });

  it('reports when the agent was not assigned', async () => {
    const { impl } = fakeFetch([{ status: 201, json: { number: 8, html_url: 'u', assignees: [] } }]);
    assert.equal((await createClient({ ...base, fetchImpl: impl }).createRequest({ title: 'T', body: 'B' })).agentAssigned, false);
  });

  it('explains an authentication error', async () => {
    const { impl } = fakeFetch([{ status: 401, json: {} }]);
    await assert.rejects(createClient({ ...base, fetchImpl: impl }).listRequests(), (error) => error instanceof GitHubError && /expired/.test(error.message));
  });

  it('lists versions from newest to oldest', async () => {
    const { impl, calls } = fakeFetch([{ status: 200, json: [{ ref: 'refs/tags/app/todo/v2' }, { ref: 'refs/tags/app/todo/v10' }, { ref: 'refs/tags/app/todo/v1' }] }]);
    const versions = await createClient({ ...base, fetchImpl: impl }).listVersions('todo');
    assert.deepEqual(versions.map((entry) => entry.version), [10, 2, 1]);
    assert.ok(calls[0].url.endsWith('/git/matching-refs/tags/app/todo/v'));
  });

  it('starts the rollback workflow', async () => {
    const { impl, calls } = fakeFetch([{ status: 204 }]);
    await createClient({ ...base, fetchImpl: impl }).rollback('todo', 'app/todo/v2');
    assert.ok(calls[0].url.endsWith('/actions/workflows/rollback.yml/dispatches'));
    assert.deepEqual(calls[0].body, { ref: 'main', inputs: { app: 'todo', tag: 'app/todo/v2' } });
  });

  it('shows only agent pull requests with a clear status', async () => {
    const pulls = [
      { number: 1, title: 'a', state: 'open', draft: true, head: { ref: 'copilot/a' }, html_url: 'u1' },
      { number: 2, title: 'b', state: 'closed', merged_at: 'x', head: { ref: 'copilot/b' }, html_url: 'u2' },
      { number: 3, title: 'c', state: 'open', draft: false, head: { ref: 'feature/c' }, html_url: 'u3' },
    ];
    const { impl } = fakeFetch([{ status: 200, json: pulls }]);
    const result = await createClient({ ...base, fetchImpl: impl }).listPulls();
    assert.deepEqual(result.map((pull) => pull.status), ['working', 'merged']);
    assert.equal(pullStatus({ state: 'open', draft: false }), 'checking');
  });
});

describe('settings', () => {
  it('reads the owner and repository from a GitHub Pages address', () => {
    assert.deepEqual(defaultsFromLocation({ hostname: 'Me.github.io', pathname: '/my-apps/index.html' }), { owner: 'Me', repo: 'my-apps' });
    assert.deepEqual(defaultsFromLocation({ hostname: 'localhost', pathname: '/' }), { owner: '', repo: '' });
  });

  it('uses saved values over defaults and survives bad storage', () => {
    const storage = { getItem: () => JSON.stringify({ token: 'x', repo: 'other' }) };
    const settings = loadSettings(storage, { hostname: 'me.github.io', pathname: '/apps/' });
    assert.equal(settings.repo, 'other');
    assert.equal(settings.owner, 'me');
    assert.equal(isComplete(settings), true);
    assert.equal(isComplete(loadSettings({ getItem: () => '{broken' }, { hostname: 'localhost', pathname: '/' })), false);
  });
});
