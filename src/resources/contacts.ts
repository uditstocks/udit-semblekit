// Contacts (open GraphQL API). A contact is the generic Semble person/organisation record that
// patient relationships (e.g. a "Responsible Clinician") point at. The open transport owns the
// requests (client.open.*); this resource hydrates the DTOs into Contact entities. Behaviour lives
// on the entity.

import { Contact } from "../entities/contact.js";
import { SembleResource } from "./resource.js";
import type { PaginationOptions } from "../types.js";

export class Contacts extends SembleResource {
  // get(id): resolve a contact by id. Returns null if not found.
  async get(id: string): Promise<Contact | null> {
    const data = await this.client.open.getContact(id);
    return data ? new Contact(this.present(data)) : null;
  }

  // search(query, { limit, pageSize }): find contacts matching `query` (name/email/telephone/
  // specialization/identification number). With no query, lists all contacts. Paginated.
  async search(query?: string, opts: PaginationOptions = {}): Promise<Contact[]> {
    const rows = await this.client.open.searchContacts(query, opts);
    return rows.map((contactData) => new Contact(this.present(contactData)));
  }
}
