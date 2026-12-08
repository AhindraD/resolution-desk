export type RpcConfig =
  | {
      ok: true;
      rpcUrl: string;
      cluster: string;
      genesisHash: string;
    }
  | {
      ok: false;
      error: string;
      code: "RPC_NOT_CONFIGURED";
    };

export type RpcEnv = {
  readonly [key: string]: string | undefined;
};

export function readRpcConfig(env: RpcEnv = process.env): RpcConfig {
  const rpcUrl = env["SOLANA_RPC_URL"]?.trim() ?? "";
  const cluster = env["SOLANA_CLUSTER"]?.trim() ?? "";
  const genesisHash = env["SOLANA_GENESIS_HASH"]?.trim() ?? "";

  if (!rpcUrl || !cluster || !genesisHash) {
    return {
      ok: false,
      code: "RPC_NOT_CONFIGURED",
      error:
        "Solana RPC is not configured. Set SOLANA_RPC_URL, SOLANA_CLUSTER, and SOLANA_GENESIS_HASH. See .env.example.",
    };
  }

  return {
    ok: true,
    rpcUrl,
    cluster,
    genesisHash,
  };
}
