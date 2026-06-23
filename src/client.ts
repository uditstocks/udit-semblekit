// SembleClient — holds the resolved config + the shared fetch chokepoint, and composes the OPEN
// GraphQL API transport (`client.open` — x-token: `contact`, `patient`, `user`) with its resource
// objects. Every request routes through `client._fetch`, the single point SembleTracer wraps.
//
// Optional extensions register themselves via SembleClient.registerExtension and attach further
// transports/resources to each new client — a way to add capabilities WITHOUT the core importing
// them. None are registered by default, so the core stands alone.

import { Contacts } from "./resources/contacts.js";
import { Patients } from "./resources/patients.js";
import { Users } from "./resources/users.js";
import { OpenApi } from "./open-api.js";
import { SembleConfig } from "./config.js";
import type { HttpMethod, FetchOptions } from "./types.js";

// An extension mutates a freshly constructed client (e.g. attaches an extra transport + resources).
export type SembleClientExtension = (client: SembleClient) => void;

export class SembleClient {
  config: SembleConfig;

  open: OpenApi;

  contacts: Contacts;
  patients: Patients;
  users: Users;

  // Extensions applied to every client at construction. Empty unless an optional overlay registers
  // one (see registerExtension), so by default the core is self-contained.
  static extensions: SembleClientExtension[] = [];

  // registerExtension(extension): have an optional overlay attach more capabilities to every client.
  static registerExtension(extension: SembleClientExtension): void {
    SembleClient.extensions.push(extension);
  }

  constructor(config: SembleConfig = new SembleConfig()) {
    this.config = config;

    this.open = new OpenApi(this);          // x-token / open GraphQL API

    this.contacts = new Contacts(this);
    this.patients = new Patients(this);
    this.users = new Users(this);

    for (const extension of SembleClient.extensions) extension(this); // optional overlays attach here
  }

  // getConfig(): the resolved SembleConfig this client was built with.
  getConfig(): SembleConfig {
    return this.config;
  }

  // _fetch(method, url, { headers, body }): the single fetch chokepoint for ALL transports, so
  // cross-cutting behaviour — e.g. SembleTracer — can wrap ONE method instead of every call site.
  // Returns the raw Response.
  async _fetch(method: HttpMethod, url: string, { headers = {}, body }: FetchOptions = {}): Promise<Response> {
    return fetch(url, { method, headers, body });
  }
}
