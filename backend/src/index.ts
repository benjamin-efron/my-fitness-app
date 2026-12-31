// Where the backend starts.
import { createApp } from './app.ts';
import { run } from './server.ts';
import { cognitoTokens, trustedUserPool } from './sign-in.ts';

function readUserPool() {
  try {
    return trustedUserPool(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

const app = createApp(cognitoTokens(readUserPool()));

// Off unless asked for, so the docs can't end up on a hosted backend by accident.
const docs = process.env['DOCS'] === 'on' ? await import('./docs.ts') : undefined;
const { fetch } = docs ? docs.withDocs(app) : app;

run(
  {
    fetch,
    // Only this computer can reach it, unless HOST says otherwise.
    hostname: process.env['HOST'] ?? '127.0.0.1',
    port: Number(process.env['PORT'] ?? 3000),
  },
  (address) => {
    console.log(`The backend is running at ${address}`);
  },
);
