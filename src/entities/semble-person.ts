// SemblePerson — the base for entities backed by a person/account record (Contact, User, Patient).
// Extends SembleEntity and pulls up the id + name fields and the derived displayName they all share.

import { SembleEntity } from "./semble-entity.js";
import type { PersonData } from "../types.js";

export abstract class SemblePerson<T extends PersonData> extends SembleEntity<T> {
  get id(): string { return this.data.id; }
  set id(value: string) { this.data.id = value; }

  get firstName(): string | undefined { return this.data.firstName; }
  set firstName(value: string | undefined) { this.data.firstName = value; }

  get lastName(): string | undefined { return this.data.lastName; }
  set lastName(value: string | undefined) { this.data.lastName = value; }

  get fullName(): string | undefined { return this.data.fullName; }
  set fullName(value: string | undefined) { this.data.fullName = value; }

  // displayName: the API's fullName, else first + last joined.
  get displayName(): string {
    return this.fullName || [this.firstName, this.lastName].filter(Boolean).join(" ");
  }
}
