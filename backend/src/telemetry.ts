/**
 * Records what the backend does, as OpenTelemetry traces: one for each request, with its route,
 * status, time and any error. `make apm` shows them on this computer. OpenTelemetry is an open
 * standard, so where they're sent is a setting, and the rest of the code doesn't know.
 */
import { type Attributes, context, trace } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  BatchSpanProcessor,
  type ReadableSpan,
  type SpanExporter,
  type SpanProcessor,
  TracerProvider,
} from '@opentelemetry/sdk-trace';

/**
 * The only details that are ever recorded. Before adding one, check it can't hold anything
 * private, such as a token, an email, workout data, or a whole URL or error message. Stack traces
 * are recorded too, once `withoutMessage` has cleaned them. `exception.type` isn't, because it can
 * be an error's code, which can hold anything: `error.type` has the error's class.
 */
const RECORDED = new Set([
  'http.request.method',
  'http.response.status_code',
  'http.route',
  'error.type',
]);

/** A line of a stack trace that says where, such as `    at save (file:///repo/src/app.ts:12:3)`. */
const STACK_LINE = /^\s+at .*(:\d+:\d+|<anonymous>|native)\)?$/;

/** Where an error happened. Its message is cut out, because it can hold anything, even a STACK_LINE. */
function withoutMessage(stack: string, message: string) {
  const start = stack.indexOf(message);
  if (start === -1) return '';
  const lines = stack.slice(start + message.length).split('\n');
  return lines.filter((line) => STACK_LINE.test(line)).join('\n');
}

function allowed(attributes: Attributes = {}): Attributes {
  const kept = Object.entries(attributes).filter(([name]) => RECORDED.has(name));
  const stack = attributes['exception.stacktrace'];
  const message = attributes['exception.message'] ?? '';
  return {
    ...Object.fromEntries(kept),
    ...(typeof stack === 'string' &&
      typeof message === 'string' && { 'exception.stacktrace': withoutMessage(stack, message) }),
  };
}

/** Drops everything that isn't in RECORDED on the way out, whichever library recorded it. */
export function withoutPrivateData(exporter: SpanExporter): SpanExporter {
  const clean = (span: ReadableSpan): ReadableSpan => ({
    name: span.name,
    kind: span.kind,
    spanContext: () => span.spanContext(),
    ...(span.parentSpanContext && { parentSpanContext: span.parentSpanContext }),
    startTime: span.startTime,
    endTime: span.endTime,
    // Without its message, which is the error's.
    status: { code: span.status.code },
    attributes: allowed(span.attributes),
    links: span.links.map(({ context }) => ({ context })),
    events: span.events.map(({ name, time, attributes }) => ({
      name,
      time,
      attributes: allowed(attributes),
    })),
    duration: span.duration,
    ended: span.ended,
    resource: span.resource,
    instrumentationScope: span.instrumentationScope,
    droppedAttributesCount: span.droppedAttributesCount,
    droppedEventsCount: span.droppedEventsCount,
    droppedLinksCount: span.droppedLinksCount,
  });
  return {
    export: (spans, done) => {
      exporter.export(spans.map(clean), done);
    },
    shutdown: () => exporter.shutdown(),
    forceFlush: async () => exporter.forceFlush?.(),
  };
}

/** Sends traces to OTEL_EXPORTER_OTLP_ENDPOINT, a setting the exporter reads by itself. */
const toEndpoint = () =>
  new BatchSpanProcessor({ exporter: withoutPrivateData(new OTLPTraceExporter()) });

/** Starts recording. Until this is called, the backend works the same and records nothing. */
export function startTelemetry(processor: SpanProcessor = toEndpoint()) {
  // Lets work inside a request, such as a query, find the trace it belongs to.
  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
  const provider = new TracerProvider({
    resource: resourceFromAttributes({ 'service.name': 'simplefitness-backend' }),
    spanProcessors: [processor],
  });
  trace.setGlobalTracerProvider(provider);

  return {
    /** Sends what's left. It gives up after a second, since nothing may be there to receive it. */
    stop: () =>
      Promise.race([
        provider.shutdown().catch(() => undefined),
        new Promise<void>((resolve) => setTimeout(resolve, 1000)),
      ]),
  };
}
