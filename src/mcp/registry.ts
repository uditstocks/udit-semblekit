// MCP tool registry — the extension point optional overlays use to contribute tools, mirroring the CLI's
// registerCliCommands. The McpServer import is TYPE-ONLY (erased at compile), so this module carries no
// runtime SDK import: loading it — e.g. via the internal overlay, which the CLI also loads — does NOT pull
// the MCP SDK into the CLI. Only the MCP entry (server.ts/run.ts) imports the SDK for real.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { SembleClient } from "../client.js";

// A registrar adds tools to a freshly built server, bound to the shared client.
export type McpToolRegistrar = (server: McpServer, client: SembleClient) => void;

const registrars: McpToolRegistrar[] = [];

// registerMcpTools(registrar): have an optional overlay contribute tools to the MCP server.
export function registerMcpTools(registrar: McpToolRegistrar): void {
  registrars.push(registrar);
}

// getMcpRegistrars(): the registrars to apply when building a server (empty in the public build).
export function getMcpRegistrars(): McpToolRegistrar[] {
  return registrars;
}
