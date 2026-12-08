import { readFileSync } from "node:fs";

import { expect, it } from "vitest";

import { scanTransactionForUpgrades } from "../../packages/verifier/src/evidence/scan_transaction";
import { parseGetTransactionResult } from "../../packages/verifier/src/rpc/parse";

it("decodes the recorded local Loader-v3 Upgrade and binds it to the exact target", () => {
  const fixture = JSON.parse(readFileSync(
    new URL("../../fixtures/local-loader-v3-upgrade.json", import.meta.url), "utf8",
  ));
  const transaction = parseGetTransactionResult(fixture.result);
  if (!transaction) throw new Error("Fixture transaction missing");
  const input = {
    signature: fixture.signature,
    transaction,
    targetProgram: fixture.target.program,
    targetProgramdata: fixture.target.programdata,
  };
  expect(scanTransactionForUpgrades(input)).toMatchObject([
    { signature: fixture.signature, slot: 41n, instructionIndex: 0, inner: false, successful: true },
  ]);
  expect(scanTransactionForUpgrades({ ...input, targetProgram: fixture.target.programdata })).toEqual([]);
  expect(scanTransactionForUpgrades({ ...input, transaction: { ...transaction, meta: null } })).toEqual([]);
});
