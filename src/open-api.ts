// OpenApi — the OPEN GraphQL API transport (x-token). Semble's public, documented API; the `contact`,
// `patient`, and `user` resources go through it as `client.open.*`. All GraphQL operation strings live
// in queries.js. Every request funnels through the shared `client._fetch` chokepoint so a single
// SembleTracer wrap covers both transports.

import { SembleAuthError, SembleApiError } from "./errors.js";
import {
  CONTACT_GET, CONTACTS_SEARCH,
  USER_GET, USERS_LIST,
  PATIENT_GET, PATIENTS_SEARCH, PATIENT_RELATIONSHIPS,
  ADD_PATIENT_RELATIONSHIP, UPDATE_PATIENT_RELATIONSHIP, REMOVE_PATIENT_RELATIONSHIP,
} from "./queries.js";
import type { SembleClient } from "./client.js";
import type { GqlResponse, PageNode, PaginationOptions, ContactData, UserData, PatientData, RelatedAccountData } from "./types.js";

type GqlVariables = Record<string, unknown>;
// The pluck callback walks a dynamic, query-specific envelope to the `{ data, pageInfo }` node, so its
// argument's `data` is intentionally `any` (each query nests the collection under a different key).
type Pluck<T> = (response: GqlResponse<any>) => PageNode<T> | null | undefined;

export class OpenApi {
  client: SembleClient;

  constructor(client: SembleClient) {
    this.client = client;
  }

  get openUrl(): string {
    return this.client.config.requireOpenUrl();
  }

  // gql(query, variables): one GraphQL call. Checks the HTTP status — 401/403 → auth error, other
  // non-2xx → API error — and retries a 429 up to twice, honouring Retry-After. Returns the parsed
  // JSON body; GraphQL-level `errors` are left for the caller to handle.
  async gql<T = any>(query: string, variables?: GqlVariables): Promise<GqlResponse<T>> {
    const token = this.client.config.requireToken();
    let response!: Response;
    for (let attempt = 0; ; attempt++) {
      response = await this.client._fetch("POST", this.openUrl, {
        headers: { "Content-Type": "application/json", "x-token": token },
        body: JSON.stringify({ query, variables }),
      });
      if (response.status === 429 && attempt < 2) {
        const wait = Number(response.headers.get("retry-after")) || (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
        continue;
      }
      break;
    }
    if (response.status === 401 || response.status === 403) {
      throw new SembleAuthError(`open API rejected the token (HTTP ${response.status}) at ${this.openUrl} — check SEMBLE_TOKEN`);
    }
    if (!response.ok) {
      throw new SembleApiError(`open API error (HTTP ${response.status}) at ${this.openUrl}: ${(await response.text()).slice(0, 300)}`);
    }
    return response.json() as Promise<GqlResponse<T>>;
  }

  // gqlAll(query, variables, pluck, opts): run a paginated collection query, following pageInfo.hasMore,
  // and return the concatenated data array. The query MUST accept a `$pagination: Pagination` variable
  // (set per page here). `pluck(json)` returns the `{ data, pageInfo }` node. opts: { pageSize=100, limit }.
  async gqlAll<T = any>(
    query: string,
    variables: GqlVariables,
    pluck: Pluck<T>,
    { pageSize = 100, limit }: PaginationOptions = {},
  ): Promise<T[]> {
    const all: T[] = [];
    for (let page = 1; ; page++) {
      const response = await this.gql(query, { ...variables, pagination: { page, pageSize } });
      if (response.errors) throw new SembleApiError("query failed: " + JSON.stringify(response.errors.map((error) => error.message)));
      const pageNode: PageNode<T> = pluck(response) || {};
      const rows = pageNode.data || [];
      all.push(...rows);
      if (limit && all.length >= limit) return all.slice(0, limit);
      if (!pageNode.pageInfo || !pageNode.pageInfo.hasMore || rows.length === 0) return all;
    }
  }

  // ── Operations (request construction for the open-API resources) ───────────────────
  // Each method OWNS one GraphQL operation: it assembles the variables, runs the call, maps
  // GraphQL-level `errors` to a SembleApiError, and returns the DTO(s). The resources only
  // hydrate the DTOs into entities and orchestrate; the operation strings live in queries.js.

  // run(query, variables, label): gql() + the GraphQL-`errors` check every operation shares.
  private async run<T>(query: string, variables: GqlVariables, label: string): Promise<T | undefined> {
    const response = await this.gql<T>(query, variables);
    if (response.errors) throw new SembleApiError(`${label}: ` + JSON.stringify(response.errors.map((error) => error.message)));
    return response.data;
  }

  async getContact(id: string): Promise<ContactData | null> {
    const data = await this.run<{ contact?: ContactData | null }>(CONTACT_GET, { id }, "contact query failed");
    return data?.contact ?? null;
  }

  searchContacts(search?: string, opts: PaginationOptions = {}): Promise<ContactData[]> {
    return this.gqlAll<ContactData>(CONTACTS_SEARCH, { search: search || undefined }, (response) => response?.data?.contacts, opts);
  }

  async getUser(id: string): Promise<UserData | null> {
    const data = await this.run<{ user?: UserData | null }>(USER_GET, { id }, "user query failed");
    return data?.user ?? null;
  }

  listUsers(opts: PaginationOptions = {}): Promise<UserData[]> {
    return this.gqlAll<UserData>(USERS_LIST, {}, (response) => response?.data?.users, opts);
  }

  async getPatient(id: string): Promise<PatientData | null> {
    const data = await this.run<{ patient?: PatientData | null }>(PATIENT_GET, { id }, "patient query failed");
    return data?.patient ?? null;
  }

  searchPatients(search?: string, opts: PaginationOptions = {}): Promise<PatientData[]> {
    return this.gqlAll<PatientData>(PATIENTS_SEARCH, { search: search || undefined }, (response) => response?.data?.patients, opts);
  }

  async getPatientRelationships(patientId: string): Promise<RelatedAccountData[]> {
    const data = await this.run<{ patient?: { relatedAccounts?: RelatedAccountData[] } }>(PATIENT_RELATIONSHIPS, { id: patientId }, "relatedAccounts query failed");
    return data?.patient?.relatedAccounts ?? [];
  }

  // addPatientRelationship(...): returns the patient's relatedAccounts AFTER the add (the mutation
  // echoes the Patient, not the new relationship's id — the caller recovers it from this list).
  async addPatientRelationship(patientId: string, type: string, accountId: string, label: string): Promise<RelatedAccountData[]> {
    const data = await this.run<{ addPatientRelationship?: { data?: { relatedAccounts?: RelatedAccountData[] } } }>(
      ADD_PATIENT_RELATIONSHIP, { p: patientId, t: type, c: { relatedAccountId: accountId }, l: label }, "addPatientRelationship failed",
    );
    return data?.addPatientRelationship?.data?.relatedAccounts ?? [];
  }

  async updatePatientRelationship(patientId: string, relationshipId: string, accountId: string): Promise<void> {
    await this.run(UPDATE_PATIENT_RELATIONSHIP, { p: patientId, r: relationshipId, c: { relatedAccountId: accountId } }, "updatePatientRelationship failed");
  }

  async removePatientRelationship(patientId: string, relationshipId: string): Promise<void> {
    await this.run(REMOVE_PATIENT_RELATIONSHIP, { p: patientId, r: relationshipId }, "removePatientRelationship failed");
  }
}
