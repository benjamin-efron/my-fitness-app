// Where the backend starts.
import { serve } from '@hono/node-server';
import { app } from './app.ts';

// Only this computer can reach it, unless HOST says otherwise.
const hostname = process.env['HOST'] ?? '127.0.0.1';
const port = Number(process.env['PORT'] ?? 3000);

// Off unless asked for, so the docs can't end up on a hosted backend by accident.
const docs = process.env['DOCS'] === 'on' ? await import('./docs.ts') : undefined;
const { fetch } = docs ? docs.withDocs(app) : app;

const server = serve({ fetch, hostname, port }, (address) => {
  console.log(`The backend is running at http://${hostname}:${String(address.port)}`);
});

// Take no new requests, and finish the open ones. Node exits by itself once they're done.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    server.close();
  });
}
