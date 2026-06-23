// Configuration for semblekit, as the SembleConfig CLASS — it OWNS resolving a profile and answering
// questions the transports ask ("what's the API URL? do we have credentials?").
//
// A resolved profile is { profile, apiUrl, openUrl, email, password, token, practiceId }.
// Precedence:  explicit overrides (CLI flags) > environment > config file > built-in preset.
//
// Built-in presets name Semble's environments by URL. URLs for a profile come from
// flag > file-profile > preset. Environment URL vars (SEMBLE_API_URL / SEMBLE_OPEN_URL)
// apply ONLY to the active/default profile, so asking for a *different* named profile
// (e.g. `--to prod` while the default is sandbox) still resolves that profile's own URLs.
// Credentials (email/password/token) fall back to the environment for ANY profile, since
// the same login often works across a vendor's environments.

import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { SembleConfigError, SembleAuthError } from "./errors.js";
import { resolveDeid } from "./redact.js";
import type { LoadConfigOptions, Preset, FileProfile, ConfigFile } from "./types.js";

export const PRESETS: Record<string, Preset> = {
  sandbox: { apiUrl: "https://api.sandbox.semble.io", openUrl: "https://open.sandbox.semble.io/graphql" },
  prod: { apiUrl: "https://api.semble.io", openUrl: "https://open.semble.io/graphql" },
};

export interface SembleConfigFields {
  profile?: string;
  apiUrl?: string;
  openUrl?: string;
  email?: string;
  password?: string;
  token?: string;
  practiceId?: string;
  deid?: boolean;
}

const pick = (...values: Array<string | undefined>): string | undefined =>
  values.find((value) => value !== undefined && value !== null && value !== "");

export class SembleConfig {
  #data: SembleConfigFields;

  constructor(fields: SembleConfigFields = {}) {
    this.#data = { ...fields };
  }

  get profile(): string | undefined { return this.#data.profile; }
  set profile(value: string | undefined) { this.#data.profile = value; }

  get apiUrl(): string | undefined { return this.#data.apiUrl; }
  set apiUrl(value: string | undefined) { this.#data.apiUrl = value; }

  get openUrl(): string | undefined { return this.#data.openUrl; }
  set openUrl(value: string | undefined) { this.#data.openUrl = value; }

  get email(): string | undefined { return this.#data.email; }
  set email(value: string | undefined) { this.#data.email = value; }

  get password(): string | undefined { return this.#data.password; }
  set password(value: string | undefined) { this.#data.password = value; }

  get token(): string | undefined { return this.#data.token; }
  set token(value: string | undefined) { this.#data.token = value; }

  get practiceId(): string | undefined { return this.#data.practiceId; }
  set practiceId(value: string | undefined) { this.#data.practiceId = value; }

  // deid: whether output is de-identified — direct patient identifiers (name, email, dob, …) redacted.
  // ON unless explicitly set false, so agents don't read patient PII by default.
  get deid(): boolean { return this.#data.deid !== false; }
  set deid(value: boolean) { this.#data.deid = value; }

  // load({ profile, ...overrides }): resolve a profile into a SembleConfig. overrides may set
  // apiUrl/openUrl/email/password/token/practiceId (used for CLI flags).
  static load({ profile, ...overrides }: LoadConfigOptions = {}): SembleConfig {
    const env = process.env;
    const configFile = SembleConfig.readConfigFile();

    const defaultProfile = env.SEMBLE_PROFILE || configFile.defaultProfile || "sandbox";
    const name = profile || defaultProfile;
    const isActive = name === defaultProfile; // env URL vars apply only to the active profile

    const fileProfile: FileProfile = (configFile.profiles && configFile.profiles[name]) || {};
    const presetName = fileProfile.preset || (PRESETS[name] ? name : "sandbox");
    const preset: Partial<Preset> = PRESETS[presetName] || {};

    return new SembleConfig({
      profile: name,
      apiUrl: pick(overrides.apiUrl, fileProfile.apiUrl, isActive ? env.SEMBLE_API_URL : undefined, preset.apiUrl),
      openUrl: pick(overrides.openUrl, fileProfile.openUrl, isActive ? env.SEMBLE_OPEN_URL : undefined, preset.openUrl),
      email: pick(overrides.email, env.SEMBLE_EMAIL, env.SEMBLE_USERNAME, fileProfile.email),
      password: pick(overrides.password, env.SEMBLE_PASSWORD, fileProfile.password),
      token: pick(overrides.token, env.SEMBLE_TOKEN, fileProfile.token),
      practiceId: pick(overrides.practiceId, env.SEMBLE_PRACTICE_ID, fileProfile.practiceId),
      deid: resolveDeid(overrides.deid), // de-identify output by default; off via flag or $SEMBLE_DEID
    });
  }

  // requireApiUrl(): the app API base URL, or throw if none is configured.
  requireApiUrl(): string {
    if (!this.apiUrl) throw new SembleAuthError("no apiUrl configured (set SEMBLE_API_URL or a profile)");
    return this.apiUrl;
  }

  // requireOpenUrl(): the open GraphQL API URL, or throw if none is configured.
  requireOpenUrl(): string {
    if (!this.openUrl) throw new SembleAuthError("no openUrl configured (set SEMBLE_OPEN_URL or a profile)");
    return this.openUrl;
  }

  // requireToken(): the open-API x-token, or throw if absent.
  requireToken(): string {
    if (!this.token) throw new SembleAuthError("missing open-API token (set SEMBLE_TOKEN)");
    return this.token;
  }

  // hasCredentials(): whether an email + password login is available.
  hasCredentials(): boolean {
    return !!(this.email && this.password);
  }

  // ── dotenv / config-file helpers (config-domain behaviour) ──────────────────────

  private static configFilePath(): string {
    return process.env.SEMBLE_CONFIG || join(homedir(), ".config", "semble", "config.json");
  }

  private static readConfigFile(): ConfigFile {
    const path = SembleConfig.configFilePath();
    if (!existsSync(path)) return {};
    try {
      return JSON.parse(readFileSync(path, "utf8")) as ConfigFile;
    } catch (error) {
      throw new SembleConfigError(`invalid config file ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // parseEnv(text): parse a dotenv-style string into { KEY: value }. Tolerates `export KEY=…`,
  // `#` comments, blank lines, and surrounding single/double quotes. No interpolation.
  static parseEnv(text: string): Record<string, string> {
    return parseEnv(text);
  }

  // findProjectEnvFiles(startDir): the env-file paths in the nearest ancestor that has any (see below).
  static findProjectEnvFiles(startDir?: string): string[] {
    return findProjectEnvFiles(startDir);
  }

  // loadEnvFile(explicitPath?): load dotenv credentials/config into process.env (see below).
  static loadEnvFile(explicitPath?: string): { loaded: string[] } {
    return loadEnvFile(explicitPath);
  }
}

// loadConfig(options): convenience wrapper around SembleConfig.load — the documented functional entry.
export function loadConfig(options: LoadConfigOptions = {}): SembleConfig {
  return SembleConfig.load(options);
}

// parseEnv(text): parse a dotenv-style string into { KEY: value }. Tolerates `export KEY=…`,
// `#` comments, blank lines, and surrounding single/double quotes. No interpolation.
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of (text || "").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[match[1]] = value;
  }
  return out;
}

// Env files auto-discovered (each directory checked nearest-first) when no explicit --env-file /
// $SEMBLE_ENV_FILE is given. `.env` is the universal dotenv convention; `.claude/.env` is the common
// per-project agent-credentials file. Both are recognised so the CLI works "via whatever agent".
const ENV_FILENAMES = [".env", join(".claude", ".env")];

// findProjectEnvFiles(startDir): walk UP from startDir to the filesystem root and return the env-file
// paths found in the FIRST ancestor directory that contains any recognised env file. This lets the CLI
// pick up a project's credentials no matter which subdirectory an agent invokes it from. Returns [] if none.
export function findProjectEnvFiles(startDir: string = process.cwd()): string[] {
  let dir = resolve(startDir);
  for (;;) {
    const found = ENV_FILENAMES.map((filename) => join(dir, filename)).filter((path) => existsSync(path));
    if (found.length) return found;
    const parent = dirname(dir);
    if (parent === dir) return []; // reached the filesystem root
    dir = parent;
  }
}

// loadEnvFile(explicitPath?): load credentials/config from dotenv file(s) into process.env, filling
// only keys NOT already set (so real env vars and flags always win). Resolution order:
//   explicitPath  >  $SEMBLE_ENV_FILE  >  auto-discovery walking up from cwd to the project root.
// Returns { loaded: [paths] }. Never logs values.
export function loadEnvFile(explicitPath?: string): { loaded: string[] } {
  let paths: string[];
  if (explicitPath) paths = [explicitPath];
  else if (process.env.SEMBLE_ENV_FILE) paths = [process.env.SEMBLE_ENV_FILE];
  else paths = findProjectEnvFiles();

  const loaded: string[] = [];
  for (const path of paths) {
    if (!path || !existsSync(path)) continue;
    const envVars = parseEnv(readFileSync(path, "utf8"));
    for (const [key, value] of Object.entries(envVars)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
    loaded.push(path);
  }
  return { loaded };
}
