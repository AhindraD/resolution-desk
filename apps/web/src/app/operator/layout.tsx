import type { ReactNode } from "react";

import { OperatorWalletProvider } from "@/components/OperatorWalletProvider";

export default function OperatorLayout({ children }: { children: ReactNode }) {
  return <OperatorWalletProvider>{children}</OperatorWalletProvider>;
}
