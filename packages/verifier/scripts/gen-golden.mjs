import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import canonicalize from "canonicalize";

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const ALPHABET_MAP = new Map([...ALPHABET].map((c, i) => [c, i]));

function encodeBase58(bytes) {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros += 1;
  const size = Math.ceil(((bytes.length - zeros) * Math.log(256)) / Math.log(58)) + 1;
  const buffer = new Uint8Array(size);
  for (let i = zeros; i < bytes.length; i += 1) {
    let carry = bytes[i];
    for (let j = size - 1; j >= 0; j -= 1) {
      carry += 256 * buffer[j];
      buffer[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
  }
  let start = 0;
  while (start < size && buffer[start] === 0) start += 1;
  let out = "1".repeat(zeros);
  for (let i = start; i < size; i += 1) out += ALPHABET[buffer[i]];
  return out;
}

function decodeBase58(value) {
  let zeros = 0;
  while (zeros < value.length && value[zeros] === "1") zeros += 1;
  const size = Math.ceil(((value.length - zeros) * Math.log(58)) / Math.log(256)) + 1;
  const buffer = new Uint8Array(size);
  for (let i = zeros; i < value.length; i += 1) {
    let carry = ALPHABET_MAP.get(value[i]);
    for (let j = size - 1; j >= 0; j -= 1) {
      carry += 58 * buffer[j];
      buffer[j] = carry & 0xff;
      carry >>= 8;
    }
  }
  let start = 0;
  while (start < size && buffer[start] === 0) start += 1;
  const out = new Uint8Array(zeros + (size - start));
  out.set(buffer.subarray(start), zeros);
  return out;
}

function bytesToHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashDomain(domain, value) {
  const payload = `${domain}\n${canonicalize(value)}`;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(payload),
  );
  return bytesToHex(new Uint8Array(digest));
}

const keys = Array.from({ length: 8 }, (_, i) => {
  const bytes = new Uint8Array(32);
  bytes[0] = 10 + i;
  bytes[31] = 200 + i;
  return encodeBase58(bytes);
});

for (const key of keys) {
  const round = encodeBase58(decodeBase58(key));
  if (round !== key || decodeBase58(key).length !== 32) {
    throw new Error(`key invalid ${key}`);
  }
}

const rule = {
  version: 1,
  market_type: "program_upgrade_in_window",
  market: {
    id: "1",
    operator: keys[0],
    resolver: keys[1],
    program_id: keys[2],
    address: keys[3],
  },
  network: {
    cluster: "local",
    genesis_hash: keys[4],
  },
  target: {
    program: keys[5],
    programdata: keys[6],
  },
  window: { start_slot: "100", end_slot: "200" },
  predicate: "loader_v3_successful_upgrade_v1",
  evidence_policy: "finalized_loader_v3_v1",
  fallback: { on_inconclusive: "manual_review" },
};

const ruleHash = await hashDomain("resolution-desk/rule/v1", rule);

const receiptCore = {
  version: 1,
  rule,
  rule_hash: ruleHash,
  anchor: {
    signature: "anchor-signature-fixture-v1",
    slot: "90",
  },
  evaluation: {
    finalized_context_slot: "210",
    verdict: "YES",
    checks: [
      {
        id: "qualifying_upgrade",
        status: "pass",
        reason: "UPGRADE_IN_WINDOW",
        references: [
          {
            kind: "transaction",
            value: "qualifying-upgrade-signature",
            slot: "150",
          },
        ],
      },
    ],
    coverage_gaps: [],
  },
  verifier_version: "1.0.0",
};

const receiptHash = await hashDomain("resolution-desk/receipt/v1", receiptCore);

const fixture = {
  keys,
  rule,
  rule_canonical_json: canonicalize(rule),
  rule_hash: ruleHash,
  receipt_core: receiptCore,
  receipt_canonical_json: canonicalize(receiptCore),
  receipt_hash: receiptHash,
};

const root = dirname(fileURLToPath(import.meta.url));
const outDir = join(root, "..", "fixtures");
mkdirSync(outDir, { recursive: true });
const out = join(outDir, "golden-v1.json");
writeFileSync(out, `${JSON.stringify(fixture, null, 2)}\n`);
console.log(out);
console.log(ruleHash);
console.log(receiptHash);
