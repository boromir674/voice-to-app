#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { buildSite } from './lib/site.mjs';

const { values } = parseArgs({
  options: {
    apps: { type: 'string', default: 'apps' },
    launcher: { type: 'string', default: 'launcher' },
    out: { type: 'string', default: '_site' },
    commit: { type: 'string', default: process.env.GITHUB_SHA ?? 'local' },
  },
});

const index = buildSite({
  appsDir: values.apps,
  launcherDir: values.launcher,
  outDir: values.out,
  commit: values.commit,
});
console.log(`Built ${values.out}: launcher + ${index.apps.length} app(s)`);
