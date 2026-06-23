// Patients and their relationships (open GraphQL API).
//
// A patient relationship is a labelled link from a patient to a related account (a contact or a
// user). "Responsible Clinician" is not special — it is just a common value of `relationshipLabel`.
// The open transport owns the requests (client.open.*); this resource hydrates the DTOs into
// Patient / RelatedAccount entities, validates, and orchestrates the multi-step relationship flows.

import { SembleValidationError } from "../errors.js";
import { Patient } from "../entities/patient.js";
import { RelatedAccount } from "../entities/related-account.js";
import { Contact } from "../entities/contact.js";
import { User } from "../entities/user.js";
import { SembleResource } from "./resource.js";
import type { PaginationOptions } from "../types.js";

export interface AddRelationshipOptions {
  label?: string;
  type?: string;
}

export class Patients extends SembleResource {
  // get(id): resolve a patient by id. Returns null if not found.
  async get(id: string): Promise<Patient | null> {
    const data = await this.client.open.getPatient(id);
    return data ? new Patient(this.present(data)) : null;
  }

  // search(query, { limit, pageSize }): find patients matching `query` (name/email/etc). With no
  // query, lists patients. Paginated (follows pageInfo.hasMore) so results aren't truncated.
  async search(query?: string, opts: PaginationOptions = {}): Promise<Patient[]> {
    const rows = await this.client.open.searchPatients(query, opts);
    return rows.map((patientData) => new Patient(this.present(patientData)));
  }

  // listRelationships(patientId): all of a patient's related-account relationships.
  async listRelationships(patientId: string): Promise<RelatedAccount[]> {
    const rows = await this.client.open.getPatientRelationships(patientId);
    return rows.map((relatedAccountData) => new RelatedAccount(this.present(relatedAccountData)));
  }

  // resolveAccount(id): look a related-account id up as BOTH a contact and a user, so a caller can
  // see how it resolves. Returns { contact, user } (either may be null).
  async resolveAccount(id: string): Promise<{ contact: Contact | null; user: User | null }> {
    const [contactData, userData] = await Promise.all([this.client.open.getContact(id), this.client.open.getUser(id)]);
    return { contact: contactData ? new Contact(this.present(contactData)) : null, user: userData ? new User(this.present(userData)) : null };
  }

  // addRelationship(patientId, accountId, { label, type }): link a related account. `label` is
  // required — the tool has no opinion about which label is meaningful (that is the caller's domain).
  async addRelationship(
    patientId: string,
    accountId: string,
    { label, type = "OTHER" }: AddRelationshipOptions = {},
  ): Promise<{ relationshipId: string | undefined; label: string; accountId: string }> {
    if (!label) throw new SembleValidationError("a relationship label is required");
    // The mutation echoes the Patient — NOT the new relationship's id. Recover it by matching account
    // + label among the non-deleted relatedAccounts (take the last, i.e. the most recently added).
    const relatedAccounts = (await this.client.open.addPatientRelationship(patientId, type, accountId, label)).map((data) => new RelatedAccount(data));
    const matchingAccounts = relatedAccounts.filter((relatedAccount) => !relatedAccount.deleted && relatedAccount.relationshipLabel === label && relatedAccount.accountId === accountId);
    const relationshipId = matchingAccounts.length ? matchingAccounts[matchingAccounts.length - 1].relationshipId : undefined;
    return { relationshipId, label, accountId };
  }

  // updateRelationship(patientId, relationshipId, accountId): point a relationship elsewhere.
  async updateRelationship(
    patientId: string,
    relationshipId: string,
    accountId: string,
  ): Promise<{ relationshipId: string; accountId: string }> {
    await this.client.open.updatePatientRelationship(patientId, relationshipId, accountId);
    return { relationshipId, accountId };
  }

  // removeRelationship(patientId, relationshipId): remove a relationship.
  async removeRelationship(patientId: string, relationshipId: string): Promise<{ relationshipId: string; removed: true }> {
    await this.client.open.removePatientRelationship(patientId, relationshipId);
    return { relationshipId, removed: true };
  }
}
