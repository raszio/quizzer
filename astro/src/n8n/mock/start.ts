// `npm run mock`: runs the mock until it is stopped. Options are in docs/n8n-contract.md.
import { parseArgs } from 'node:util';
import { startMock } from './server.ts';

const { values, positionals } = parseArgs({
  options: { port: { type: 'string', default: '5678' }, fail: { type: 'boolean', default: false }, slow: { type: 'boolean', default: false } },
  allowPositionals: true,
});
const delayMs = values.slow ? Number(positionals[0] ?? 5000) : 0;
if (Number.isNaN(delayMs) || positionals.length > (values.slow ? 1 : 0)) {
  console.error('Usage: npm run mock -- [--port 5678] [--fail] [--slow [milliseconds]]');
  process.exit(1);
}

const mock = await startMock({ port: Number(values.port) });
mock.control({ fail: values.fail, delayMs });
console.log(`N8N mock at ${mock.baseUrl}
Password: senha-de-exemplo. Phones: 11900000001 (no votes yet) to 11900000030.
${values.fail ? 'Every request fails.\n' : ''}${delayMs ? `Every answer takes ${delayMs} ms.\n` : ''}Press Ctrl+C to stop.`);
