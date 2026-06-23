// `semble patient relationship …` — manage a patient's labelled relationships (open API).
// "Responsible Clinician" is just a label; this exposes the generic operation. Writes need
// --confirm because the open API often points at production.
import { out, runAction, clientFor } from "./shared.js";
import { SembleValidationError } from "../errors.js";
import type { Command, OptionValues } from "commander";
import type { SembleClient } from "../client.js";

function requireConfirm(action: { confirm?: boolean }, client: SembleClient): void {
  if (!action.confirm) {
    throw new SembleValidationError(`this is a WRITE against ${client.open.openUrl} — re-run with --confirm`);
  }
}

export function registerPatient(program: Command): void {
  const cmd = program.command("patient").description("patients and their relationships");

  cmd.command("get <patientId>")
    .description("fetch a patient by id")
    .action((patientId: string, _options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const patient = await clientFor(opts).patients.get(patientId);
      if (opts.json) return out(patient);
      if (!patient) return out(`patient ${patientId}: not found`);
      out(patient.toLine());
    }));

  cmd.command("search [query]")
    .description("find patients by name/email/etc (omit query to list patients)")
    .option("--limit <n>", "max results", (v: string) => parseInt(v, 10))
    .action((query: string | undefined, options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const patients = await clientFor(opts).patients.search(query, { limit: options.limit });
      if (opts.json) return out(patients);
      out(`${patients.length} patient(s)`);
      for (const patient of patients) out(patient.toLine());
    }));

  const rel = cmd.command("relationship").description("a patient's labelled relationships to contacts/users");

  rel.command("list <patientId>")
    .description("list relationships; --resolve shows how each related account resolves (contact vs user)")
    .option("--resolve", "look up each related account as a contact and a user")
    .action((patientId: string, _options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const client = clientFor(opts);
      const relatedAccounts = await client.patients.listRelationships(patientId);
      // --resolve: look each related account up as a contact AND a user (kept in list order).
      const resolutions = opts.resolve
        ? await Promise.all(relatedAccounts.map((relatedAccount) =>
            relatedAccount.accountId ? client.patients.resolveAccount(relatedAccount.accountId) : Promise.resolve(null)))
        : [];
      if (opts.json) {
        return out(opts.resolve
          ? relatedAccounts.map((relatedAccount, index) => ({ ...relatedAccount.toJSON(), resolved: resolutions[index] }))
          : relatedAccounts);
      }
      out(`Patient ${patientId}: ${relatedAccounts.length} relationship(s)`);
      relatedAccounts.forEach((relatedAccount, index) => {
        out("\n" + relatedAccount.toLine());
        const resolved = resolutions[index];
        if (opts.resolve && resolved) {
          out("  contact(): " + (resolved.contact ? JSON.stringify(resolved.contact) : "null"));
          out("  user():    " + (resolved.user ? JSON.stringify(resolved.user) : "null"));
        }
      });
    }));

  rel.command("add <patientId> <accountId>")
    .description("link a related account (contact id)")
    .requiredOption("--label <label>", 'relationship label (any string, e.g. "Responsible Clinician")')
    .option("--type <type>", "relationship type", "OTHER")
    .option("--confirm", "confirm the write (default endpoint may be PRODUCTION)")
    .action((patientId: string, accountId: string, options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const client = clientFor(opts);
      requireConfirm(options, client);
      const result = await client.patients.addRelationship(patientId, accountId, { label: options.label, type: options.type });
      if (opts.json) return out(result);
      out(`Added ${JSON.stringify(result.label)} relationship id=${result.relationshipId} → account ${result.accountId}`);
    }));

  rel.command("update <patientId> <relationshipId> <accountId>")
    .description("point a relationship at a different account")
    .option("--confirm", "confirm the write")
    .action((patientId: string, relationshipId: string, accountId: string, options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const client = clientFor(opts);
      requireConfirm(options, client);
      const result = await client.patients.updateRelationship(patientId, relationshipId, accountId);
      if (opts.json) return out(result);
      out(`Updated relationship ${relationshipId} → account ${accountId}`);
    }));

  rel.command("remove <patientId> <relationshipId>")
    .description("remove a relationship")
    .option("--confirm", "confirm the write")
    .action((patientId: string, relationshipId: string, options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const client = clientFor(opts);
      requireConfirm(options, client);
      const result = await client.patients.removeRelationship(patientId, relationshipId);
      if (opts.json) return out(result);
      out(`Removed relationship ${relationshipId}`);
    }));
}
