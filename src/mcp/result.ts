// Shared MCP tool-result helpers. `ok()` runs every tool's payload through the de-identifier before it
// leaves the server, so an AI client never receives patient direct identifiers unless de-id is turned off
// (SEMBLE_DEID=false at launch). Both the core open-API tools and the overlay's internal tools import these,
// so the redaction switch is in ONE place. No MCP SDK import here — safe for the overlay to load.

import { redactForOutput } from "../redact.js";

export type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

let deid = true;

// setMcpDeid(enabled): set the server-wide de-id state (resolved from config/env at startup). Not exposed
// as a per-tool argument — agents cannot turn redaction off themselves; only the operator can, at launch.
export function setMcpDeid(enabled: boolean): void {
  deid = enabled;
}

export const ok = (data: unknown): ToolResult => {
  const result = redactForOutput(data, deid);
  return { content: [{ type: "text", text: typeof result === "string" ? result : JSON.stringify(result, null, 2) }] };
};

export const fail = (error: unknown): ToolResult => ({
  content: [{ type: "text", text: "error: " + (error instanceof Error ? error.message : String(error)) }],
  isError: true,
});
