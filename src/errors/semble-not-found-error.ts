import { SembleError } from "./semble-error.js";

// A requested resource (patient, contact, …) was not found.
export class SembleNotFoundError extends SembleError {}
