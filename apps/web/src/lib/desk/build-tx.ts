import {
  Connection,
  PublicKey,
  Transaction,
  type TransactionInstruction,
} from "@solana/web3.js";

export type BuiltUnsignedTx = {
  transactionBase64: string;
  recentBlockhash: string;
  lastValidBlockHeight: number;
  feePayer: string;
};

export async function buildUnsignedTransaction(input: {
  connection: Connection;
  feePayer: PublicKey;
  instructions: TransactionInstruction[];
}): Promise<BuiltUnsignedTx> {
  const { blockhash, lastValidBlockHeight } =
    await input.connection.getLatestBlockhash("finalized");
  const tx = new Transaction({
    feePayer: input.feePayer,
    blockhash,
    lastValidBlockHeight,
  });
  tx.add(...input.instructions);
  const serialized = tx.serialize({
    requireAllSignatures: false,
    verifySignatures: false,
  });
  return {
    transactionBase64: Buffer.from(serialized).toString("base64"),
    recentBlockhash: blockhash,
    lastValidBlockHeight,
    feePayer: input.feePayer.toBase58(),
  };
}

export function connectionFromRpcUrl(rpcUrl: string): Connection {
  return new Connection(rpcUrl, {
    commitment: "confirmed",
    disableRetryOnRateLimit: true,
  });
}
