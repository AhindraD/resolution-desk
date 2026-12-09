#!/usr/bin/env node
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";

const require = createRequire(new URL("../apps/web/package.json", import.meta.url));
const { Connection, Keypair, Transaction } = require("@solana/web3.js");
const { values: args } = parseArgs({
  options: {
    rpc: { type: "string" }, operator: { type: "string" },
    target: { type: "string" }, programdata: { type: "string" }, app: { type: "string" },
  },
});
const operator = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(args.operator, "utf8"))));
const connection = new Connection(args.rpc, "finalized");

async function post(path, body, status = 200) {
  const retries = Number(process.env.RD_RPC_RETRIES || "1");
  let last;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    const response = await fetch(args.app + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(Number(process.env.RD_HTTP_TIMEOUT_MS || "90000")),
    });
    const result = await response.json();
    last = { response, result };
    if (response.status === status) return result;
    const transient =
      response.status === 503 &&
      (result?.code === "EVALUATION_UNAVAILABLE" || result?.code === "RPC_UNAVAILABLE");
    if (!transient || attempt === retries) break;
    await new Promise((resolve) => setTimeout(resolve, attempt * 2_000));
  }
  assert.equal(last.response.status, status, JSON.stringify(last.result));
  return last.result;
}

async function signAndFinalize(built) {
  const tx = Transaction.from(Buffer.from(built.transactionBase64, "base64"));
  tx.sign(operator);
  const signature = await connection.sendRawTransaction(tx.serialize(), { preflightCommitment: "confirmed" });
  const confirmed = await connection.confirmTransaction({
    signature, blockhash: built.recentBlockhash, lastValidBlockHeight: built.lastValidBlockHeight,
  }, "finalized");
  assert.equal(confirmed.value.err, null);
  return signature;
}

const slot = BigInt(await connection.getSlot());
const upgradeSo = process.env.RD_UPGRADE_SO;
const openingDelay = BigInt(process.env.RD_OPENING_DELAY_SLOTS || "20");
const windowSlots = BigInt(process.env.RD_WINDOW_SLOTS || (upgradeSo ? "80" : "8"));
const openingSlot = slot + openingDelay;
const endSlot = openingSlot + windowSlots;
const expectedVerdict = upgradeSo ? "YES" : "NO";
const marketId = process.env.RD_MARKET_ID || "1";
const signer = operator.publicKey.toBase58();
const built = await post("/api/markets/create-tx", {
  operator: signer, resolver: signer, targetProgram: args.target, targetProgramdata: args.programdata,
  marketId, startSlot: openingSlot.toString(), endSlot: endSlot.toString(),
});
const anchorSignature = await signAndFinalize(built);
console.log("Finalized create_market", anchorSignature);
const { rule } = built;
const pending = await post("/api/verify/evaluate", { rule, anchorSignature });
assert.equal(pending.evaluation.verdict, "PENDING");

const deadline = Date.now() + Number(process.env.RD_WAIT_DEADLINE_MS || "90000");
async function waitPast(target, commitment) {
  while (BigInt(await connection.getSlot(commitment)) <= target) {
    assert.ok(Date.now() < deadline, "Validator did not reach the expected slot");
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
}
function upgrade() {
  const httpsRpc = /^https:/i.test(args.rpc);
  const cliArgs = [
    "--url", args.rpc, "--keypair", args.operator, "--output", "json",
    "program", "deploy", "--program-id", args.target,
    "--upgrade-authority", args.operator,
  ];
  if (httpsRpc || process.env.RD_UPGRADE_USE_RPC === "1") cliArgs.push("--use-rpc");
  cliArgs.push(upgradeSo);
  const output = spawnSync("solana", cliArgs, {
    encoding: "utf8",
    timeout: Number(process.env.RD_UPGRADE_TIMEOUT_MS || (httpsRpc ? "420000" : "60000")),
  });
  if (output.error) throw output.error;
  if (output.status !== 0) {
    const reason = output.stderr.includes("sbpf_version required")
      ? "The validator rejected the upgrade ELF's SBPF version"
      : "Solana CLI could not finalize the upgrade";
    throw new Error(`${reason}: ${(output.stderr || output.stdout || "").slice(0, 400)}`);
  }
  return JSON.parse(output.stdout).signature;
}
let qualifyingUpgrade;
if (upgradeSo) {
  await waitPast(openingSlot, "confirmed");
  qualifyingUpgrade = upgrade();
  assert.ok(qualifyingUpgrade, "Upgrade output did not include a signature");
  console.log("In-window upgrade", qualifyingUpgrade);
}
await waitPast(endSlot, "finalized");
if (upgradeSo) {
  console.log("Late upgrade", upgrade());
  await waitPast(BigInt(await connection.getSlot("confirmed")), "finalized");
}
await post("/api/verify/evaluate", {
  rule: { ...rule, window: { ...rule.window, end_slot: (endSlot + 1n).toString() } }, anchorSignature,
}, 422);
const evaluated = await post("/api/verify/evaluate", { rule, anchorSignature });
assert.equal(evaluated.evaluation.verdict, expectedVerdict, JSON.stringify(evaluated.evaluation));
if (qualifyingUpgrade) {
  const response = await fetch(args.rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "getTransaction", params: [
        qualifyingUpgrade, { commitment: "finalized", encoding: "json", maxSupportedTransactionVersion: 0 },
      ],
    }),
  });
  const { result } = await response.json();
  assert.ok(result && result.meta.err === null);
  const fixture = {
    signature: qualifyingUpgrade, target: rule.target,
    result: {
      slot: result.slot, version: result.version,
      meta: { err: null, fee: result.meta.fee, innerInstructions: result.meta.innerInstructions },
      transaction: { signatures: result.transaction.signatures, message: {
        accountKeys: result.transaction.message.accountKeys,
        instructions: result.transaction.message.instructions,
      } },
    },
  };
  writeFileSync(process.env.RD_LOCAL_ARTIFACTS + "/upgrade-transaction.json", JSON.stringify(fixture, null, 2) + "\n");
  assert.ok(evaluated.evaluation.checks.some((check) =>
    check.reason === "UPGRADE_IN_WINDOW" && check.references.some((ref) => ref.value === qualifyingUpgrade)));
}
assert.equal(evaluated.market.settlement.status, "open");
const published = await Promise.all([
  post("/api/receipts", evaluated.envelope, 201),
  post("/api/receipts", evaluated.envelope, 201),
]);
assert.equal(published[0].digest, published[1].digest);
await post("/api/receipts", { ...evaluated.envelope, receipt_hash: "0".repeat(64) }, 422);
const receiptHash = published[0].digest;
const exported = await fetch(args.app + "/api/receipts/" + receiptHash);
assert.equal(exported.status, 200);
assert.deepEqual((await exported.json()).envelope, evaluated.envelope);

const settlement = await post("/api/markets/settle-tx", {
  resolver: signer, market: built.marketAddress, outcome: expectedVerdict, receiptHash,
});
const settlementSignature = await signAndFinalize(settlement);
console.log("Finalized settle", settlementSignature);
await post("/api/verify/evaluate", { rule, anchorSignature: settlementSignature }, 422);
const duplicate = await post("/api/markets/settle-tx", {
  resolver: signer, market: built.marketAddress, outcome: expectedVerdict, receiptHash,
}, 409);
assert.equal(duplicate.code, "ALREADY_SETTLED");
const rechecked = await post("/api/verify/evaluate", { rule, anchorSignature });
assert.equal(rechecked.evaluation.verdict, expectedVerdict);
assert.equal(rechecked.market.settlement.outcome, expectedVerdict);
assert.equal(rechecked.market.settlement.receipt_hash, receiptHash);
console.log("Published receipt", receiptHash);
execFileSync("pnpm", ["--filter", "@resolution-desk/web", "test:e2e", "live-receipt.spec.ts", "--output", process.env.RD_LOCAL_ARTIFACTS + "/chromium-receipt"], {
  env: { ...process.env, RD_LIVE_RECEIPT_PATH: published[0].path, RD_LIVE_RECEIPT_VERDICT: expectedVerdict }, stdio: "inherit",
});

if (process.env.RD_TEST_BROWSER_OPERATOR === "1") {
  execFileSync("pnpm", ["--filter", "@resolution-desk/web", "test:e2e", "operator-signing.spec.ts", "--output", process.env.RD_LOCAL_ARTIFACTS + "/chromium-operator"], {
    env: {
      ...process.env, RD_LIVE_RECEIPT_PATH: published[0].path, RD_TEST_SIGNER_PATH: args.operator,
      RD_TEST_RPC_URL: args.rpc, RD_TEST_TARGET: args.target, RD_TEST_PROGRAMDATA: args.programdata,
    },
    stdio: "inherit",
  });
}
