// Shared helpers for the command layer: stdout/stderr output, client construction, stdin reading,
// and the error→exit-code mapping. Lives apart from cli.js (the program assembler) so command
// modules don't import the module that imports them — breaking the commands ↔ cli.js cycle.

import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "../config.js";
import { SembleClient } from "../client.js";
import { SembleTracer } from "../tracer.js";
import { redactForOutput } from "../redact.js";
import { SembleError, SembleValidationError, SembleConfigError } from "../errors.js";
import type { TraceRecord, TraceSink } from "../types.js";

// The global options every command sees (commander's optsWithGlobals merges these in). Per-command
// options ride along too, so an index signature keeps subcommand flags (limit, resolve, …) reachable.
export interface GlobalOptions {
  profile?: string;
  json?: boolean;
  trace?: boolean;
  traceFull?: boolean;
  envFile?: string;
  deid?: boolean;
  [key: string]: unknown;
}

// De-identify CLI output by default — clientFor() flips this from the resolved config (flag / $SEMBLE_DEID).
let outputDeid = true;
export function setOutputDeid(enabled: boolean): void {
  outputDeid = enabled;
}

// out(data): primary output → stdout, with direct patient identifiers redacted unless de-id is off.
// A string is printed as-is (free-text scrubbed); anything else is pretty JSON.
export function out(data: unknown): void {
  const result = redactForOutput(data, outputDeid);
  process.stdout.write(typeof result === "string" ? result + "\n" : JSON.stringify(result, null, 2) + "\n");
}

// msg(s): human/diagnostic messaging → stderr.
export function msg(s: string): void {
  process.stderr.write(s + "\n");
}

// clientFor(opts, profileOverride): build a SembleClient for the chosen profile, ALWAYS wrapped in a
// SembleTracer. By default it records metadata only (method/url/status/timing → .semble/trace.jsonl)
// so there is an audit trail with no patient data on disk; --trace (or $SEMBLE_TRACE) captures the
// full request/response (headers + bodies) to the file and echoes it to stderr.
export function clientFor(opts: GlobalOptions = {}, profileOverride?: string): SembleClient {
  // --no-deid forces de-id off for this invocation; otherwise the config resolves it ($SEMBLE_DEID, default on).
  const client = new SembleClient(loadConfig({ profile: profileOverride || opts.profile, deid: opts.deid === false ? false : undefined }));
  setOutputDeid(client.getConfig().deid);
  const full = !!(opts.traceFull || process.env.SEMBLE_TRACE_FULL);
  const tracing = full || !!(opts.trace || process.env.SEMBLE_TRACE);
  // --trace clips bodies to 4000 chars (or $SEMBLE_TRACE_MAX); --trace-full keeps them whole.
  const maxBody = full ? Infinity : (Number(process.env.SEMBLE_TRACE_MAX) > 0 ? Number(process.env.SEMBLE_TRACE_MAX) : 4000);
  new SembleTracer(client, makeTraceSink({ tracing, json: !!opts.json }), { captureBodies: tracing, maxBody });
  return client;
}

// makeTraceSink({ tracing, json }): a SembleTracer sink. ALWAYS appends the record as a JSON line to
// `<$SEMBLE_TRACE_DIR or ./.semble>/trace.jsonl` (metadata-only unless tracing, so no patient data is
// persisted by default). When `tracing` (from --trace / $SEMBLE_TRACE) it also echoes the full record
// to stderr — JSON with --json, else a DevTools-style block. Records arrive already redacted.
function makeTraceSink({ tracing = false, json = false }: { tracing?: boolean; json?: boolean } = {}): TraceSink {
  const dir = process.env.SEMBLE_TRACE_DIR || join(process.cwd(), ".semble");
  const file = join(dir, "trace.jsonl");
  let dirReady = false, announced = false;
  const persist = (traceRecord: TraceRecord): void => {
    try {
      if (!dirReady) { mkdirSync(dir, { recursive: true }); dirReady = true; }
      appendFileSync(file, JSON.stringify({ ts: new Date().toISOString(), ...traceRecord }) + "\n");
      if (tracing && !announced && !json) { announced = true; msg(`# trace → ${file}`); }
    } catch { /* never break the command over a trace-file write */ }
  };
  return (traceRecord: TraceRecord): void => {
    persist(traceRecord);
    if (!tracing) return;                 // metadata-only: persisted to file, nothing on stderr
    if (json) { msg(JSON.stringify(traceRecord)); return; }
    const lines = [`\n— HTTP #${traceRecord.seq} —  ${traceRecord.method} ${traceRecord.url}`, "  request headers:"];
    for (const [key, value] of Object.entries(traceRecord.requestHeaders || {})) lines.push(`    ${key}: ${value}`);
    if (traceRecord.requestBody) lines.push(`  request body: ${traceRecord.requestBody}`);
    if (traceRecord.error) {
      lines.push(`  ✗ network error: ${traceRecord.error}  (${traceRecord.durationMs}ms)`);
    } else {
      lines.push(`  ← ${traceRecord.status} ${traceRecord.statusText || ""}  (${traceRecord.durationMs}ms)`, "  response headers:");
      for (const [key, value] of Object.entries(traceRecord.responseHeaders || {})) lines.push(`    ${key}: ${value}`);
      if (traceRecord.responseBody != null) lines.push(`  response body: ${traceRecord.responseBody}`);
    }
    msg(lines.join("\n"));
  };
}

// readStdin(): read all of stdin as a UTF-8 string (for create/update JSON input).
export async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

// runAction(fn): execute an action, mapping thrown library errors to exit codes.
export async function runAction(fn: () => Promise<void> | void): Promise<void> {
  try {
    await fn();
  } catch (error) {
    if (error instanceof SembleValidationError || error instanceof SembleConfigError) {
      msg("error: " + error.message);
      process.exitCode = 2;
    } else {
      msg("error: " + (error instanceof SembleError ? error.message : error instanceof Error ? error.message : String(error)));
      const details = error instanceof SembleError ? (error.details as { available?: Array<{ _id: string; name: string }> } | undefined) : undefined;
      if (details?.available) {
        msg("available:");
        for (const entry of details.available) msg(`  ${entry._id}  ${entry.name}`);
      }
      process.exitCode = 1;
    }
  }
}
