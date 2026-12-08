import { z } from "zod";

import { isSolanaAddress } from "../encoding/base58.js";
import { isSha256Hex } from "../encoding/hex.js";
import { isCanonicalU64String, parseU64String } from "../encoding/u64.js";

export const u64StringSchema = z
  .string()
  .refine(isCanonicalU64String, {
    message: "u64 must be an unsigned decimal string without leading zeros",
  })
  .transform((value) => parseU64String(value));

export const u64StringKeepSchema = z.string().refine(isCanonicalU64String, {
  message: "u64 must be an unsigned decimal string without leading zeros",
});

export const solanaAddressSchema = z.string().refine(isSolanaAddress, {
  message: "must be a canonical base58 Solana address (32 bytes)",
});

export const sha256HexSchema = z.string().refine(isSha256Hex, {
  message: "must be lowercase 64-character sha256 hex",
});

export const clusterSchema = z.enum(["local", "devnet", "mainnet-beta", "testnet"]);
