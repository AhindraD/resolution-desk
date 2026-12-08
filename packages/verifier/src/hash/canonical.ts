import canonicalize from "canonicalize";

import { bytesToHex } from "../encoding/hex.js";

export const RULE_HASH_DOMAIN = "resolution-desk/rule/v1" as const;
export const RECEIPT_HASH_DOMAIN = "resolution-desk/receipt/v1" as const;

export type HashDomain =
  | typeof RULE_HASH_DOMAIN
  | typeof RECEIPT_HASH_DOMAIN;

function getSubtleCrypto(): {
  digest(
    algorithm: AlgorithmIdentifier,
    data: BufferSource,
  ): Promise<ArrayBuffer>;
} {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("Web Crypto SubtleCrypto is unavailable");
  }
  return subtle;
}

export function canonicalJson(value: unknown): string {
  const encoded = canonicalize(value);
  if (typeof encoded !== "string") {
    throw new Error("canonicalize returned no JSON string");
  }
  return encoded;
}

export function domainSeparatedBytes(
  domain: HashDomain,
  value: unknown,
): Uint8Array {
  const payload = `${domain}\n${canonicalJson(value)}`;
  return new TextEncoder().encode(payload);
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await getSubtleCrypto().digest(
    "SHA-256",
    bytes as BufferSource,
  );
  return bytesToHex(new Uint8Array(digest));
}

export async function hashDomainSeparated(
  domain: HashDomain,
  value: unknown,
): Promise<string> {
  return sha256Hex(domainSeparatedBytes(domain, value));
}

export async function hashRule(rule: unknown): Promise<string> {
  return hashDomainSeparated(RULE_HASH_DOMAIN, rule);
}

export async function hashReceiptCore(receiptCore: unknown): Promise<string> {
  return hashDomainSeparated(RECEIPT_HASH_DOMAIN, receiptCore);
}
