#!/usr/bin/env node
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { homedir } from "node:os";

const require = createRequire(
  resolve(dirname(fileURLToPath(import.meta.url)), "../apps/web/package.json"),
);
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
    "upgrade-so": null,
    genesis: null,
    marketId: "1",
    ruleHash:
      "80cd06c8be883aee51b578b665d0eeef473fb6887e19aca50a02c682cdc06da0",
    receiptHash:
      "dfa8f235d1c04109db767f351101661b63ce994bc4e1eaca5fea6dba3db020dd",
    windowSlots: "12",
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
    const slot = BigInt(await connection.getSlot("confirmed"));
    if (slot > target) return slot;
    await new Promise((r) => setTimeout(r, 350));
  }
}

const args = parseArgs(process.argv.slice(2));
for (const key of ["target", "programdata", "upgrade-so", "genesis"]) {
  if (!args[key]) {
    console.error(`missing --${key}`);
    process.exit(2);
  }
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
if (balance <= 0) throw new Error(`operator balance ${balance}`);

const slot = BigInt(await connection.getSlot("confirmed"));
const startSlot = slot + 8n;
const endSlot = startSlot + BigInt(args.windowSlots);
const capturedDeploySlot = slot;

console.log({
  operator: operator.publicKey.toBase58(),
  market: market.toBase58(),
  slot: slot.toString(),
  startSlot: startSlot.toString(),
  endSlot: endSlot.toString(),
});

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
  data: Buffer.concat([
    disc("create_market"),
    u64le(marketId),
    hex32(args.ruleHash),
    u64le(startSlot),
    u64le(endSlot),
    u64le(capturedDeploySlot),
  ]),
});
const createTx = new Transaction().add(createIx);
createTx.feePayer = operator.publicKey;
const createSig = await sendAndConfirmTransaction(connection, createTx, [
  operator,
]);
console.log("create_market", createSig);

console.log(`waiting for opening slot > ${startSlot}…`);
await waitForSlot(connection, startSlot);

console.log("upgrading target in window…");
const upgrade = spawnSync(
  "solana",
  [
    "--url",
    args.rpc,
    "program",
    "deploy",
    "--program-id",
    args.target,
    "--keypair",
    args.operator,
    "--upgrade-authority",
    args.operator,
    args["upgrade-so"],
  ],
  { encoding: "utf8" },
);
if (upgrade.status !== 0) {
  console.error(upgrade.stderr || upgrade.stdout);
  process.exit(upgrade.status ?? 1);
}
const upgradeSigMatch = (upgrade.stdout || "").match(
  /Signature:\s*([1-9A-HJ-NP-Za-km-z]+)/,
);
console.log("upgrade", upgradeSigMatch?.[1] ?? "ok");

console.log(`waiting for cutoff slot > ${endSlot}…`);
await waitForSlot(connection, endSlot);

const settleTx = new Transaction().add(
  new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: operator.publicKey, isSigner: true, isWritable: false },
      { pubkey: market, isSigner: false, isWritable: true },
    ],
    data: Buffer.concat([
      disc("settle"),
      Buffer.from([0]),
      hex32(args.receiptHash),
    ]),
  }),
);
settleTx.feePayer = operator.publicKey;
const settleSig = await sendAndConfirmTransaction(connection, settleTx, [
  operator,
]);
console.log("settle", settleSig);

// Dynamic import of built verifier + reader via tsx-less path: use compiled dist.
const verifierPath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../packages/verifier/dist/index.js",
);
const { collectAndEvaluateProgramUpgrade, parseRuleV1 } = await import(
  verifierPath
);

// Build a minimal rule matching this rehearsal.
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
  target: {
    program: args.target,
    programdata: args.programdata,
  },
  window: {
    start_slot: startSlot.toString(),
    end_slot: endSlot.toString(),
  },
  predicate: "loader_v3_successful_upgrade_v1",
  evidence_policy: "finalized_loader_v3_v1",
  fallback: { on_inconclusive: "manual_review" },
});

const {
  parseGetAccountInfoResult,
  parseGetGenesisHashResult,
  parseGetSignaturesForAddressResult,
  parseGetSlotResult,
  parseGetTransactionResult,
  unwrapJsonRpcResult,
} = await import(verifierPath);

let rpcId = 1;
async function rpcCall(method, params) {
  const res = await fetch(args.rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: rpcId++,
      method,
      params,
    }),
  });
  const json = await res.json();
  return unwrapJsonRpcResult(json);
}

const reader = {
  async getGenesisHash() {
    return parseGetGenesisHashResult(await rpcCall("getGenesisHash", []));
  },
  async getSlot(commitment = "finalized") {
    return parseGetSlotResult(await rpcCall("getSlot", [{ commitment }]));
  },
  async getAccountInfo(address, commitment = "finalized") {
    return parseGetAccountInfoResult(
      await rpcCall("getAccountInfo", [
        address,
        { encoding: "base64", commitment },
      ]),
    );
  },
  async getSignaturesForAddress(address, options = {}) {
    return parseGetSignaturesForAddressResult(
      await rpcCall("getSignaturesForAddress", [
        address,
        {
          commitment: options.commitment ?? "finalized",
          limit: options.limit ?? 100,
          ...(options.before ? { before: options.before } : {}),
        },
      ]),
    );
  },
  async getTransaction(signature, options = {}) {
    return parseGetTransactionResult(
      await rpcCall("getTransaction", [
        signature,
        {
          encoding: "json",
          commitment: options.commitment ?? "finalized",
          maxSupportedTransactionVersion:
            options.maxSupportedTransactionVersion ?? 0,
        },
      ]),
    );
  },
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
      qualifying: evaluation.qualifyingUpgrades.map((u) => ({
        signature: u.signature,
        slot: u.slot.toString(),
      })),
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

if (evaluation.verdict !== "YES") {
  console.error(`expected YES, got ${evaluation.verdict}`);
  process.exit(1);
}

console.log("OK");
