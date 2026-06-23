// MCP stdio entry. Loads dotenv credentials, attaches any optional overlay (which registers its extra
// tools and the client.internal/* transports), builds the server with one shared SembleClient, and serves
// over stdio. Launched by bin/semble-mcp; point an MCP host (Claude, or `npx @modelcontextprotocol/
// inspector`) at that launcher. stdout is the JSON-RPC channel, so nothing else may write to it.

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadEnvFile, loadConfig } from "../config.js";
import { loadOverlay } from "../load-overlay.js";
import { SembleClient } from "../client.js";
import { buildServer } from "./server.js";

export async function run(): Promise<void> {
  loadEnvFile();              // auto-discover .env / .claude/.env for Semble credentials
  await loadOverlay();        // attach any overlay (adds its tools + client.internal/consultations/templates)
  const client = new SembleClient(loadConfig());
  const server = buildServer(client);
  await server.connect(new StdioServerTransport());
}
