/**
 * What `make local` runs: the backend and Moto, a stand-in for AWS, so signing in can be tried
 * with made-up people. It's a separate program from src/index.ts because it trusts Moto's keys,
 * which are public. Nothing in src/ can import from here.
 */
import { serve } from '@hono/node-server';
import { createApp } from '../src/app.ts';
import { withDocs } from '../src/docs.ts';
import { run } from '../src/server.ts';
import { cognitoTokens } from '../src/sign-in.ts';
import { ALEX, MOTO, motoKeys, SAM, setUpMoto } from './moto.ts';
import { letLocalPagesIn } from './pages.ts';
import { createProxy } from './proxy.ts';

// Never a setting: anyone who can reach this can sign in as anyone.
const hostname = '127.0.0.1';
const PROXY_PORT = 3002;

const trusted = await setUpMoto();
const app = createApp(cognitoTokens(trusted, motoKeys));

serve({ fetch: createProxy(MOTO).fetch, hostname, port: PROXY_PORT });

run(
  {
    fetch: letLocalPagesIn(withDocs(app)).fetch,
    hostname,
    port: Number(process.env['PORT'] ?? 3000),
  },
  (address) => {
    const cognito = `http://${hostname}:${PROXY_PORT}`;
    const signIn = JSON.stringify({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: trusted.clientId,
      AuthParameters: { USERNAME: SAM.email, PASSWORD: SAM.password },
    });
    console.log(`The backend is running at ${address}, and its docs are at ${address}/docs
Cognito's stand-in is at ${cognito}

User pool: ${trusted.userPoolId}
App: ${trusted.clientId}

Made-up people:
  ${SAM.email}, with the password ${SAM.password}
  ${ALEX.email}, with the temporary password ${ALEX.password}, who has to choose a new one

Sign in as Sam, and copy the AccessToken from the answer:
  curl ${cognito} -H 'Content-Type: application/x-amz-json-1.1' \\
    -H 'X-Amz-Target: AWSCognitoIdentityProviderService.InitiateAuth' \\
    -d '${signIn}'

Ask the backend who that is:
  curl ${address}/me -H 'Authorization: Bearer <AccessToken>'

\`make down\` stops Moto, which forgets everything.`);
  },
);
