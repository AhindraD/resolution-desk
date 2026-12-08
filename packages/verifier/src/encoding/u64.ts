const U64_MAX = (1n << 64n) - 1n;

export function isCanonicalU64String(value: string): boolean {
  if (!/^(0|[1-9][0-9]*)$/.test(value)) {
    return false;
  }
  try {
    const parsed = BigInt(value);
    return parsed >= 0n && parsed <= U64_MAX;
  } catch {
    return false;
  }
}

export function parseU64String(value: string): bigint {
  if (!isCanonicalU64String(value)) {
    throw new Error(`unsafe or non-canonical u64 string: ${value}`);
  }
  return BigInt(value);
}

export function u64ToCanonicalString(value: bigint): string {
  if (value < 0n || value > U64_MAX) {
    throw new Error("u64 out of range");
  }
  return value.toString(10);
}
