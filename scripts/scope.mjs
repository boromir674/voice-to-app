#!/usr/bin/env node
// Reads changed file paths from stdin, one for each line.
//   default:  exit 1 and print the files that are outside apps/<slug>/
//   --slugs:  print the affected app slugs
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { affectedSlugs, outOfScope } from './lib/scope.mjs';

const { values } = parseArgs({ options: { slugs: { type: 'boolean', default: false } } });
const files = readFileSync(0, 'utf8').split('\n').map((line) => line.trim()).filter(Boolean);

if (values.slugs) {
  console.log(affectedSlugs(files).join('\n'));
} else {
  const offenders = outOfScope(files);
  if (files.length === 0 || offenders.length) {
    console.log(files.length === 0 ? 'No changed files.' : `Outside apps/<slug>/:\n${offenders.join('\n')}`);
    process.exit(1);
  }
  console.log(`All ${files.length} file(s) are inside apps/<slug>/.`);
}
