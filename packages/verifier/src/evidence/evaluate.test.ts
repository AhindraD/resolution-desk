import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { parseRuleV1 } from "../schemas/rule.js";
import { evaluateProgramUpgradeEvidence } from "./evaluate.js";

const golden = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "../../fixtures/golden-v1.json"),
    "utf8",
  ),
) as { rule: unknown };

const rule = parseRuleV1(golden.rule);

function baseInput() {
  return {
    rule,
    clusterMatches: true,
    ruleStructurallyValid: true,
    anchorPreWindow: true,
    finalizedContextSlot: 210n,
    target: {
      linked: true,
      latestDeploySlot: 90n,
      continuityThroughContext: true,
      closedOrMigrated: false,
    },
    qualifyingUpgrades: [] as Array<{
      signature: string;
      slot: bigint;
      instructionIndex: number;
      inner: boolean;
    }>,
    coverage: {
      completeForNo: false,
      gaps: [] as Array<{ start_slot: string; end_slot: string; reason: string }>,
    },
  };
}

describe("evaluateProgramUpgradeEvidence", () => {
  it("returns INVALID_RULE for cluster or rule failures", () => {
    expect(
      evaluateProgramUpgradeEvidence({
        ...baseInput(),
        clusterMatches: false,
      }).verdict,
    ).toBe("INVALID_RULE");
    expect(
      evaluateProgramUpgradeEvidence({
        ...baseInput(),
        ruleStructurallyValid: false,
      }).verdict,
    ).toBe("INVALID_RULE");
    expect(
      evaluateProgramUpgradeEvidence({
        ...baseInput(),
        anchorPreWindow: false,
      }).verdict,
    ).toBe("INVALID_RULE");
  });

  it("returns PENDING before cutoff is finalized", () => {
    expect(
      evaluateProgramUpgradeEvidence({
        ...baseInput(),
        finalizedContextSlot: 200n,
      }).verdict,
    ).toBe("PENDING");
  });

  it("returns YES for an in-window qualifying upgrade", () => {
    const result = evaluateProgramUpgradeEvidence({
      ...baseInput(),
      qualifyingUpgrades: [
        {
          signature: "upgrade-sig",
          slot: 150n,
          instructionIndex: 0,
          inner: false,
        },
      ],
    });
    expect(result.verdict).toBe("YES");
    expect(
      result.checks.some(
        (check) =>
          check.id === "qualifying_upgrade" &&
          check.reason === "UPGRADE_IN_WINDOW",
      ),
    ).toBe(true);
  });

  it("marks boundary upgrades as non-qualifying and keeps searching", () => {
    const atS = evaluateProgramUpgradeEvidence({
      ...baseInput(),
      qualifyingUpgrades: [
        {
          signature: "at-s",
          slot: 100n,
          instructionIndex: 0,
          inner: false,
        },
        {
          signature: "in-window",
          slot: 101n,
          instructionIndex: 0,
          inner: false,
        },
      ],
    });
    expect(atS.verdict).toBe("YES");
    expect(
      atS.checks.some((check) => check.reason === "UPGRADE_AT_OR_BEFORE_S"),
    ).toBe(true);

    const afterC = evaluateProgramUpgradeEvidence({
      ...baseInput(),
      target: {
        linked: true,
        latestDeploySlot: 250n,
        continuityThroughContext: true,
        closedOrMigrated: false,
      },
      qualifyingUpgrades: [
        {
          signature: "after-c",
          slot: 201n,
          instructionIndex: 0,
          inner: false,
        },
      ],
      coverage: { completeForNo: true, gaps: [] },
    });
    expect(afterC.verdict).toBe("NO");
    expect(
      afterC.checks.some((check) => check.reason === "UPGRADE_AFTER_C"),
    ).toBe(true);
  });

  it("supports YES from state when deploy is inside the window", () => {
    const result = evaluateProgramUpgradeEvidence({
      ...baseInput(),
      target: {
        linked: true,
        latestDeploySlot: 150n,
        continuityThroughContext: true,
        closedOrMigrated: false,
      },
    });
    expect(result.verdict).toBe("YES");
    expect(
      result.checks.some((check) => check.reason === "STATE_DEPLOY_IN_WINDOW"),
    ).toBe(true);
  });

  it("supports NO from unchanged state through cutoff", () => {
    const result = evaluateProgramUpgradeEvidence(baseInput());
    expect(result.verdict).toBe("NO");
    expect(
      result.checks.some(
        (check) => check.reason === "STATE_UNCHANGED_THROUGH_CUTOFF",
      ),
    ).toBe(true);
  });

  it("returns INCONCLUSIVE when later deploy lacks coverage", () => {
    const result = evaluateProgramUpgradeEvidence({
      ...baseInput(),
      target: {
        linked: true,
        latestDeploySlot: 250n,
        continuityThroughContext: true,
        closedOrMigrated: false,
      },
      coverage: { completeForNo: false, gaps: [] },
    });
    expect(result.verdict).toBe("INCONCLUSIVE");
    expect(result.coverage_gaps.length).toBeGreaterThan(0);
  });

  it("returns NO when later deploy has verified full coverage and no qualifying upgrade", () => {
    const result = evaluateProgramUpgradeEvidence({
      ...baseInput(),
      target: {
        linked: true,
        latestDeploySlot: 250n,
        continuityThroughContext: true,
        closedOrMigrated: false,
      },
      coverage: { completeForNo: true, gaps: [] },
    });
    expect(result.verdict).toBe("NO");
  });

  it("keeps a qualifying upgrade when another archive read fails", () => {
    const result = evaluateProgramUpgradeEvidence({
      ...baseInput(),
      rpcFailure: { retryable: true, reason: "RATE_LIMIT" },
      qualifyingUpgrades: [{ slot: 150n, signature: "qualifying", instructionIndex: 0, inner: false }],
    });
    expect(result.verdict).toBe("YES");
  });

  it("maps retryable RPC failure to INCONCLUSIVE", () => {
    const result = evaluateProgramUpgradeEvidence({
      ...baseInput(),
      target: { ...baseInput().target, latestDeploySlot: 250n },
      rpcFailure: { retryable: true, reason: "RATE_LIMIT" },
    });
    expect(result.verdict).toBe("INCONCLUSIVE");
  });
});
