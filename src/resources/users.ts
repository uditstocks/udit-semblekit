// Users / staff (open GraphQL API). A patient relationship can point at a user (e.g. a clinician)
// as well as a contact. The open transport owns the requests (client.open.*); this resource
// hydrates the DTOs into User entities. Behaviour lives on the entity.

import { User } from "../entities/user.js";
import { SembleResource } from "./resource.js";
import type { PaginationOptions } from "../types.js";

export class Users extends SembleResource {
  // get(id): resolve a user by id. Returns null if not found.
  async get(id: string): Promise<User | null> {
    const data = await this.client.open.getUser(id);
    return data ? new User(this.present(data)) : null;
  }

  // list({ limit, pageSize }): the practice's users, paginated (follows pageInfo.hasMore).
  async list(opts: PaginationOptions = {}): Promise<User[]> {
    const rows = await this.client.open.listUsers(opts);
    return rows.map((userData) => new User(this.present(userData)));
  }
}
