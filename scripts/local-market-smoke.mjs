#!/usr/bin/env node
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(resolve(here, "../apps/web/package.json"));
const {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} = require("@solana/web3.js");

const PROGRAM_ID = new PublicKey(
  "AAjg3DUSPvso2uZ9LHtau28U5PjgJuhDjdHfdrxWg8fp",
);

function disc(name) {
  return createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
}

function u64le(n) {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n));
  return b;
}

function hex32(hex) {
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("bad hex32");
  return Buffer.from(hex, "hex");
}

function marketPda(operator, marketId) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("market"), operator.toBytes(), u64le(marketId)],
    PROGRAM_ID,
  )[0];
}

function parseArgs(argv) {
  const out = {
    rpc: "http://127.0.0.1:8899",
    operator: `${homedir()}/.config/solana/id.json`,
    target: null,
    programdata: null,
    marketId: "1",
    ruleHash:
      "80cd06c8be883aee51b578b665d0eeef473fb6887e19aca50a02c682cdc06da0",
    receiptHash:
      "dfa8f235d1c04109db767f351101661b63ce994bc4e1eaca5fea6dba3db020dd",
    windowSlots: "8",
    genesis: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const val = argv[i + 1];
    if (!key?.startsWith("--")) continue;
    out[key.slice(2)] = val;
    i += 1;
  }
  return out;
}

function loadKeypair(path) {
  return Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(readFileSync(resolve(path), "utf8"))),
  );
}

async function waitForSlot(connection, target) {
  for (;;) {
    const slot = await connection.getSlot("finalized");
    if (BigInt(slot) > target) return slot;
    await new Promise((r) => setTimeout(r, 400));
  }
}

const args = parseArgs(process.argv.slice(2));
if (!args.target || !args.programdata) {
  console.error("Required: --target --programdata");
  process.exit(2);
}

const connection = new Connection(args.rpc, {
  commitment: "confirmed",
  confirmTransactionInitialTimeout: 60_000,
});
const operator = loadKeypair(args.operator);
const targetProgram = new PublicKey(args.target);
const targetProgramdata = new PublicKey(args.programdata);
const marketId = BigInt(args.marketId);
const market = marketPda(operator.publicKey, marketId);

const balance = await connection.getBalance(operator.publicKey, "confirmed");
if (balance <= 0) {
  throw new Error(
    `operator ${operator.publicKey.toBase58()} has balance ${balance} on ${args.rpc}`,
  );
}

const slot = BigInt(await connection.getSlot("finalized"));
const startSlot = slot + 20n;
const endSlot = startSlot + BigInt(args.windowSlots);
const capturedDeploySlot = slot;

console.log({
  rpc: args.rpc,
  operator: operator.publicKey.toBase58(),
  market: market.toBase58(),
  balance,
  slot: slot.toString(),
  startSlot: startSlot.toString(),
  endSlot: endSlot.toString(),
});

const createData = Buffer.concat([
  disc("create_market"),
  u64le(marketId),
  hex32(args.ruleHash),
  u64le(startSlot),
  u64le(endSlot),
  u64le(capturedDeploySlot),
]);

const createIx = new TransactionInstruction({
  programId: PROGRAM_ID,
  keys: [
    { pubkey: operator.publicKey, isSigner: true, isWritable: true },
    { pubkey: operator.publicKey, isSigner: false, isWritable: false },
    { pubkey: market, isSigner: false, isWritable: true },
    { pubkey: targetProgram, isSigner: false, isWritable: false },
    { pubkey: targetProgramdata, isSigner: false, isWritable: false },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ],
  data: createData,
});

const createTx = new Transaction().add(createIx);
createTx.feePayer = operator.publicKey;
const createSig = await sendAndConfirmTransaction(
  connection,
  createTx,
  [operator],
  { commitment: "confirmed" },
);
console.log("create_market", createSig);

console.log(`waiting for slot > ${endSlot}…`);
await waitForSlot(connection, endSlot);

const settleData = Buffer.concat([
  disc("settle"),
  Buffer.from([0]),
  hex32(args.receiptHash),
]);
const settleIx = new TransactionInstruction({
  programId: PROGRAM_ID,
  keys: [
    { pubkey: operator.publicKey, isSigner: true, isWritable: false },
    { pubkey: market, isSigner: false, isWritable: true },
  ],
  data: settleData,
});

const settleTx = new Transaction().add(settleIx);
settleTx.feePayer = operator.publicKey;
const settleSig = await sendAndConfirmTransaction(
  connection,
  settleTx,
  [operator],
  { commitment: "confirmed" },
);
console.log("settle", settleSig);

if (!args.genesis) {
  console.error("missing --genesis for evidence evaluation");
  process.exit(2);
}

const verifierPath = resolve(here, "../packages/verifier/dist/index.js");
const {
  collectAndEvaluateProgramUpgrade,
  parseRuleV1,
  parseGetAccountInfoResult,
  parseGetGenesisHashResult,
  parseGetSignaturesForAddressResult,
  parseGetSlotResult,
  parseGetTransactionResult,
  unwrapJsonRpcResult,
} = await import(verifierPath);

const operatorB58 = operator.publicKey.toBase58();
const rule = parseRuleV1({
  version: 1,
  market_type: "program_upgrade_in_window",
  market: {
    id: args.marketId,
    operator: operatorB58,
    resolver: operatorB58,
    program_id: PROGRAM_ID.toBase58(),
    address: market.toBase58(),
  },
  network: { cluster: "local", genesis_hash: args.genesis },
  target: { program: args.target, programdata: args.programdata },
  window: {
    start_slot: startSlot.toString(),
    end_slot: endSlot.toString(),
  },
  predicate: "loader_v3_successful_upgrade_v1",
  evidence_policy: "finalized_loader_v3_v1",
  fallback: { on_inconclusive: "manual_review" },
});

let rpcId = 1;
async function rpcCall(method, params) {
  const res = await fetch(args.rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: rpcId++, method, params }),
  });
  return unwrapJsonRpcResult(await res.json());
}

const reader = {
  getGenesisHash: async () =>
    parseGetGenesisHashResult(await rpcCall("getGenesisHash", [])),
  getSlot: async (commitment = "finalized") =>
    parseGetSlotResult(await rpcCall("getSlot", [{ commitment }])),
  getAccountInfo: async (address, commitment = "finalized") =>
    parseGetAccountInfoResult(
      await rpcCall("getAccountInfo", [
        address,
        { encoding: "base64", commitment },
      ]),
    ),
  getSignaturesForAddress: async (address, options = {}) =>
    parseGetSignaturesForAddressResult(
      await rpcCall("getSignaturesForAddress", [
        address,
        {
          commitment: options.commitment ?? "finalized",
          limit: options.limit ?? 100,
          ...(options.before ? { before: options.before } : {}),
        },
      ]),
    ),
  getTransaction: async (signature, options = {}) =>
    parseGetTransactionResult(
      await rpcCall("getTransaction", [
        signature,
        {
          encoding: "json",
          commitment: options.commitment ?? "finalized",
          maxSupportedTransactionVersion:
            options.maxSupportedTransactionVersion ?? 0,
        },
      ]),
    ),
};

const evaluation = await collectAndEvaluateProgramUpgrade({
  rpc: reader,
  rule,
  expectedGenesisHash: args.genesis,
  anchorPreWindow: true,
});

console.log(
  JSON.stringify(
    {
      verdict: evaluation.verdict,
      checks: evaluation.checks.map((c) => ({
        id: c.id,
        status: c.status,
        reason: c.reason,
      })),
    },
    null,
    2,
  ),
);

// Genesis-loaded target keeps deploy slot 0 (≤ S) → state-backed NO (DEMO-05 shape).
// DEMO-01 Upgrade-ix path stays open until runtime deploy/SBPF pairing works.
if (evaluation.verdict !== "NO") {
  console.error(`expected NO (unchanged target), got ${evaluation.verdict}`);
  process.exit(1);
}

console.log("OK");
