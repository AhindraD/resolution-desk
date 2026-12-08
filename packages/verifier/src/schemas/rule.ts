import { z } from "zod";

import { isCanonicalU64String, parseU64String } from "../encoding/u64.js";
import {
  clusterSchema,
  solanaAddressSchema,
  u64StringKeepSchema,
} from "./primitives.js";

export const ruleV1Schema = z
  .strictObject({
    version: z.literal(1),
    market_type: z.literal("program_upgrade_in_window"),
    market: z.strictObject({
      id: u64StringKeepSchema,
      operator: solanaAddressSchema,
      resolver: solanaAddressSchema,
      program_id: solanaAddressSchema,
      address: solanaAddressSchema,
    }),
    network: z.strictObject({
      cluster: clusterSchema,
      genesis_hash: solanaAddressSchema,
    }),
    target: z.strictObject({
      program: solanaAddressSchema,
      programdata: solanaAddressSchema,
    }),
    window: z.strictObject({
      start_slot: u64StringKeepSchema,
      end_slot: u64StringKeepSchema,
    }),
    predicate: z.literal("loader_v3_successful_upgrade_v1"),
    evidence_policy: z.literal("finalized_loader_v3_v1"),
    fallback: z.strictObject({
      on_inconclusive: z.literal("manual_review"),
    }),
  })
  .superRefine((rule, ctx) => {
    if (
      !isCanonicalU64String(rule.window.start_slot) ||
      !isCanonicalU64String(rule.window.end_slot)
    ) {
      return;
    }
    const start = parseU64String(rule.window.start_slot);
    const end = parseU64String(rule.window.end_slot);
    if (!(start < end)) {
      ctx.addIssue({
        code: "custom",
        message: "window requires start_slot < end_slot",
        path: ["window"],
      });
    }
  });

export type RuleV1 = z.infer<typeof ruleV1Schema>;

export function parseRuleV1(input: unknown): RuleV1 {
  return ruleV1Schema.parse(input);
}

export function safeParseRuleV1(input: unknown) {
  return ruleV1Schema.safeParse(input);
}
