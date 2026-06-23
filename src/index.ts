// Public library entry point. Embed semblekit in any program/agent:
//
//   import { SembleClient, SembleConfig } from "@burrows99/semblekit";
//   const client = new SembleClient(SembleConfig.load({ profile: "sandbox" }));
//   const patients = await client.patients.search("smith");   // → Patient[] (entities with behaviour)

export { SembleClient } from "./client.js";
export type { SembleClientExtension } from "./client.js";
export { OpenApi } from "./open-api.js";
export { SembleTracer } from "./tracer.js";
export { SembleConfig, loadConfig, PRESETS, parseEnv, loadEnvFile, findProjectEnvFiles } from "./config.js";
export { redact, redactForOutput, resolveDeid, REDACTED } from "./redact.js";

// Resources (the I/O layer bound to a SembleClient). SembleResource is the common parent — it holds
// the bound client and the shared transport helpers (gql/gqlList/assertOk) every resource reuses.
export { SembleResource } from "./resources/resource.js";
export { Contacts } from "./resources/contacts.js";
export { Patients } from "./resources/patients.js";
export { Users } from "./resources/users.js";

// Domain entities — classes that own their behaviour (display lines, person id/name, …). SembleEntity
// is the common parent (private DTO storage + toJSON); SemblePerson adds the shared id/name for
// person-backed entities.
export { SembleEntity } from "./entities/semble-entity.js";
export { SemblePerson } from "./entities/semble-person.js";
export { Contact } from "./entities/contact.js";
export { User } from "./entities/user.js";
export { Patient } from "./entities/patient.js";
export { RelatedAccount } from "./entities/related-account.js";

// This entry exposes the open GraphQL API surface. An optional overlay (loaded below) may attach
// additional capabilities to every SembleClient; nothing here depends on one being present.

export {
  SembleError,
  SembleConfigError,
  SembleAuthError,
  SembleApiError,
  SembleNotFoundError,
  SembleValidationError,
} from "./errors.js";

// Public type surface for embedders (erased at runtime; `export type` keeps verbatimModuleSyntax happy).
export type { SembleConfigFields } from "./config.js";
export type {
  LoadConfigOptions,
  Preset,
  FileProfile,
  ConfigFile,
  FetchOptions,
  HttpMethod,
  TraceRecord,
  TraceSink,
  SembleTracerOptions,
  GqlResponse,
  PageNode,
  PaginationOptions,
  PersonData,
  ContactData,
  PatientData,
  UserData,
  RelatedAccountData,
} from "./types.js";

// Load any optional overlay so embedders pick up the capabilities it attaches to SembleClient. A no-op
// when no overlay is present. Top-level await means importers see a fully-wired SembleClient before
// they construct one.
import { loadOverlay } from "./load-overlay.js";
await loadOverlay();
