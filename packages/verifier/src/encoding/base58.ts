const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const ALPHABET_MAP = new Map(
  [...ALPHABET].map((char, index) => [char, index] as const),
);

export function isBase58Charset(value: string): boolean {
  if (value.length === 0) {
    return false;
  }
  for (const char of value) {
    if (!ALPHABET_MAP.has(char)) {
      return false;
    }
  }
  return true;
}

export function decodeBase58(value: string): Uint8Array {
  if (!isBase58Charset(value)) {
    throw new Error("invalid base58 charset");
  }

  let zeros = 0;
  while (zeros < value.length && value[zeros] === "1") {
    zeros += 1;
  }

  const size = Math.ceil(((value.length - zeros) * Math.log(58)) / Math.log(256)) + 1;
  const buffer = new Uint8Array(size);

  for (let i = zeros; i < value.length; i += 1) {
    let carry = ALPHABET_MAP.get(value[i]!)!;
    for (let j = size - 1; j >= 0; j -= 1) {
      carry += 58 * buffer[j]!;
      buffer[j] = carry & 0xff;
      carry >>= 8;
    }
    if (carry !== 0) {
      throw new Error("base58 decode overflow");
    }
  }

  let start = 0;
  while (start < size && buffer[start] === 0) {
    start += 1;
  }

  const out = new Uint8Array(zeros + (size - start));
  out.fill(0, 0, zeros);
  out.set(buffer.subarray(start), zeros);
  return out;
}

export function encodeBase58(bytes: Uint8Array): string {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) {
    zeros += 1;
  }

  const size = Math.ceil(((bytes.length - zeros) * Math.log(256)) / Math.log(58)) + 1;
  const buffer = new Uint8Array(size);

  for (let i = zeros; i < bytes.length; i += 1) {
    let carry = bytes[i]!;
    for (let j = size - 1; j >= 0; j -= 1) {
      carry += 256 * buffer[j]!;
      buffer[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    if (carry !== 0) {
      throw new Error("base58 encode overflow");
    }
  }

  let start = 0;
  while (start < size && buffer[start] === 0) {
    start += 1;
  }

  let out = "1".repeat(zeros);
  for (let i = start; i < size; i += 1) {
    out += ALPHABET[buffer[i]!]!;
  }
  return out;
}

export function isSolanaAddress(value: string): boolean {
  try {
    return decodeBase58(value).length === 32;
  } catch {
    return false;
  }
}
