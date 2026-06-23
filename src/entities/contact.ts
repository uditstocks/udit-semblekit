// Contact — a Semble person/organisation record (open GraphQL API). The generic account that a
// patient relationship can point at. Extends SemblePerson (id + name fields + displayName); adds its
// own title/company and display line.

import { SemblePerson } from "./semble-person.js";
import type { ContactData } from "../types.js";

export class Contact extends SemblePerson<ContactData> {
  get title(): string | undefined { return this.data.title; }
  set title(value: string | undefined) { this.data.title = value; }

  get company(): string | undefined { return this.data.company; }
  set company(value: string | undefined) { this.data.company = value; }

  // toLine(): one-line CLI summary — "id  name  (company)".
  toLine(): string {
    const bits = [this.id, this.displayName].filter(Boolean);
    if (this.company) bits.push(`(${this.company})`);
    return bits.join("  ");
  }
}
