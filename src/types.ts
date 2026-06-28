// Type definitions for semblekit: the raw JSON DTO shapes the Semble API returns, plus the
// cross-cutting infrastructure types (config inputs, HTTP chokepoint, tracer records, GraphQL
// envelopes). The DOMAIN ENTITIES (Patient, Contact, User, …) are CLASSES that own behaviour — see
// src/entities/*. Each entity class hydrates from the matching `*Data` DTO below, so the wire shape
// and the rich object stay cleanly separated.

// ── Configuration inputs ─────────────────────────────────────────────────────────

// Input to SembleConfig.load(): a target `profile` plus optional explicit overrides (CLI flags).
export interface LoadConfigOptions {
  profile?: string;
  apiUrl?: string;
  openUrl?: string;
  email?: string;
  password?: string;
  token?: string;
  practiceId?: string;
  deid?: boolean;
}

export interface Preset {
  apiUrl: string;
  openUrl: string;
}

export interface FileProfile {
  preset?: string;
  apiUrl?: string;
  openUrl?: string;
  email?: string;
  password?: string;
  token?: string;
  practiceId?: string;
}

export interface ConfigFile {
  defaultProfile?: string;
  profiles?: Record<string, FileProfile>;
}

// ── HTTP chokepoint ─────────────────────────────────────────────────────────────

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface FetchOptions {
  headers?: Record<string, string>;
  body?: string | undefined;
}

// ── Tracer ──────────────────────────────────────────────────────────────────────

export interface TraceRecord {
  seq?: number;
  method: string;
  url: string;
  requestHeaders?: Record<string, string> | undefined;
  requestBody?: string | undefined;
  status?: number | undefined;
  statusText?: string | undefined;
  responseHeaders?: Record<string, string> | undefined;
  responseBody?: string | undefined;
  error?: string | undefined;
  durationMs: number;
}

export type TraceSink = (record: TraceRecord) => void;

export interface SembleTracerOptions {
  captureBodies?: boolean;
  maxBody?: number;
  // de-identify patient PII in traced bodies. Defaults to the client config's deid (on unless disabled),
  // so traces honour the same "no patient PII by default" guarantee as the CLI/MCP output.
  deid?: boolean;
}

// ── GraphQL transport envelopes ───────────────────────────────────────────────────

export interface GqlResponse<T = unknown> {
  data?: T;
  errors?: Array<{ message: string }>;
}

export interface PageNode<T = unknown> {
  data?: T[];
  pageInfo?: { hasMore?: boolean };
}

export interface PaginationOptions {
  pageSize?: number;
  limit?: number;
}

// ── Open GraphQL API DTOs (hydrated by entities/*) ────────────────────────────────

// Common fields of a Semble person/account record — the SemblePerson base entity reads these.
export interface PersonData {
  id: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
}

export interface ContactData extends PersonData {
  title?: string;
  company?: string;
}

export interface PatientData extends PersonData {
  title?: string;
  email?: string;
  dob?: string;
  gender?: string;
  status?: string;
}

export interface UserData extends PersonData {}

export interface RelatedAccountData {
  relationshipId: string;
  relationshipType?: string;
  relationshipLabel?: string;
  deleted?: boolean;
  contactDetails?: { relatedAccountId?: string };
}

// NOTE: DTOs specific to an optional overlay live alongside that overlay, not here — this keeps the
// core type surface to the open GraphQL API.
