import {
  decodeBase58,
  bytesToBase64,
  hashRule,
  type RuleV1,
  type SolanaRpcReader,
} from "@resolution-desk/verifier";
import { PublicKey, SystemProgram } from "@solana/web3.js";

import { decodeMarketAccount } from "./market-account";
import {
  deriveMarketPda,
  encodeCreateMarketData,
  hexToBytes32,
  RESOLUTION_DESK_PROGRAM_ID,
} from "./program";

export class InvalidAnchorError extends Error {}

export async function verifyMarketAnchor(input: {
  rpc: SolanaRpcReader;
  rule: RuleV1;
  signature: string;
  cluster: string;
  genesisHash: string;
}) {
  const { rpc, rule, signature, cluster, genesisHash } = input;
  const programId = RESOLUTION_DESK_PROGRAM_ID.toBase58();
  if (rule.market.program_id !== programId || rule.network.cluster !== cluster ||
      rule.network.genesis_hash !== genesisHash) {
    throw new InvalidAnchorError("Rule does not identify the configured program and cluster");
  }
  if (await rpc.getGenesisHash() !== genesisHash) {
    throw new InvalidAnchorError("RPC genesis hash differs from the rule");
  }

  const operator = new PublicKey(rule.market.operator);
  const [address, bump] = deriveMarketPda(operator, BigInt(rule.market.id));
  if (address.toBase58() !== rule.market.address) {
    throw new InvalidAnchorError("Rule market address does not match the derived PDA");
  }
  const account = await rpc.getAccountInfo(rule.market.address, "finalized");
  if (!account.value) throw new Error("Finalized market account is unavailable");
  if (account.value.owner !== programId || account.value.executable) {
    throw new InvalidAnchorError("Invalid Market account owner or flags");
  }

  let market;
  try {
    market = decodeMarketAccount(account.value.data);
  } catch {
    throw new InvalidAnchorError("Invalid Market account data");
  }
  const ruleHash = await hashRule(rule);
  if (market.bump !== bump || market.marketId.toString() !== rule.market.id ||
      market.operator !== rule.market.operator || market.resolver !== rule.market.resolver ||
      market.ruleHash !== ruleHash || market.targetProgram !== rule.target.program ||
      market.targetProgramdata !== rule.target.programdata ||
      market.startSlot.toString() !== rule.window.start_slot ||
      market.endSlot.toString() !== rule.window.end_slot ||
      market.creationSlot >= market.startSlot || market.capturedDeploySlot > market.creationSlot) {
    throw new InvalidAnchorError("Finalized Market fields do not agree with the committed rule");
  }
  if (account.contextSlot < market.creationSlot) throw new Error("Stale Market snapshot");

  let signatureLength = 0;
  try {
    signatureLength = decodeBase58(signature).length;
  } catch {
    throw new InvalidAnchorError("Invalid creation signature");
  }
  if (signatureLength !== 64) throw new InvalidAnchorError("Invalid creation signature");
  const tx = await rpc.getTransaction(signature, { commitment: "finalized" });
  if (!tx || !tx.meta) throw new Error("Finalized creation transaction is unavailable");
  const keys = tx.meta.accountKeys;
  const expectedAccounts = [
    market.operator, market.resolver, rule.market.address, market.targetProgram,
    market.targetProgramdata, SystemProgram.programId.toBase58(),
  ];
  const expectedData = bytesToBase64(encodeCreateMarketData({
    marketId: market.marketId,
    ruleHash: hexToBytes32(ruleHash),
    startSlot: market.startSlot,
    endSlot: market.endSlot,
    capturedDeploySlot: market.capturedDeploySlot,
  }));
  const matches = tx.message.instructions.some((ix) =>
    keys[ix.programIdIndex] === programId &&
    ix.accounts.length === expectedAccounts.length &&
    ix.accounts.every((index, i) => keys[index] === expectedAccounts[i]) &&
    expectedData === ix.data,
  );
  if (tx.meta.err !== null || (tx.version !== "legacy" && tx.version !== 0) ||
      tx.signatures?.[0] !== signature || tx.slot !== market.creationSlot || !matches) {
    throw new InvalidAnchorError("Creation transaction does not match the finalized Market");
  }
  return { market, ruleHash, anchor: { signature, slot: market.creationSlot.toString() } };
}
