import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  canonicalJson,
  hashReceiptCore,
  hashRule,
} from "./canonical.js";
import { parseReceiptCoreV1 } from "../schemas/receipt.js";
import { parseRuleV1 } from "../schemas/rule.js";

const fixture = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "../../fixtures/golden-v1.json"),
    "utf8",
  ),
) as {
  rule: unknown;
  rule_canonical_json: string;
  rule_hash: string;
  receipt_core: unknown;
  receipt_canonical_json: string;
  receipt_hash: string;
};

describe("canonical hashing", () => {
  it("matches golden RFC 8785 JSON and rule digest", async () => {
    const rule = parseRuleV1(fixture.rule);
    const reordered = {
      fallback: rule.fallback,
      evidence_policy: rule.evidence_policy,
      predicate: rule.predicate,
      window: {
        end_slot: rule.window.end_slot,
        start_slot: rule.window.start_slot,
      },
      target: {
        programdata: rule.target.programdata,
        program: rule.target.program,
      },
      network: {
        genesis_hash: rule.network.genesis_hash,
        cluster: rule.network.cluster,
      },
      market: {
        address: rule.market.address,
        program_id: rule.market.program_id,
        resolver: rule.market.resolver,
        operator: rule.market.operator,
        id: rule.market.id,
      },
      market_type: rule.market_type,
      version: rule.version,
    };

    expect(canonicalJson(reordered)).toBe(fixture.rule_canonical_json);
    expect(await hashRule(reordered)).toBe(fixture.rule_hash);
    expect(await hashRule(rule)).toBe(fixture.rule_hash);
  });

  it("matches golden receipt core digest", async () => {
    const core = parseReceiptCoreV1(fixture.receipt_core);
    expect(canonicalJson(core)).toBe(fixture.receipt_canonical_json);
    expect(await hashReceiptCore(core)).toBe(fixture.receipt_hash);
  });

  it("changes rule digest when a proof-critical field changes", async () => {
    const rule = parseRuleV1(fixture.rule);
    const tampered = {
      ...rule,
      window: { ...rule.window, end_slot: "201" },
    };
    expect(await hashRule(tampered)).not.toBe(fixture.rule_hash);
  });

  it("preserves receipt core digest when settlement observation changes", async () => {
    const core = parseReceiptCoreV1(fixture.receipt_core);
    const envelope = {
      receipt_core: core,
      receipt_hash: fixture.receipt_hash,
      settlement_observation: {
        confirmation: "confirmed_finalized" as const,
        signature: "settlement-signature",
        outcome: "NO" as const,
        comparison: "MISMATCH" as const,
      },
    };

    expect(await hashReceiptCore(envelope.receipt_core)).toBe(
      fixture.receipt_hash,
    );
  });

  it("breaks receipt digest when core verdict changes", async () => {
    const core = parseReceiptCoreV1(fixture.receipt_core);
    const tampered = {
      ...core,
      evaluation: {
        ...core.evaluation,
        verdict: "NO" as const,
      },
    };
    expect(await hashReceiptCore(tampered)).not.toBe(fixture.receipt_hash);
  });
});
