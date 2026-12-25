#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { listApps, validateAll } from './lib/apps.mjs';

const { values } = parseArgs({ options: { apps: { type: 'string', default: 'apps' } } });
const failures = validateAll(values.apps);
const count = listApps(values.apps).length;

if (Object.keys(failures).length === 0) {
  console.log(`OK: ${count} app(s) valid in ${values.apps}`);
} else {
  for (const [slug, errors] of Object.entries(failures)) {
    console.log(`FAIL apps/${slug}`);
    errors.forEach((error) => console.log(`  - ${error}`));
  }
  process.exit(1);
}
