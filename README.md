# semblekit

A **general-purpose toolkit (CLI + library) for the [Semble](https://www.semble.io/) practice-management
API** — designed so *any agent, human, or script* can drive Semble over its **public GraphQL API**. It
models Semble's own concepts (contacts, patients & relationships, users) rather than any one organisation's
usage of them.

> **Naming.** Published to the **GitHub Packages** npm registry as **`@burrows99/semblekit`**; the GitHub
> repo and brand are **`semblekit`**, the command it installs is **`semble`** (plugin: `semble@semblekit`).
> Installing from GitHub Packages needs a one-time `.npmrc` (see [Install](#2-as-a-cli)).

> _Independent, community-maintained project — **not affiliated with, endorsed by, or supported by
> Semble Ltd.** "Semble" names the API this tool interoperates with. See
> [Legal & compliance](#legal--compliance)._

> **Design principle.** Commands map to Semble resources, not to a particular workflow. For example, a
> "Responsible Clinician" is not a first-class thing in Semble — it is *just a patient relationship with a
> label that points at a contact*. So this tool exposes `semble patient relationship …`, and leaves the
> "this relationship is our results-page clinician" meaning to the consumer.

It is **not coupled to any deployment**: credentials and API URLs come from flags, environment variables,
or a config file — never hardcoded. It runs on plain Node (built-in `fetch`, Node ≥ 18); no Docker.

## Three ways to use it

### 1. As a library (embed in any program/agent)

```js
import { SembleClient, loadConfig } from "@burrows99/semblekit";

const client = new SembleClient(loadConfig({ profile: "sandbox" }));
const [patient] = await client.patients.search("smith");   // find an id to work with
const rels = await client.patients.listRelationships(patient.id);
const [contact] = await client.contacts.search("clinic");  // find a contact/clinician id
```

Resources are attached to the client: `client.contacts`, `client.patients`, `client.users`. Methods
return data or throw `SembleError`; they never call `process.exit` or print. Collection methods
(`search`, `list`) paginate automatically and accept `{ limit }` to cap results.

Wrap a client in `SembleTracer` to capture every HTTP exchange (DevTools-style, secrets redacted):

```js
import { SembleClient, SembleTracer, loadConfig } from "@burrows99/semblekit";
const client = new SembleClient(loadConfig({ profile: "sandbox" }));
new SembleTracer(client, (record) => console.error(record)); // record = { method, url, status, … }
```

### 2. As a CLI

```bash
# semblekit is on the GitHub Packages registry. One-time setup — point the @burrows99 scope at it and
# authenticate with a GitHub token (a classic PAT with the read:packages scope):
printf '@burrows99:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=YOUR_GITHUB_TOKEN\n' >> ~/.npmrc

npm install -g @burrows99/semblekit            # installs the 'semble' command
semble patient search "smith" --limit 5        # find a patient id
semble patient get <patientId> --json
semble contact search "clinic" --json          # find a contact/clinician id
semble user list
semble patient relationship add <patientId> <contactId> --label "Responsible Clinician"
semble help
```

Noun-verb subcommands, `--help` everywhere, `--json` for machine output. Every command appends a
**metadata** line (method, URL, status, timing — no bodies) to `.semble/trace.jsonl` where it runs, as
an audit trail. `--trace` (or `$SEMBLE_TRACE`) escalates that to the **full** request/response (headers
+ bodies, secrets redacted) — written to the file *and* echoed to stderr, like the DevTools Network tab.
Bodies are clipped to 4000 chars; use `--trace-full` (or `$SEMBLE_TRACE_FULL`) for **whole, untruncated**
bodies, or `$SEMBLE_TRACE_MAX=<chars>` for a custom cap. Override the directory with `$SEMBLE_TRACE_DIR`.
`search`/`list` commands paginate automatically (following the API's `hasMore`); pass `--limit <n>` to cap
results. `stdout` is data, `stderr` is messages (so `--trace` never pollutes piped output); exit `0`
success · `1` runtime error · `2` usage error.

### 3. As a Claude Code plugin

This repo is also a [Claude Code plugin](https://code.claude.com/docs/en/plugins): it ships a
`.claude-plugin/plugin.json`, a `bin/` whose `semble` executable is added to the Bash tool's `PATH`, and a
general usage skill. Install it into a project:

```bash
claude plugin marketplace add /path/to/semblekit
claude plugin install semble@semblekit
# or, for a single session: claude --plugin-dir /path/to/semblekit
```

## Configuration

Resolution order: **CLI flags > environment variables > config file > built-in presets**. Credentials can
also come from a **dotenv file**: pass `--env-file <path>` or set `$SEMBLE_ENV_FILE`, otherwise the CLI
**auto-discovers** one by walking UP from the current directory to the project root and loading the nearest
`.env` or `.claude/.env`. This means it picks up a project's credentials no matter which subdirectory (or
which agent) invokes it — with no manual `source`. It only fills variables that aren't already set.

- **Built-in presets** name Semble's environments by URL: `sandbox` and `prod`.
- **Environment variables** (see `.env.example`): `SEMBLE_PROFILE`, `SEMBLE_OPEN_URL`, `SEMBLE_TOKEN`.
- **Config file** at `~/.config/semble/config.json` (or `$SEMBLE_CONFIG`) holds named profiles:

```json
{
  "defaultProfile": "sandbox",
  "profiles": {
    "sandbox": { "preset": "sandbox", "token": "…" },
    "prod":    { "preset": "prod",    "token": "…" }
  }
}
```

## Auth

The **Open GraphQL API** uses an `x-token` header — set `token` (env `SEMBLE_TOKEN`, or per profile). This
is Semble's public, documented API.

## Commands

This release implements the open-API subset; the structure is built to grow to the full public Semble
surface.

| Resource | Verbs |
|---|---|
| `contact` | `get` · `search` |
| `patient` | `get` · `search` · `relationship list\|add\|update\|remove` |
| `user` | `get` · `list` |

Run `semble <resource> --help` for the verbs and flags.

## Contributing

The library is written in **TypeScript** (ESM, `NodeNext`). Source lives in `src/**/*.ts` and compiles to
`dist/` via `tsc`; the shipped `bin/semble` launcher and the package's `main`/`types` point at `dist/`.

```bash
npm install        # installs deps and runs `prepare` → `npm run build` (compiles src → dist)
npm run build      # tsc: emit dist/ + .d.ts declarations
npm run typecheck  # tsc --noEmit (type-check only)
npm test           # placeholder — a test suite is added in a follow-up PR
```

The design is **object-oriented**: each layer is a class that owns its behaviour.

- **Domain entities** (`src/entities/*.ts`) — `Patient`, `Contact`, `User`, `RelatedAccount`. They share a
  common parent **`SembleEntity<T>`** (in `semble-entity.ts`), which holds the `*Data` DTO in truly-private
  storage, exposes it to subclasses via a `protected get data()`, and serialises back via `toJSON()` — so
  `JSON.stringify(entity)` (the `--json` output) is exactly the API shape and `Object.keys(entity)` is empty
  (nothing leaks). The person-backed entities (`Contact`, `User`, `Patient`) extend **`SemblePerson<T>`**,
  which pulls up the shared id/name fields and `displayName`. Each subclass adds its own field
  getters/setters and behaviour (e.g. display lines like `patient.toLine()`).
- **Config** (`src/config.ts`) — `SembleConfig` owns resolution (`SembleConfig.load(...)`) and the questions
  the transport asks (`requireOpenUrl()`, `requireToken()`).
- **Service / transport** — `SembleClient` composes everything and exposes `getConfig()`; the transport
  `client.open` (open GraphQL API) keeps which API each call uses obvious.
- **Resources** (`src/resources/*.ts`) — the thin I/O layer bound to a `SembleClient`: they call
  `client.open.gql(...)`, then hydrate the JSON into entities. Pure — return/throw, never print.

Add a Semble resource by creating its entity in `src/entities/`, a `src/resources/<resource>.ts` class that
fetches and hydrates it, wiring that onto the client in `src/client.ts`, and a matching
`src/commands/<resource>.ts` (commander) registered in `src/cli.ts`. Keep org-specific meaning out of the
library; expose the generic Semble operation.

## Legal & compliance

_Not legal advice._ This is an independent project; it ships no Semble code and only sends requests to
Semble's public GraphQL API.

- **Your Terms of Service govern.** Accessing Semble with this tool is subject to your own agreement with
  Semble. The **Open GraphQL API** (`x-token`) is Semble's public, documented API.
- **Health data.** Semble is a practice-management/EHR system; `patient` data is likely special-category
  personal data under UK GDPR / the Data Protection Act. You remain the controller or processor for anything
  you move with this tool — lawful basis, security, and any data-processing agreements are your
  responsibility. Prefer the sandbox for development.
- **Tracing & data on disk.** The default trace log (`.semble/trace.jsonl`) records request *metadata*
  only (no bodies). `--trace`/`--trace-full`, however, persist full request **and response bodies — which
  may contain patient data** — to that file. Secrets (tokens) are redacted, but patient data is not. Treat
  `.semble/` as sensitive (it is git-ignored by default), and avoid full tracing against production data
  unless your data-protection obligations allow it.
- **Credentials.** Profiles may hold a token via `~/.config/semble/config.json` or `.env` (see
  [Configuration](#configuration)). Keep these out of version control and restrict file permissions. The
  tool never logs credential values.

## License

MIT — see [LICENSE](LICENSE). Provided "as is", without warranty; you are responsible for your own
compliant use.
