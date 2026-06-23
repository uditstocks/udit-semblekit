// RelatedAccount — a labelled link from a patient to a contact or user ("Responsible Clinician" is
// just a common value of relationshipLabel). Extends SembleEntity; a thin wrapper over the wire DTO.

import { SembleEntity } from "./semble-entity.js";
import type { RelatedAccountData } from "../types.js";

export class RelatedAccount extends SembleEntity<RelatedAccountData> {
  get relationshipId(): string { return this.data.relationshipId; }
  set relationshipId(value: string) { this.data.relationshipId = value; }

  get relationshipType(): string | undefined { return this.data.relationshipType; }
  set relationshipType(value: string | undefined) { this.data.relationshipType = value; }

  get relationshipLabel(): string | undefined { return this.data.relationshipLabel; }
  set relationshipLabel(value: string | undefined) { this.data.relationshipLabel = value; }

  get deleted(): boolean | undefined { return this.data.deleted; }
  set deleted(value: boolean | undefined) { this.data.deleted = value; }

  get contactDetails(): { relatedAccountId?: string } | undefined { return this.data.contactDetails; }
  set contactDetails(value: { relatedAccountId?: string } | undefined) { this.data.contactDetails = value; }

  // accountId: derived — the related account this relationship points at (a contact or user id).
  get accountId(): string | undefined {
    return this.contactDetails?.relatedAccountId;
  }

  // toLine(): one-line CLI summary of the relationship.
  toLine(): string {
    return `relationshipId=${this.relationshipId} label=${JSON.stringify(this.relationshipLabel)} `
      + `type=${this.relationshipType}${this.deleted ? " (deleted)" : ""} account=${this.accountId || "(none)"}`;
  }
}
