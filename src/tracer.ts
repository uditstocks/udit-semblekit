// SembleTracer — wraps a SembleClient and ADDS request-tracing behaviour to it (composition, not
// inheritance). It decorates the client's single fetch chokepoint (`_fetch`), so every HTTP exchange
// — across all transports — is captured, redacted, and handed to a `sink` callback
// (the CLI prints it to stderr like the DevTools Network tab; an embedder can collect the records).
//
//   const client = new SembleClient(cfg);
//   new SembleTracer(client, (rec) => console.error(rec));   // `client` is now traced in place
//   await client.patients.search("smith");                    // → sink gets the full exchange
//
// Secrets (Bearer token, x-token, cookies; password/token VALUES in bodies) are redacted HERE so they
// never reach the sink, and bodies are clipped. In addition, when de-identification is on (the default,
// resolved from the client config) patient PII in request/response bodies is de-identified before it
// reaches the sink — so traces honour the same "no patient PII by default" guarantee as the CLI/MCP
// output, and turning de-id off (--no-deid / SEMBLE_DEID=false) is what surfaces raw bodies. Call
// uninstall() to restore the original behaviour.

import { redact, redactForOutput } from "./redact.js";
import type { SembleClient } from "./client.js";
import type { HttpMethod, FetchOptions, TraceRecord, TraceSink, SembleTracerOptions } from "./types.js";

type FetchFn = SembleClient["_fetch"];

const SECRET_HEADER = /^(authorization|x-token|cookie|set-cookie)$/i;

const redactHeaders = (headers: Record<string, string> = {}): Record<string, string> => {
  const redacted: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) redacted[key] = SECRET_HEADER.test(key) ? "***" : value;
  return redacted;
};

// redact secret VALUES in a JSON-ish body: any STRING-valued key whose name contains "token" or
// "password" (covers token, HBFToken, accessToken, password, …), plus a backstop that nukes any bare
// JWT-shaped value (header.payload.signature) wherever it appears.
const redactSecrets = (value: unknown): string =>
  String(value)
    .replace(/("[^"]*(?:token|password)[^"]*"\s*:\s*)"(?:[^"\\]|\\.)*"/gi, '$1"***"')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "***");

const clip = (value: unknown, max = 4000): string => {
  const text = String(value);
  return text.length > max ? text.slice(0, max) + `… (+${text.length - max} more chars)` : text;
};

// deidentifyBody(text, enabled): apply the shared patient-PII de-identifier to a (usually JSON) trace
// body. Parses JSON first so field-named identifiers (firstName, email, dob, …) are redacted as well as
// PII embedded in free text; a non-JSON body falls back to a free-text scrub. No-op when disabled, so
// operators who turn de-id off still get raw bodies. Runs AFTER redactSecrets, which keeps valid JSON.
const deidentifyBody = (text: string, enabled: boolean): string => {
  if (!enabled) return text;
  try {
    return JSON.stringify(redact(JSON.parse(text), true));
  } catch {
    return redactForOutput(text, true) as string; // non-JSON body → free-text scrub
  }
};

export class SembleTracer {
  client: SembleClient;
  sink: TraceSink;
  captureBodies: boolean;
  maxBody: number;
  deid: boolean;
  count: number;

  private _inner: FetchFn;
  private _hadOwnFetch: boolean;
  private _prevFetch: FetchFn;

  // new SembleTracer(client, sink): decorate `client` so `sink(record)` fires after every request.
  // `record` = { seq, method, url, requestHeaders, requestBody?, status?, statusText?,
  //              responseHeaders?, responseBody?, error?, durationMs }.
  constructor(client: SembleClient, sink: TraceSink, { captureBodies = true, maxBody = 4000, deid = client.config.deid }: SembleTracerOptions = {}) {
    this.client = client;
    this.sink = sink;
    this.captureBodies = captureBodies;                // false → metadata only (no headers/bodies read)
    this.maxBody = maxBody;                             // clip request/response bodies to N chars (Infinity = whole)
    this.deid = deid;                                  // de-identify patient PII in bodies (default: client config)
    this.count = 0;
    this._inner = client._fetch.bind(client);          // the undecorated fetch (what we call)
    this._hadOwnFetch = Object.prototype.hasOwnProperty.call(client, "_fetch");
    this._prevFetch = client._fetch;                   // restore target (own prop, if any)
    client._fetch = (method: HttpMethod, url: string, opts: FetchOptions = {}) => this._traced(method, url, opts);
  }

  // uninstall(): stop tracing — restore a previous own `_fetch`, else fall back to the prototype.
  uninstall(): void {
    if (this._hadOwnFetch) this.client._fetch = this._prevFetch;
    else delete (this.client as { _fetch?: FetchFn })._fetch;
  }

  async _traced(method: HttpMethod, url: string, opts: FetchOptions = {}): Promise<Response> {
    const { headers = {}, body } = opts;
    const startedAt = Date.now();
    // request detail only when capturing bodies; metadata mode keeps just method/url/status/timing.
    const reqBits: Partial<TraceRecord> = this.captureBodies
      ? { requestHeaders: redactHeaders(headers), requestBody: body == null ? undefined : this._safeBody(typeof body === "string" ? body : JSON.stringify(body)) }
      : {};
    let response: Response;
    try {
      response = await this._inner(method, url, opts);
    } catch (error) {
      this._emit({ method, url, ...reqBits, error: error instanceof Error ? error.message : String(error), durationMs: Date.now() - startedAt });
      throw error;
    }
    const record: TraceRecord = { method, url, ...reqBits, status: response.status, statusText: response.statusText, durationMs: Date.now() - startedAt };
    if (this.captureBodies) {
      try { record.responseBody = this._safeBody(await response.clone().text()); } catch { /* body not readable */ }
      record.responseHeaders = redactHeaders(Object.fromEntries(response.headers.entries()));
    }
    this._emit(record);
    return response;
  }

  // _safeBody(raw): make a body safe for the sink — strip secret values (tokens/passwords/JWTs), then
  // de-identify patient PII when de-id is on, then clip. Order matters: secret redaction runs on the raw
  // text and keeps it valid JSON, so the subsequent JSON-aware de-identification can still parse it.
  private _safeBody(raw: string): string {
    return clip(deidentifyBody(redactSecrets(raw), this.deid), this.maxBody);
  }

  // _emit(record): add a sequence number and hand the (already redacted) record to the sink.
  _emit(record: TraceRecord): void {
    this.count += 1;
    try { this.sink({ seq: this.count, ...record }); } catch { /* a misbehaving sink must never break the request */ }
  }
}
