// loadOverlay(): optionally load a local overlay module (./internal/index.js) for its side effects, if
// one is present. An overlay can register client extensions (SembleClient.registerExtension) and extra
// CLI commands (registerCliCommands) — a way to add transports, resources, or subcommands without
// forking the core. None ships by default; the package is fully functional without one, and a missing
// overlay is simply ignored.
//
// The specifier is held in a VARIABLE so the TypeScript compiler does not statically resolve it: the
// package builds whether or not ./internal/ exists, and a missing overlay just rejects at runtime and
// is swallowed. The result is memoised so the CLI and the library entry can each call it once.

let pending: Promise<void> | undefined;

export function loadOverlay(): Promise<void> {
  if (!pending) {
    const overlayEntry = "./internal/index.js";
    pending = import(overlayEntry).then(() => undefined).catch(() => undefined);
  }
  return pending;
}
