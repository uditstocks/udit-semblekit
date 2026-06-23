// Barrel for the typed errors the library throws — one class per file under ./errors/. The CLI maps
// these to exit codes and messages; embedders can catch them by class. The library NEVER calls
// process.exit.

export { SembleError } from "./errors/semble-error.js";
export { SembleConfigError } from "./errors/semble-config-error.js";
export { SembleAuthError } from "./errors/semble-auth-error.js";
export { SembleApiError } from "./errors/semble-api-error.js";
export { SembleNotFoundError } from "./errors/semble-not-found-error.js";
export { SembleValidationError } from "./errors/semble-validation-error.js";
