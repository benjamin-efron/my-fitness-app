import { serve } from '@hono/node-server';
import { startTelemetry } from './telemetry.ts';

interface Server {
  fetch: (request: Request) => Response | Promise<Response>;
  hostname: string;
  port: number;
}

/**
 * Serves requests until the program is told to stop, then finishes the open ones. It records them
 * if OTEL_EXPORTER_OTLP_ENDPOINT is set. `onReady` gets the server's address.
 */
export function run({ fetch, hostname, port }: Server, onReady: (address: string) => void) {
  const telemetry = process.env['OTEL_EXPORTER_OTLP_ENDPOINT'] ? startTelemetry() : undefined;

  const server = serve({ fetch, hostname, port }, (address) => {
    onReady(`http://${hostname}:${String(address.port)}`);
  });

  async function stop() {
    // Take no new requests, and finish the open ones.
    await new Promise((resolve) => server.close(resolve));
    await telemetry?.stop();
    process.exit(0);
  }

  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => void stop());
  }
}
