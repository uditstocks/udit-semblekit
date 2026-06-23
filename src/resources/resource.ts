// SembleResource — the base class every resource extends. It owns the one thing ALL resources
// share: the bound `client` handle (so a resource is just `new XYZ(client)`). Request CONSTRUCTION
// — building/sending each operation and mapping its errors — lives on the transports (e.g.
// client.open); resources only hydrate the DTOs those return into entities, validate, and
// orchestrate multi-step flows. Domain behaviour lives on the entity classes.

import type { SembleClient } from "../client.js";

export abstract class SembleResource {
  // The shared client. Protected: subclasses reach the transports + sibling resources through it
  // (`this.client.open` / `this.client.users` / …), nothing external needs it.
  protected client: SembleClient;

  constructor(client: SembleClient) {
    this.client = client;
  }
}
