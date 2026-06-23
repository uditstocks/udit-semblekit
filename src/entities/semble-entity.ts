// SembleEntity — the base class every Semble domain entity extends. It owns the behaviour common to
// ALL entities: holding the wire DTO in TRULY-private storage, exposing it to subclasses through a
// protected accessor, and serialising back to the DTO. Because storage is a `#`-private field and the
// `data` accessor + every method live on the prototype, `JSON.stringify(entity)` is exactly the API
// shape and `Object.keys(entity)` is empty (nothing — not even credentials — leaks).
//
// Subclasses declare their own field getters/setters that read/write `this.data.<field>`, plus any
// domain behaviour. Override toJSON() only when the serialised shape differs from the raw DTO.
// Person-backed entities (Contact, User, Patient) extend SemblePerson (./semble-person.ts) instead.

export abstract class SembleEntity<T extends object> {
  #data: T;

  constructor(data: T) {
    this.#data = data;
  }

  // data: the underlying DTO. Protected so subclass accessors can read/write fields through it while
  // the storage itself stays private (no enumerable property, so it never appears in JSON or spreads).
  protected get data(): T {
    return this.#data;
  }

  // toJSON(): serialise as the wire DTO, so `JSON.stringify(entity)` is exactly the API shape.
  toJSON(): T {
    return this.#data;
  }
}
