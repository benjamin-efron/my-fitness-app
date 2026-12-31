/**
 * Moto, a stand-in for AWS that `make local` runs in Docker. Its signing keys are public, so anyone
 * can make a token that they accept: never use them for anything but `make local`.
 */
import { type Fetcher } from 'aws-jwt-verify/https';
import { z } from 'zod';

/** Where compose.yaml puts it. */
export const MOTO = 'http://127.0.0.1:3003';

const NAME = 'simplefitness-local';

/** Made-up people. Moto forgets them when it stops. */
export const SAM = { email: 'sam@example.com', password: 'Made-up-password-1' };
/** Alex has to choose a new password when signing in for the first time. */
export const ALEX = { email: 'alex@example.com', password: 'Made-up-password-2' };

/** Asks Moto's version of Cognito to do something. */
async function cognito(action: string, input: object): Promise<unknown> {
  const response = await fetch(MOTO, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': `AWSCognitoIdentityProviderService.${action}`,
    },
    body: JSON.stringify(input),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Moto refused ${action}: ${text}`);
  return text ? JSON.parse(text) : undefined;
}

async function findOrMakePool() {
  const { UserPools } = z
    .object({ UserPools: z.array(z.object({ Id: z.string(), Name: z.string() })) })
    .parse(await cognito('ListUserPools', { MaxResults: 60 }));
  const existing = UserPools.find(({ Name }) => Name === NAME);
  if (existing) return existing.Id;

  const made = await cognito('CreateUserPool', {
    PoolName: NAME,
    UsernameAttributes: ['email'],
    AdminCreateUserConfig: { AllowAdminCreateUserOnly: true },
  });
  return z.object({ UserPool: z.object({ Id: z.string() }) }).parse(made).UserPool.Id;
}

async function findOrMakeClient(UserPoolId: string) {
  const { UserPoolClients } = z
    .object({
      UserPoolClients: z.array(z.object({ ClientId: z.string(), ClientName: z.string() })),
    })
    .parse(await cognito('ListUserPoolClients', { UserPoolId, MaxResults: 60 }));
  const existing = UserPoolClients.find(({ ClientName }) => ClientName === NAME);
  if (existing) return existing.ClientId;

  const made = await cognito('CreateUserPoolClient', {
    UserPoolId,
    ClientName: NAME,
    GenerateSecret: false,
    ExplicitAuthFlows: ['ALLOW_USER_PASSWORD_AUTH', 'ALLOW_REFRESH_TOKEN_AUTH'],
  });
  return z.object({ UserPoolClient: z.object({ ClientId: z.string() }) }).parse(made).UserPoolClient
    .ClientId;
}

/** Adds someone with a temporary password. If they're there already, they keep the one they have. */
async function addPerson(UserPoolId: string, { email, password }: typeof SAM) {
  try {
    await cognito('AdminCreateUser', {
      UserPoolId,
      Username: email,
      TemporaryPassword: password,
      UserAttributes: [{ Name: 'email', Value: email }],
      MessageAction: 'SUPPRESS',
    });
  } catch (error) {
    if (!String(error).includes('UsernameExistsException')) throw error;
  }
}

/** Makes the user pool, the app and the people, unless they're there from before a restart. */
export async function setUpMoto() {
  const userPoolId = await findOrMakePool();
  const clientId = await findOrMakeClient(userPoolId);
  await addPerson(userPoolId, SAM);
  await cognito('AdminSetUserPassword', {
    UserPoolId: userPoolId,
    Username: SAM.email,
    Password: SAM.password,
    Permanent: true,
  });
  await addPerson(userPoolId, ALEX);
  return { userPoolId, clientId };
}

/** Gets the public keys from Moto instead of the address in AWS that the library asks for. */
export const motoKeys: Fetcher = {
  fetch: async (address) => {
    const response = await fetch(MOTO + new URL(address).pathname);
    if (!response.ok) throw new Error(`Moto has no keys: ${response.status}`);
    return response.arrayBuffer();
  },
};
