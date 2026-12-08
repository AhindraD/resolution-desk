import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { safeParseRuleV1 } from "./rule.js";

const fixture = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "../../fixtures/golden-v1.json"),
    "utf8",
  ),
) as { rule: Record<string, unknown> };

describe("ruleV1Schema", () => {
  it("accepts the golden rule", () => {
    const result = safeParseRuleV1(fixture.rule);
    expect(result.success).toBe(true);
  });

  it("rejects unknown fields", () => {
    const result = safeParseRuleV1({
      ...fixture.rule,
      extra: true,
    });
    expect(result.success).toBe(false);
  });

  it("rejects unsupported versions", () => {
    const result = safeParseRuleV1({
      ...fixture.rule,
      version: 2,
    });
    expect(result.success).toBe(false);
  });

  it("rejects unsafe slot encodings", () => {
    for (const start_slot of ["01", "1.0", "-1", "18446744073709551616"]) {
      const result = safeParseRuleV1({
        ...fixture.rule,
        window: {
          ...(fixture.rule.window as object),
          start_slot,
          end_slot: "200",
        },
      });
      expect(result.success).toBe(false);
    }
  });

  it("rejects placeholder or malformed addresses", () => {
    const result = safeParseRuleV1({
      ...fixture.rule,
      market: {
        ...(fixture.rule.market as object),
        operator: "<base58>",
      },
    });
    expect(result.success).toBe(false);
  });

  it("rejects start_slot >= end_slot", () => {
    const result = safeParseRuleV1({
      ...fixture.rule,
      window: { start_slot: "200", end_slot: "200" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects cluster mismatch values outside the enum", () => {
    const result = safeParseRuleV1({
      ...fixture.rule,
      network: {
        ...(fixture.rule.network as object),
        cluster: "mainnet",
      },
    });
    expect(result.success).toBe(false);
  });
});
