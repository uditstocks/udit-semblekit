// The semblekit MCP server (stdio). Exposes the OPEN GraphQL API resources as one tool per action
// (contacts, patients & relationships, users) — the public surface, present in every build. An optional
// overlay can register further tools via the registry (the internal app API overlay adds consultation +
// template tools), so the public/private split matches the CLI exactly. Tools are read-only by design;
// writes are intentionally not exposed to an LLM here.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { SembleClient } from "../client.js";
import { getMcpRegistrars } from "./registry.js";

// ── tool-result helpers ────────────────────────────────────────────────────────
export type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

export const ok = (data: unknown): ToolResult => ({
  content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data, null, 2) }],
});

export const fail = (error: unknown): ToolResult => ({
  content: [{ type: "text", text: "error: " + (error instanceof Error ? error.message : String(error)) }],
  isError: true,
});

// Shared annotation for the read tools: no side effects, talks to an external system.
export const READ_ONLY = { readOnlyHint: true, openWorldHint: true } as const;

// registerOpenTools(server, client): the OPEN GraphQL API tools — present in every build.
export function registerOpenTools(server: McpServer, client: SembleClient): void {
  server.registerTool("semble_patient_search", {
    title: "Search patients",
    description: "Search Semble patients by name, email, etc. Omit `query` to list patients. Returns patient records (id, name, dob, status, …).",
    inputSchema: {
      query: z.string().optional().describe("free-text search; omit to list patients"),
      limit: z.number().int().positive().optional().describe("max results"),
    },
    annotations: READ_ONLY,
  }, async ({ query, limit }) => {
    try { return ok(await client.patients.search(query, { limit })); } catch (error) { return fail(error); }
  });

  server.registerTool("semble_patient_get", {
    title: "Get a patient",
    description: "Fetch one Semble patient by id.",
    inputSchema: { patientId: z.string().describe("the patient id") },
    annotations: READ_ONLY,
  }, async ({ patientId }) => {
    try { return ok(await client.patients.get(patientId)); } catch (error) { return fail(error); }
  });

  server.registerTool("semble_patient_relationships", {
    title: "List a patient's relationships",
    description: "List a patient's labelled relationships to contacts/users (e.g. GP, Emergency contact, Responsible Clinician).",
    inputSchema: { patientId: z.string().describe("the patient id") },
    annotations: READ_ONLY,
  }, async ({ patientId }) => {
    try { return ok(await client.patients.listRelationships(patientId)); } catch (error) { return fail(error); }
  });

  server.registerTool("semble_contact_search", {
    title: "Search contacts",
    description: "Search Semble contacts (clinicians / organisations) by name, email, telephone, etc. Omit `query` to list.",
    inputSchema: {
      query: z.string().optional().describe("free-text search; omit to list contacts"),
      limit: z.number().int().positive().optional().describe("max results"),
    },
    annotations: READ_ONLY,
  }, async ({ query, limit }) => {
    try { return ok(await client.contacts.search(query, { limit })); } catch (error) { return fail(error); }
  });

  server.registerTool("semble_contact_get", {
    title: "Get a contact",
    description: "Fetch one Semble contact by id.",
    inputSchema: { contactId: z.string().describe("the contact id") },
    annotations: READ_ONLY,
  }, async ({ contactId }) => {
    try { return ok(await client.contacts.get(contactId)); } catch (error) { return fail(error); }
  });

  server.registerTool("semble_user_list", {
    title: "List users",
    description: "List the practice's Semble users (clinicians / staff).",
    inputSchema: { limit: z.number().int().positive().optional().describe("max results") },
    annotations: READ_ONLY,
  }, async ({ limit }) => {
    try { return ok(await client.users.list({ limit })); } catch (error) { return fail(error); }
  });

  server.registerTool("semble_user_get", {
    title: "Get a user",
    description: "Fetch one Semble user by id.",
    inputSchema: { userId: z.string().describe("the user id") },
    annotations: READ_ONLY,
  }, async ({ userId }) => {
    try { return ok(await client.users.get(userId)); } catch (error) { return fail(error); }
  });
}

// buildServer(client): an McpServer with the open tools plus any tools registered by an optional overlay.
// Empty registry → the public server (open tools only).
export function buildServer(client: SembleClient): McpServer {
  const server = new McpServer({ name: "semblekit", version: "0.4.0" });
  registerOpenTools(server, client);
  for (const registrar of getMcpRegistrars()) registrar(server, client);
  return server;
}
