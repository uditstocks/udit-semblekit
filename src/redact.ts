// De-identification (pseudonymisation). Strips DIRECT identifiers from data before an agent, CLI, or MCP
// client sees it — so patient personally-identifiable information is not read by default. Grounded in the
// UK GDPR / ICO guidance: personal data is anything that directly or indirectly identifies a person (name,
// contact details, identification numbers, dates of birth, …); health data combined with such an
// identifier is *special category* data. We mask the direct identifiers and keep Semble's opaque record
// ids as the separately-held key — i.e. PSEUDONYMISATION. Per the ICO, the result is STILL personal data
// (re-identifiable with the Semble account), just not directly identifying. ON by default; turn off with
// the CLI `--no-deid` flag or `SEMBLE_DEID=false` (honoured by both the CLI and the MCP server).

export const REDACTED = "[redacted]";

// Direct-identifier field names (compared case-insensitively). Deliberately NOT `name` / `title`: those are
// structural in Semble (template & section names, record titles), not person identifiers — person records
// carry first/last/fullName instead.
const PII_KEYS = new Set(
  [
    "firstName", "lastName", "fullName", "middleName", "preferredName", "maidenName",
    "email", "dob", "dateOfBirth", "birthDate",
    "phone", "telephone", "mobile", "phoneNumber",
    "address", "addressLine1", "addressLine2", "city", "postcode", "postalCode", "zip",
    "nhsNumber", "nhs", "passport", "niNumber",
  ].map((key) => key.toLowerCase()),
);

// Free-text scrubbers — catch identifiers embedded in clinical free text (a consultation's comments/term).
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const NHS_NUMBER = /\b\d{3}[ -]?\d{3}[ -]?\d{4}\b/g;
const UK_PHONE = /(?:\+?44\s?|0)(?:\d\s?){9,12}\d/g;

const scrub = (text: string): string =>
  text.replace(EMAIL, REDACTED).replace(NHS_NUMBER, REDACTED).replace(UK_PHONE, REDACTED);

// redact(value, enabled): a DEEP COPY with direct identifiers masked — field-named identifiers become
// "[redacted]" and free-text strings are scrubbed for embedded emails / phone numbers / NHS numbers.
// Opaque ids and clinical values are preserved (pseudonymisation, not anonymisation). The input is never
// mutated. enabled=false returns the value unchanged.
export function redact<T>(value: T, enabled = true): T {
  return (enabled ? walk(value) : value) as T;
}

function walk(value: unknown): unknown {
  if (typeof value === "string") return scrub(value);
  if (Array.isArray(value)) return value.map(walk);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      out[key] = PII_KEYS.has(key.toLowerCase()) && typeof val === "string" ? REDACTED : walk(val);
    }
    return out;
  }
  return value;
}

// redactForOutput(data, enabled): serialize-then-redact, for the CLI / MCP output layers. JSON-serializing
// first turns domain entities (whose fields are private, so a direct walk sees nothing) into their plain
// DTOs; the DTO is then redacted. Strings (e.g. a CLI one-line summary) are scrubbed in place.
export function redactForOutput(data: unknown, enabled: boolean): unknown {
  if (!enabled) return data;
  if (typeof data === "string") return scrub(data);
  return walk(JSON.parse(JSON.stringify(data ?? null)));
}

// resolveDeid(explicit?): the effective setting. An explicit value (CLI flag / call option) wins; otherwise
// read $SEMBLE_DEID; default ON. Off only when explicitly false or $SEMBLE_DEID is false / 0 / no / off.
export function resolveDeid(explicit?: boolean): boolean {
  if (explicit !== undefined) return explicit;
  const env = (process.env.SEMBLE_DEID || "").trim().toLowerCase();
  return !["false", "0", "no", "off"].includes(env);
}
