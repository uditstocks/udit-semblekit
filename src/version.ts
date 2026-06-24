// Single source of truth for the package version. Read from package.json at runtime so the CLI's
// `--version` and the MCP server banner can never drift from the published version again — they were
// hardcoded and silently stuck at 0.4.0 through the 0.5.0 / 0.6.0 releases.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
export const VERSION = require("../package.json").version as string;
