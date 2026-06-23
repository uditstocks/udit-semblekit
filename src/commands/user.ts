// `semble user …` — Semble users / staff (open API). Resolves a clinician's account id (a valid
// target for a patient relationship) from a name, and lists the practice's users.
import { out, runAction, clientFor } from "./shared.js";
import type { Command, OptionValues } from "commander";

export function registerUser(program: Command): void {
  const cmd = program.command("user").description("Semble users / staff (open API)");

  cmd.command("get <id>")
    .description("resolve a user by id")
    .action((id: string, _options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const user = await clientFor(opts).users.get(id);
      if (opts.json) return out(user);
      if (!user) return out(`user ${id}: not found`);
      out(user.toLine());
    }));

  cmd.command("list")
    .description("list the practice's users")
    .option("--limit <n>", "max results", (v: string) => parseInt(v, 10))
    .action((options: OptionValues, command: Command) => runAction(async () => {
      const opts = command.optsWithGlobals();
      const users = await clientFor(opts).users.list({ limit: options.limit });
      if (opts.json) return out(users);
      out(`${users.length} user(s)`);
      for (const user of users) out(user.toLine());
    }));
}
