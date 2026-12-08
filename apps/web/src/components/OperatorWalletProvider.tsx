"use client";

import { WalletAdapterNetwork } from "@solana/wallet-adapter-base";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { clusterApiUrl } from "@solana/web3.js";
import { useMemo, type ReactNode } from "react";

import "@solana/wallet-adapter-react-ui/styles.css";

function resolveEndpoint(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim();
  if (fromEnv) {
    return fromEnv;
  }
  const cluster = process.env.NEXT_PUBLIC_SOLANA_CLUSTER?.trim() ?? "devnet";
  if (cluster === "local" || cluster === "localnet") {
    return "http://127.0.0.1:8899";
  }
  if (cluster === "mainnet-beta") {
    return clusterApiUrl(WalletAdapterNetwork.Mainnet);
  }
  if (cluster === "testnet") {
    return clusterApiUrl(WalletAdapterNetwork.Testnet);
  }
  return clusterApiUrl(WalletAdapterNetwork.Devnet);
}

export function OperatorWalletProvider({ children }: { children: ReactNode }) {
  const endpoint = useMemo(() => resolveEndpoint(), []);
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    [],
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect={false}>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
