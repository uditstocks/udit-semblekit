// `semble contact …` — Semble contacts (open API). A contact is the generic person/org record
// that patient relationships point at. (create/update verbs are still planned.)
import { out, runAction, clientFor } from "./shared.js";
import type { Command, OptionValues } from "commander";

export function registerContact(program: Command): void {
  const cmd = program.command("contact").description("Semble contacts (open API)");

  cmd.command("get <id>")
    .description("resolve a contact by id (name, company)")
    .action((id: string, _options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const contact = await clientFor(opts).contacts.get(id);
      if (opts.json) return out(contact);
      if (!contact) return out(`contact ${id}: not found`);
      out(contact.toLine());
    }));

  cmd.command("search [query]")
    .description("find contacts by name/email/telephone/specialization/id number (omit query to list)")
    .option("--limit <n>", "max results", (v: string) => parseInt(v, 10))
    .action((query: string | undefined, options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const contacts = await clientFor(opts).contacts.search(query, { limit: options.limit });
      if (opts.json) return out(contacts);
      out(`${contacts.length} contact(s)`);
      for (const contact of contacts) out(contact.toLine());
    }));
}
