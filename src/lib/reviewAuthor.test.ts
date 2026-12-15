import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { reviewAuthorName } from "./reviewAuthor";

describe("reviewAuthorName", () => {
  it("muestra nombre e inicial del apellido", () => {
    assert.equal(reviewAuthorName("María Pérez López"), "María L.");
    assert.equal(reviewAuthorName("  Roberto   Verdecia Sánchez "), "Roberto S.");
  });

  it("no inventa apellido ni deja vacío", () => {
    assert.equal(reviewAuthorName("Carlos"), "Carlos");
    assert.equal(reviewAuthorName("   "), "Cliente");
    assert.equal(reviewAuthorName(null), "Cliente");
  });
});
