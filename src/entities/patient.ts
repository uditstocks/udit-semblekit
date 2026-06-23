// Patient entity (open GraphQL API). Extends SemblePerson (id + name fields + displayName); adds its
// own demographic fields and display line. The RelatedAccount entity lives in ./related-account.ts.

import { SemblePerson } from "./semble-person.js";
import type { PatientData } from "../types.js";

export class Patient extends SemblePerson<PatientData> {
  get title(): string | undefined { return this.data.title; }
  set title(value: string | undefined) { this.data.title = value; }

  get email(): string | undefined { return this.data.email; }
  set email(value: string | undefined) { this.data.email = value; }

  get dob(): string | undefined { return this.data.dob; }
  set dob(value: string | undefined) { this.data.dob = value; }

  get gender(): string | undefined { return this.data.gender; }
  set gender(value: string | undefined) { this.data.gender = value; }

  get status(): string | undefined { return this.data.status; }
  set status(value: string | undefined) { this.data.status = value; }

  // toLine(): one-line CLI summary — "id  name  <email>  [status]".
  toLine(): string {
    const bits = [this.id, this.displayName].filter(Boolean);
    if (this.email) bits.push(`<${this.email}>`);
    if (this.status) bits.push(`[${this.status}]`);
    return bits.join("  ");
  }
}
