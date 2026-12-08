import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";
import { Connection, Keypair, Transaction } from "@solana/web3.js";

const signerPath = process.env.RD_TEST_SIGNER_PATH;
test.skip(!signerPath, "Run the opt-in local operator wallet smoke");

test("visitor distinguishes pending, outcome mismatch, and receipt digest mismatch", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const signer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(signerPath!, "utf8"))));
  const rpc = new Connection(process.env.RD_TEST_RPC_URL!, "finalized");
  let signatures = 0;

  // Only signatures and the public key cross into Chromium.
  await page.exposeFunction("signTestTransaction", (bytes: number[]) => {
    const tx = Transaction.from(Uint8Array.from(bytes));
    tx.partialSign(signer);
    signatures += 1;
    return [...tx.signature!];
  });
  await page.addInitScript((publicKey) => {
    Object.assign(window, {
      phantom: {
        solana: {
          isPhantom: true,
          isConnected: true,
          publicKey: { toBytes: () => Uint8Array.from(publicKey) },
          on: () => undefined,
          async signTransaction(transaction: Transaction) {
            const bridge = window as unknown as {
              signTestTransaction(bytes: number[]): Promise<number[]>;
            };
            const bytes = [...transaction.serialize({ requireAllSignatures: false, verifySignatures: false })];
            const signature = await bridge.signTestTransaction(bytes);
            transaction.addSignature(transaction.feePayer!, Uint8Array.from(signature) as Buffer);
            return transaction;
          },
        },
      },
    });
  }, [...signer.publicKey.toBytes()]);

  await page.goto("/operator");
  await page.getByRole("button", { name: "Select Wallet" }).click();
  await page.getByRole("button", { name: /phantom/i }).click();
  await page.getByRole("button", { name: /connect$/i }).click();
  await expect(page.getByText(signer.publicKey.toBase58(), { exact: true })).toBeVisible();
  await page.getByLabel("Target program", { exact: true }).fill(process.env.RD_TEST_TARGET!);
  await page.getByLabel("Target ProgramData", { exact: true }).fill(process.env.RD_TEST_PROGRAMDATA!);
  await page.getByLabel("Market id").fill("2");
  const opening = await rpc.getSlot("processed") + 20;
  const cutoff = opening + 8;
  await page.getByLabel("Opening slot S").fill(String(opening));
  await page.getByLabel("Cutoff C").fill(String(cutoff));
  await page.getByRole("button", { name: "Build & sign create_market" }).click();
  await expect(page.getByText(/Created · sig/)).toBeVisible({ timeout: 35_000 });
  await expect.poll(() => rpc.getSlot("finalized"), { timeout: 35_000 }).toBeGreaterThan(cutoff);

  await page.getByRole("button", { name: "Evaluate against RPC" }).click();
  await page.getByRole("button", { name: "Publish live receipt" }).click();
  const link = page.getByRole("link", { name: /^\/r\/[a-f0-9]{64}$/ });
  await expect(link).toBeVisible();
  const path = await link.getAttribute("href");
  const visitor = await browser.newContext();
  try {
    const receipt = await visitor.newPage();
    await receipt.goto(new URL(path!, page.url()).toString());
    await receipt.getByRole("button", { name: "Recheck finalized evidence" }).click();
    const comparison = receipt.getByRole("region", { name: "Finalized evidence and settlement" });
    await expect(comparison.getByRole("status").filter({ hasText: /^PENDING$/ })).toBeVisible();
    await expect(comparison.getByText("Unsettled", { exact: true })).toBeVisible();
    await expect(comparison.getByText(/NO at finalized slot/)).toBeVisible();

    await page.getByRole("button", { name: "Settle YES", exact: true }).click();
    await page.getByRole("button", { name: "Build & sign settle" }).click();
    await expect(page.getByText(/Settled · sig/)).toBeVisible({ timeout: 35_000 });
    expect(signatures).toBe(2);

    await receipt.getByRole("button", { name: "Recheck finalized evidence" }).click();
    await expect(comparison.getByRole("status").filter({ hasText: /^MISMATCH$/ })).toBeVisible();
    await expect(comparison.getByRole("status").filter({ hasText: /^YES$/ })).toBeVisible();
    await expect(comparison.getByText("receipt digest MATCH", { exact: true })).toBeVisible();
    await expect(comparison.getByText(/NO at finalized slot/)).toBeVisible();
    await expect(receipt).toHaveURL(new URL(path!, page.url()).toString());

    // A later evaluation produces a new valid receipt for the same market.
    const firstDigest = path!.slice("/r/".length);
    const firstExportUrl = new URL("/api/receipts/" + firstDigest, page.url()).toString();
    const firstExport = await page.request.get(firstExportUrl);
    expect(firstExport.ok()).toBe(true);
    const original = await firstExport.json();
    await page.getByRole("button", { name: "Evaluate against RPC" }).click();
    await page.getByRole("button", { name: "Publish live receipt" }).click();
    await expect(link).toHaveAttribute("href", new RegExp("^/r/(?!" + firstDigest + "$)[a-f0-9]{64}$"));
    const nextPath = (await link.getAttribute("href"))!;
    const nextDigest = nextPath.slice("/r/".length);
    const secondExport = await page.request.get(new URL("/api/receipts/" + nextDigest, page.url()).toString());
    expect(secondExport.ok()).toBe(true);
    const alternate = await secondExport.json();
    expect(alternate.envelope.receipt_core.rule_hash).toBe(original.envelope.receipt_core.rule_hash);
    expect(alternate.envelope.receipt_core.evaluation.verdict).toBe("NO");

    await receipt.goto(new URL(nextPath, page.url()).toString());
    await receipt.getByRole("button", { name: "Recheck finalized evidence" }).click();
    await expect(comparison.getByRole("status").filter({ hasText: /^UNVERIFIABLE$/ })).toBeVisible();
    await expect(comparison.getByText("receipt digest MISMATCH", { exact: true })).toBeVisible();
    await expect(comparison.getByText(firstDigest, { exact: true })).toBeVisible();
    await expect(comparison.getByText(/NO at finalized slot/)).toBeVisible();
    expect(signatures).toBe(2);

    const originalAgain = await page.request.get(firstExportUrl);
    expect(await originalAgain.json()).toEqual(original);
  } finally {
    await visitor.close();
  }
});
