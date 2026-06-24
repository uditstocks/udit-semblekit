// CLI layer (commander). Builds the `semble` program, registers resource subcommands, and maps
// commander usage errors to exit codes: 0 success · 1 runtime error · 2 usage error. The per-command
// output and error→exit-code helpers live in commands/shared.js — kept separate so command modules
// don't import this program assembler.

import { Command, CommanderError } from "commander";
import { VERSION } from "./version.js";
import { loadEnvFile } from "./config.js";
import { loadOverlay } from "./load-overlay.js";
import { registerContact } from "./commands/contact.js";
import { registerPatient } from "./commands/patient.js";
import { registerUser } from "./commands/user.js";

// Optional overlays add their own subcommands here. A CliRegistrar receives the root program and
// registers its command group(s); none are registered by default.
export type CliRegistrar = (program: Command) => void;
const externalRegistrars: CliRegistrar[] = [];

// registerCliCommands(registrar): have an optional overlay contribute subcommands to the program.
export function registerCliCommands(registrar: CliRegistrar): void {
  externalRegistrars.push(registrar);
}

function buildProgram(): Command {
  const program = new Command();
  program
    .name("semble")
    .description("General-purpose CLI for the Semble API — usable by any agent, human, or script.")
    .version(VERSION)
    .option("-p, --profile <name>", "config/env profile to use (e.g. sandbox, prod)")
    .option("--json", "machine-readable JSON output")
    .option("--trace", "print every HTTP request/response (headers + bodies, secrets redacted) to stderr — like the DevTools Network tab")
    .option("--trace-full", "like --trace but with WHOLE, untruncated bodies (can be large; $SEMBLE_TRACE_MAX sets a custom clip)")
    .option("--env-file <path>", "load creds/config from a dotenv file (default: $SEMBLE_ENV_FILE, else auto-discover .env / .claude/.env walking up to the project root)")
    .option("--no-deid", "show patient direct identifiers — disables the default de-identification (names, email, DOB, … are redacted unless this is set, or $SEMBLE_DEID=false)")
    .showHelpAfterError("(add --help for usage)")
    .configureHelp({ showGlobalOptions: true });

  registerContact(program);
  registerPatient(program);
  registerUser(program);
  for (const registrar of externalRegistrars) registrar(program); // optional overlay subcommands

  guardGroups(program); // a bare command group (no subcommand) is a usage error, not exit-0 help

  return program;
}

// guardGroups(cmd): for every descendant command that HAS subcommands (a group like `patient` or
// `patient relationship`), make a bare invocation (no subcommand) a usage error — print help to
// stderr and exit 2 — instead of commander's default help + exit 0. Leaf commands and the root
// program are left alone (a bare `semble` still prints help to stdout, exit 0, by convention).
function guardGroups(cmd: Command): void {
  for (const child of cmd.commands) {
    if (child.commands.length > 0) {
      child.action(() => {
        child.outputHelp({ error: true });
        process.exitCode = 2;
      });
      guardGroups(child);
    }
  }
}

// applyExitOverride(cmd): make every command (and nested subcommand) throw a CommanderError
// instead of calling process.exit, so run() can map usage errors to exit code 2 uniformly.
function applyExitOverride(cmd: Command): void {
  cmd.exitOverride();
  for (const child of cmd.commands) applyExitOverride(child);
}

// envFileFromArgv(argv): read --env-file <path> / --env-file=<path> before commander parses, so a
// dotenv file is loaded prior to config resolution.
function envFileFromArgv(argv: string[]): string | undefined {
  const flagIndex = argv.indexOf("--env-file");
  if (flagIndex >= 0 && argv[flagIndex + 1]) return argv[flagIndex + 1];
  const inlineArg = argv.find((arg) => arg.startsWith("--env-file="));
  return inlineArg ? inlineArg.slice("--env-file=".length) : undefined;
}

// run(): parse argv and execute. Routes commander usage errors to exit code 2; help/version to 0.
export async function run(argv: string[] = process.argv): Promise<void> {
  loadEnvFile(envFileFromArgv(argv)); // fill creds/config from a dotenv file before resolving config
  await loadOverlay();                // attach any overlay-provided subcommands, if present
  const program = buildProgram();
  applyExitOverride(program);
  try {
    await program.parseAsync(argv);
  } catch (err) {
    if (err instanceof CommanderError) {
      if (["commander.help", "commander.helpDisplayed", "commander.version"].includes(err.code)) process.exit(0);
      process.exit(2); // missing/unknown args/options — usage error (commander already printed it)
    }
    throw err;
  }
}
