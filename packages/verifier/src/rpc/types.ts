export type Commitment = "processed" | "confirmed" | "finalized";

export type RpcAccountData = {
  data: Uint8Array;
  owner: string;
  executable: boolean;
  lamports: bigint;
};

export type RpcAccountInfo = {
  contextSlot: bigint;
  value: RpcAccountData | null;
};

export type RpcSignatureInfo = {
  signature: string;
  slot: bigint;
  err: unknown | null;
  blockTime: number | null;
};

export type RpcTransactionMeta = {
  err: unknown | null;
  fee: bigint;
  /** Resolved account keys for this transaction, including loaded addresses when present. */
  accountKeys: string[];
  logMessages: string[] | null;
  innerInstructions: Array<{
    index: number;
    instructions: Array<{
      programIdIndex: number;
      accounts: number[];
      data: string;
      stackHeight?: number | null;
    }>;
  }> | null;
};

export type RpcTransactionInstruction = {
  programIdIndex: number;
  accounts: number[];
  data: string;
};

export type RpcTransaction = {
  slot: bigint;
  blockTime: number | null;
  version: "legacy" | number;
  signatures?: string[];
  meta: RpcTransactionMeta | null;
  message: {
    accountKeys: string[];
    instructions: RpcTransactionInstruction[];
  };
};

export type SolanaRpcReader = {
  getGenesisHash(): Promise<string>;
  getSlot(commitment?: Commitment): Promise<bigint>;
  getAccountInfo(
    address: string,
    commitment?: Commitment,
  ): Promise<RpcAccountInfo>;
  getSignaturesForAddress(
    address: string,
    options?: {
      limit?: number;
      before?: string;
      until?: string;
      commitment?: Commitment;
    },
  ): Promise<RpcSignatureInfo[]>;
  getTransaction(
    signature: string,
    options?: {
      commitment?: Commitment;
      maxSupportedTransactionVersion?: number;
    },
  ): Promise<RpcTransaction | null>;
};

export type RpcFailureKind =
  | "timeout"
  | "rate_limit"
  | "unavailable"
  | "invalid_response"
  | "unsupported";

export class RpcReaderError extends Error {
  readonly kind: RpcFailureKind;
  readonly retryable: boolean;

  constructor(kind: RpcFailureKind, message: string, retryable: boolean) {
    super(message);
    this.name = "RpcReaderError";
    this.kind = kind;
    this.retryable = retryable;
  }
}
