#!/usr/bin/env node
// overlay-setup.mjs — optionally assemble a local development overlay into src/internal/ when one is
// provided for THIS install. Pure convenience for maintainers of a private extension; the package
// builds and runs perfectly without it. Runs from the `prepare` script (i.e. on `npm install` in a
// checkout), never when the package is installed from the registry.
//
// It is a no-op unless ALL of these hold:
//   • we're in a git checkout (a `.git` is present),
//   • src/internal/ is not already there, and
//   • an overlay repo URL is passed via the $SEMBLE_OVERLAY_REPO environment variable.
// Use it like:
//   SEMBLE_OVERLAY_REPO=<git-url> npm install
// Nothing about the overlay (its URL or contents) is stored or committed — you pass it at install
// time; this repo carries only this generic hook.

import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

try {
  if (!existsSync(".git") || existsSync("src/internal")) process.exit(0);

  const url = process.env.SEMBLE_OVERLAY_REPO || "";
  if (!url) process.exit(0);

  process.stderr.write("• assembling local overlay into src/internal …\n");
  execSync(`git clone --quiet "${url}" src/internal`, { stdio: ["ignore", "ignore", "inherit"] });
} catch {
  // Optional convenience: never let overlay assembly break install/build.
}
process.exit(0);
