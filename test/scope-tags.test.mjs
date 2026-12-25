import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { affectedSlugs, outOfScope } from '../scripts/lib/scope.mjs';
import { latestVersion, planTags, tagFor } from '../scripts/lib/tags.mjs';

describe('scope', () => {
  it('accepts files inside apps/<slug>/', () => {
    assert.deepEqual(outOfScope(['apps/todo/index.html', 'apps/todo/img/a.png']), []);
  });

  it('flags workflow, script and launcher files', () => {
    const files = ['.github/workflows/deploy.yml', 'scripts/build-site.mjs', 'launcher/app.js', 'apps/todo/index.html'];
    assert.deepEqual(outOfScope(files), files.slice(0, 3));
  });

  it('flags path tricks and invalid slugs', () => {
    assert.equal(outOfScope(['apps/../scripts/x.mjs', 'apps/Bad_Name/index.html', 'apps/todo']).length, 3);
  });

  it('lists each affected app once', () => {
    assert.deepEqual(affectedSlugs(['apps/bb/x.html', 'apps/aa/x.html', 'apps/aa/y.js', 'README.md']), ['aa', 'bb']);
  });
});

describe('tags', () => {
  it('finds the latest version and ignores look-alike tags', () => {
    const tags = ['app/todo/v1', 'app/todo/v10', 'app/todo/v2', 'app/todo-v2/v7', 'app/todo/vx'];
    assert.equal(latestVersion(tags, 'todo'), 10);
    assert.equal(latestVersion([], 'todo'), 0);
  });

  const gitWith = (tags, trees) => ({
    listTags: (slug) => tags[slug] ?? [],
    treeOf: (rev) => trees[rev],
    headTreeOf: (slug) => trees[`head:${slug}`],
  });

  it('tags a new app as v1', () => {
    assert.deepEqual(planTags(['new'], gitWith({}, { 'head:new': 't1' })), ['app/new/v1']);
  });

  it('tags a changed app with the next version', () => {
    const git = gitWith({ todo: [tagFor('todo', 1), tagFor('todo', 2)] }, { 'app/todo/v2': 'old', 'head:todo': 'new' });
    assert.deepEqual(planTags(['todo'], git), ['app/todo/v3']);
  });

  it('does not tag an unchanged app', () => {
    const git = gitWith({ todo: ['app/todo/v2'] }, { 'app/todo/v2': 'same', 'head:todo': 'same' });
    assert.deepEqual(planTags(['todo'], git), []);
  });
});
