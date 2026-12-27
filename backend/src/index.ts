// Where the backend starts.
import { serve } from '@hono/node-server';
import { app } from './app.ts';

// Only this computer can reach it, unless HOST says otherwise.
const hostname = process.env['HOST'] ?? '127.0.0.1';
const port = Number(process.env['PORT'] ?? 3000);

serve({ fetch: app.fetch, hostname, port }, (address) => {
  console.log(`The backend is running at http://${hostname}:${String(address.port)}`);
});
