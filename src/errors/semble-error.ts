// SembleError — base class for every error the library throws. The CLI maps these to exit codes and
// messages; embedders can catch them by class. The library NEVER calls process.exit.

export class SembleError extends Error {
  details?: unknown;

  constructor(message: string, details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    if (details !== undefined) this.details = details;
  }
}
