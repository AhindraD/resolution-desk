import { parseU64String, u64ToCanonicalString } from "../encoding/u64.js";
import { isQualifyingUpgradeSlot } from "../window.js";
import type { RuleV1 } from "../schemas/rule.js";

export type EvidenceCheckStatus =
  | "pass"
  | "fail"
  | "unknown"
  | "not_applicable";

export type EvidenceVerdict =
  | "PENDING"
  | "INVALID_RULE"
  | "YES"
  | "NO"
  | "INCONCLUSIVE";

export type EvidenceReference = {
  kind: "transaction" | "account" | "slot_range" | "note";
  value: string;
  slot?: string;
};

export type EvidenceCheck = {
  id:
    | "cluster"
    | "rule_hash"
    | "anchor"
    | "close"
    | "target_linkage"
    | "lifecycle"
    | "qualifying_upgrade"
    | "archive_coverage"
    | "settlement";
  status: EvidenceCheckStatus;
  reason: string;
  references: EvidenceReference[];
};

export type CoverageGap = {
  start_slot: string;
  end_slot: string;
  reason: string;
};

export type QualifyingUpgradeEvidence = {
  signature: string;
  slot: bigint;
  instructionIndex: number;
  inner: boolean;
};

export type TargetStateEvidence = {
  linked: boolean;
  latestDeploySlot: bigint | null;
  continuityThroughContext: boolean;
  closedOrMigrated: boolean;
};

export type CoverageEvidence = {
  /** True only when history policy proves the full evaluation range was observed. */
  completeForNo: boolean;
  gaps: CoverageGap[];
};

export type EvaluateEvidenceInput = {
  rule: RuleV1;
  clusterMatches: boolean;
  ruleStructurallyValid: boolean;
  anchorPreWindow: boolean;
  finalizedContextSlot: bigint;
  target: TargetStateEvidence;
  qualifyingUpgrades: QualifyingUpgradeEvidence[];
  coverage: CoverageEvidence;
  /** Retryable RPC/provider failure observed during evaluation. */
  rpcFailure?: { retryable: boolean; reason: string };
};

export type EvaluateEvidenceResult = {
  verdict: EvidenceVerdict;
  checks: EvidenceCheck[];
  coverage_gaps: CoverageGap[];
};

function refSlot(slot: bigint): string {
  return u64ToCanonicalString(slot);
}

function pushCheck(
  checks: EvidenceCheck[],
  check: EvidenceCheck,
): void {
  checks.push(check);
}

/**
 * Pure evidence decision table for `program_upgrade_in_window`.
 * Apply rows in order; never treat missing history as a negative.
 */
export function evaluateProgramUpgradeEvidence(
  input: EvaluateEvidenceInput,
): EvaluateEvidenceResult {
  const checks: EvidenceCheck[] = [];
  const startSlot = parseU64String(input.rule.window.start_slot);
  const endSlot = parseU64String(input.rule.window.end_slot);

  if (!input.ruleStructurallyValid) {
    pushCheck(checks, {
      id: "rule_hash",
      status: "fail",
      reason: "INVALID_RULE",
      references: [],
    });
    return { verdict: "INVALID_RULE", checks, coverage_gaps: input.coverage.gaps };
  }

  if (!input.clusterMatches) {
    pushCheck(checks, {
      id: "cluster",
      status: "fail",
      reason: "CLUSTER_MISMATCH",
      references: [],
    });
    return { verdict: "INVALID_RULE", checks, coverage_gaps: input.coverage.gaps };
  }

  pushCheck(checks, {
    id: "cluster",
    status: "pass",
    reason: "CLUSTER_MATCH",
    references: [],
  });

  if (!input.anchorPreWindow) {
    pushCheck(checks, {
      id: "anchor",
      status: "fail",
      reason: "ANCHOR_NOT_PRE_WINDOW",
      references: [],
    });
    return { verdict: "INVALID_RULE", checks, coverage_gaps: input.coverage.gaps };
  }

  pushCheck(checks, {
    id: "anchor",
    status: "pass",
    reason: "ANCHOR_PRE_WINDOW",
    references: [],
  });

  if (input.rpcFailure?.retryable) {
    pushCheck(checks, {
      id: "archive_coverage",
      status: "unknown",
      reason: input.rpcFailure.reason,
      references: [],
    });
    return {
      verdict: "INCONCLUSIVE",
      checks,
      coverage_gaps: input.coverage.gaps,
    };
  }

  if (input.finalizedContextSlot <= endSlot) {
    pushCheck(checks, {
      id: "close",
      status: "unknown",
      reason: "WINDOW_STILL_OPEN",
      references: [
        {
          kind: "note",
          value: "finalized_context_slot",
          slot: refSlot(input.finalizedContextSlot),
        },
      ],
    });
    return { verdict: "PENDING", checks, coverage_gaps: input.coverage.gaps };
  }

  pushCheck(checks, {
    id: "close",
    status: "pass",
    reason: "WINDOW_CLOSED",
    references: [
      {
        kind: "note",
        value: "finalized_context_slot",
        slot: refSlot(input.finalizedContextSlot),
      },
    ],
  });

  if (!input.target.linked || input.target.closedOrMigrated) {
    pushCheck(checks, {
      id: "target_linkage",
      status: "fail",
      reason: input.target.closedOrMigrated
        ? "TARGET_CLOSED_OR_MIGRATED"
        : "TARGET_LINK_INVALID",
      references: [],
    });
    return {
      verdict: "INCONCLUSIVE",
      checks,
      coverage_gaps: input.coverage.gaps,
    };
  }

  pushCheck(checks, {
    id: "target_linkage",
    status: "pass",
    reason: "TARGET_LINK_OK",
    references: [],
  });

  const inWindowUpgrades = input.qualifyingUpgrades.filter((event) =>
    isQualifyingUpgradeSlot(event.slot, startSlot, endSlot),
  );

  for (const event of input.qualifyingUpgrades) {
    if (isQualifyingUpgradeSlot(event.slot, startSlot, endSlot)) {
      continue;
    }
    const boundary =
      event.slot <= startSlot ? "UPGRADE_AT_OR_BEFORE_S" : "UPGRADE_AFTER_C";
    pushCheck(checks, {
      id: "qualifying_upgrade",
      status: "not_applicable",
      reason: boundary,
      references: [
        {
          kind: "transaction",
          value: event.signature,
          slot: refSlot(event.slot),
        },
      ],
    });
  }

  if (inWindowUpgrades.length > 0) {
    const first = inWindowUpgrades[0]!;
    pushCheck(checks, {
      id: "qualifying_upgrade",
      status: "pass",
      reason: "UPGRADE_IN_WINDOW",
      references: [
        {
          kind: "transaction",
          value: first.signature,
          slot: refSlot(first.slot),
        },
      ],
    });
    return { verdict: "YES", checks, coverage_gaps: input.coverage.gaps };
  }

  const latest = input.target.latestDeploySlot;
  if (
    latest !== null &&
    isQualifyingUpgradeSlot(latest, startSlot, endSlot) &&
    input.target.continuityThroughContext
  ) {
    pushCheck(checks, {
      id: "lifecycle",
      status: "pass",
      reason: "STATE_DEPLOY_IN_WINDOW",
      references: [
        {
          kind: "account",
          value: input.rule.target.programdata,
          slot: refSlot(latest),
        },
      ],
    });
    return { verdict: "YES", checks, coverage_gaps: input.coverage.gaps };
  }

  if (
    latest !== null &&
    latest <= startSlot &&
    input.target.continuityThroughContext
  ) {
    pushCheck(checks, {
      id: "lifecycle",
      status: "pass",
      reason: "STATE_UNCHANGED_THROUGH_CUTOFF",
      references: [
        {
          kind: "account",
          value: input.rule.target.programdata,
          slot: refSlot(latest),
        },
      ],
    });
    pushCheck(checks, {
      id: "archive_coverage",
      status: "not_applicable",
      reason: "STATE_CONTINUITY_SUFFICES_FOR_NO",
      references: [],
    });
    return { verdict: "NO", checks, coverage_gaps: [] };
  }

  if (latest !== null && latest > endSlot) {
    pushCheck(checks, {
      id: "lifecycle",
      status: "pass",
      reason: "LATER_DEPLOY_AFTER_CUTOFF",
      references: [
        {
          kind: "account",
          value: input.rule.target.programdata,
          slot: refSlot(latest),
        },
      ],
    });

    if (input.coverage.completeForNo && input.coverage.gaps.length === 0) {
      pushCheck(checks, {
        id: "archive_coverage",
        status: "pass",
        reason: "FULL_COVERAGE_NO_QUALIFYING_UPGRADE",
        references: [
          {
            kind: "slot_range",
            value: `${input.rule.window.start_slot}:${input.rule.window.end_slot}`,
          },
        ],
      });
      pushCheck(checks, {
        id: "qualifying_upgrade",
        status: "fail",
        reason: "NO_UPGRADE_IN_WINDOW",
        references: [],
      });
      return { verdict: "NO", checks, coverage_gaps: [] };
    }

    pushCheck(checks, {
      id: "archive_coverage",
      status: "unknown",
      reason: "INCOMPLETE_HISTORY",
      references: [],
    });
    return {
      verdict: "INCONCLUSIVE",
      checks,
      coverage_gaps:
        input.coverage.gaps.length > 0
          ? input.coverage.gaps
          : [
              {
                start_slot: input.rule.window.start_slot,
                end_slot: input.rule.window.end_slot,
                reason: "COVERAGE_NOT_ESTABLISHED",
              },
            ],
    };
  }

  if (!input.target.continuityThroughContext || latest === null) {
    pushCheck(checks, {
      id: "lifecycle",
      status: "unknown",
      reason: "CONTINUITY_UNPROVEN",
      references: [],
    });
    return {
      verdict: "INCONCLUSIVE",
      checks,
      coverage_gaps:
        input.coverage.gaps.length > 0
          ? input.coverage.gaps
          : [
              {
                start_slot: input.rule.window.start_slot,
                end_slot: input.rule.window.end_slot,
                reason: "CONTINUITY_OR_STATE_UNAVAILABLE",
              },
            ],
    };
  }

  pushCheck(checks, {
    id: "archive_coverage",
    status: "unknown",
    reason: "INCONCLUSIVE_FALLTHROUGH",
    references: [],
  });
  return {
    verdict: "INCONCLUSIVE",
    checks,
    coverage_gaps: input.coverage.gaps,
  };
}
