#!/usr/bin/env node
// Creates one version tag for each app that changed since its latest tag.
// Run it after a deploy, in a checkout with all tags. Use --push to push the tags.
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { listApps } from './lib/apps.mjs';
import { planTags } from './lib/tags.mjs';

const { values } = parseArgs({ options: { push: { type: 'boolean', default: false } } });

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const treeOrEmpty = (rev, slug) => {
  try {
    return git('rev-parse', `${rev}:apps/${slug}`);
  } catch {
    return '';
  }
};

const plan = planTags(listApps('apps'), {
  listTags: (slug) => git('tag', '--list', `app/${slug}/v*`).split('\n').filter(Boolean),
  treeOf: treeOrEmpty,
  headTreeOf: (slug) => treeOrEmpty('HEAD', slug),
});

if (plan.length === 0) {
  console.log('No app changed. No tag created.');
} else {
  for (const tag of plan) {
    git('tag', tag, 'HEAD');
    console.log(`Tagged ${tag}`);
  }
  if (values.push) git('push', 'origin', ...plan.map((tag) => `refs/tags/${tag}`));
}
