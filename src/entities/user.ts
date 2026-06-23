// User — a Semble user / staff member, e.g. a clinician (open GraphQL API). A patient relationship
// can point at a user as well as a contact. Extends SemblePerson (id + name fields + displayName);
// it adds only its display line.

import { SemblePerson } from "./semble-person.js";
import type { UserData } from "../types.js";

export class User extends SemblePerson<UserData> {
  // toLine(): one-line CLI summary — "id  name".
  toLine(): string {
    return [this.id, this.displayName].filter(Boolean).join("  ");
  }
}
