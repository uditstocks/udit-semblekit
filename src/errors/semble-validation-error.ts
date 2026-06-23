import { SembleError } from "./semble-error.js";

// Caller input failed validation before any write (e.g. off-list SELECT value).
export class SembleValidationError extends SembleError {}
