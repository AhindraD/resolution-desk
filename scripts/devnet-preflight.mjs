const publicDevnet = "https://api.devnet.solana.com";
const deskProgram = "AAjg3DUSPvso2uZ9LHtau28U5PjgJuhDjdHfdrxWg8fp";
const loaderV3 = "BPFLoaderUpgradeab1e11111111111111111111111";
const archiveAge = 1_000_000;

async function rpc(endpoint, method, params = []) {
  if (new URL(endpoint).protocol !== "https:") throw new Error(`${method}: HTTPS is required`);
  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(15_000),
      redirect: "error",
    });
  } catch {
    throw new Error(`${method}: RPC request failed or timed out`);
  }
  if (!response.ok) throw new Error(`${method}: HTTP ${response.status}`);
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error(`${method}: invalid JSON response`);
  }
  if (body.error || !Object.hasOwn(body, "result")) {
    throw new Error(`${method}: RPC did not return a result`);
  }
  return body.result;
}

async function probeArchive(archive, finalizedSlot) {
  const slot = finalizedSlot - archiveAge;
  if (slot <= 0) throw new Error("Finalized slot is too low for the history probe");
  const blocks = await rpc(archive, "getBlocks", [slot, slot + 20, { commitment: "finalized" }]);
  const blockSlot = blocks[0];
  if (blockSlot === undefined) throw new Error(`No finalized blocks returned for slots ${slot}–${slot + 20}`);
  const block = await rpc(archive, "getBlock", [blockSlot, {
    commitment: "finalized", transactionDetails: "signatures", rewards: false, maxSupportedTransactionVersion: 0,
  }]);
  const signature = block?.signatures?.[0];
  if (!signature) throw new Error(`No transaction signature returned for finalized block ${blockSlot}`);
  const tx = await rpc(archive, "getTransaction", [signature, {
    commitment: "finalized", encoding: "json", maxSupportedTransactionVersion: 0,
  }]);
  if (tx?.slot !== blockSlot || tx.transaction?.signatures?.[0] !== signature || !tx.meta) {
    throw new Error(`Missing or inconsistent transaction body for slot ${blockSlot}`);
  }
  console.log(`PASS archive sample: slot ${blockSlot}, signature ${signature}`);
}

async function main() {
  if (process.env.SOLANA_CLUSTER && process.env.SOLANA_CLUSTER !== "devnet") {
    throw new Error("Set SOLANA_CLUSTER=devnet for the read-only devnet preflight");
  }
  const primary = process.env.SOLANA_RPC_URL || publicDevnet;
  const archive = process.env.SOLANA_ARCHIVE_RPC_URL || primary;
  const devnetGenesis = await rpc(publicDevnet, "getGenesisHash");
  const primaryGenesis = primary === publicDevnet ? devnetGenesis : await rpc(primary, "getGenesisHash");
  const archiveGenesis = archive === primary ? primaryGenesis : await rpc(archive, "getGenesisHash");
  if (
    typeof devnetGenesis !== "string" || primaryGenesis !== devnetGenesis ||
    archiveGenesis !== devnetGenesis ||
    (process.env.SOLANA_GENESIS_HASH && process.env.SOLANA_GENESIS_HASH !== devnetGenesis)
  ) {
    throw new Error("RPC genesis hashes do not agree with public devnet");
  }
  console.log(`PASS devnet genesis: ${devnetGenesis}`);
  const finalizedSlot = await rpc(primary, "getSlot", [{ commitment: "finalized" }]);
  if (!Number.isSafeInteger(finalizedSlot)) throw new Error("RPC did not return a safe finalized slot");
  console.log(`PASS finalized slot: ${finalizedSlot}`);

  const program = await rpc(primary, "getAccountInfo", [deskProgram, {
    commitment: "finalized", encoding: "base64", dataSlice: { offset: 0, length: 0 },
  }]);
  if (!program.value?.executable || program.value.owner !== loaderV3) {
    console.error(`BLOCKED: executable Loader-v3 Resolution Desk program ${deskProgram} is unavailable on devnet`);
    process.exitCode = 1;
  } else {
    console.log(`PASS executable Resolution Desk program: ${deskProgram}`);
  }

  await probeArchive(archive, finalizedSlot);
}

main().catch((error) => {
  console.error(`FAIL devnet preflight: ${error.message}`);
  process.exitCode = 1;
});
