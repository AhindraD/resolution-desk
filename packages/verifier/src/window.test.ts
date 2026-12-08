import { describe, expect, it } from "vitest";

import { VERIFIER_VERSION } from "./index.js";
import { isQualifyingUpgradeSlot } from "./window.js";

describe("isQualifyingUpgradeSlot", () => {
  const S = 100n;
  const C = 200n;

  it("rejects the opening boundary S", () => {
    expect(isQualifyingUpgradeSlot(S, S, C)).toBe(false);
  });

  it("accepts S+1", () => {
    expect(isQualifyingUpgradeSlot(S + 1n, S, C)).toBe(true);
  });

  it("accepts cutoff C", () => {
    expect(isQualifyingUpgradeSlot(C, S, C)).toBe(true);
  });

  it("rejects C+1", () => {
    expect(isQualifyingUpgradeSlot(C + 1n, S, C)).toBe(false);
  });

  it("exports a stable verifier version for receipts", () => {
    expect(VERIFIER_VERSION).toBe("1.0.0");
  });
});
