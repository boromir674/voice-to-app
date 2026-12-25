#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { startServer } from './lib/server.mjs';

const { values } = parseArgs({
  options: { site: { type: 'string', default: '_site' }, port: { type: 'string', default: '8080' } },
});
const { port } = await startServer(values.site, Number(values.port));
console.log(`Serving ${values.site} at http://127.0.0.1:${port}/`);
