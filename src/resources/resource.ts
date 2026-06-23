// SembleResource — the base class every resource extends. It owns the one thing ALL resources
// share: the bound `client` handle (so a resource is just `new XYZ(client)`). Request CONSTRUCTION
// — building/sending each operation and mapping its errors — lives on the transports (e.g.
// client.open); resources only hydrate the DTOs those return into entities, validate, and
// orchestrate multi-step flows. Domain behaviour lives on the entity classes.

import type { SembleClient } from "../client.js";
import { redact } from "../redact.js";

export abstract class SembleResource {
  // The shared client. Protected: subclasses reach the transports + sibling resources through it
  // (`this.client.open` / `this.client.users` / …), nothing external needs it.
  protected client: SembleClient;

  constructor(client: SembleClient) {
    this.client = client;
  }

  // present(dto): a DE-IDENTIFIED deep copy of a DTO, for hydrating an entity meant for DISPLAY — direct
  // patient identifiers (name, email, dob, …) are redacted unless de-id is off (client.config.deid). The
  // person resources hydrate through this, so Patient/Contact/User entities are pseudonymised everywhere
  // (CLI line + JSON + MCP). The raw transport DTO is untouched, so write paths read real values directly.
  protected present<T>(dto: T): T {
    return redact(dto, this.client.config.deid);
  }
}
