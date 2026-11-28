import { beforeAll, describe, expect, it } from "vitest";
import { seal, unseal } from "./carry";

describe("carried month", () => {
  beforeAll(() => {
    process.env.MPP_SECRET_KEY = "test-secret";
  });
  const month = { session: { id: "s1", checks_left: 3 }, offers: [{ id: "o1", spec: '{"kind":"con"}', outcome: null }] };

  it("round-trips the session and offers", () => {
    expect(unseal(seal(month))).toEqual(month);
  });

  it("does not show the player which offer is a con", () => {
    const state = seal(month);
    expect(Buffer.from(state, "base64url").toString("latin1")).not.toContain("con");
  });

  it("refuses state that was edited", () => {
    const raw = Buffer.from(seal(month), "base64url");
    raw[raw.length - 1] ^= 1;
    expect(() => unseal(raw.toString("base64url"))).toThrow();
  });
});
