import { expect, test } from "@playwright/test";

const receiptPath = process.env.RD_LIVE_RECEIPT_PATH;
test.skip(!receiptPath, "Run with the disposable validator smoke");

test("wallet-free visitor retries and rechecks finalized settlement", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    // Chromium reports the deliberately simulated 503 as a resource error.
    if (message.type() === "error" && !message.text().includes("503")) errors.push(message.text());
  });
  await page.goto(receiptPath!);
  await expect(page.getByRole("heading", { name: "Settlement receipt" })).toBeVisible();
  await expect(page.getByText(/connect wallet/i)).toHaveCount(0);

  await page.route("**/api/verify/evaluate", async (route) => {
    await route.fulfill({ status: 503, json: { ok: false, error: "Simulated RPC unavailable" } });
  }, { times: 1 });
  const recheck = page.getByRole("button", { name: "Recheck finalized evidence" });
  await recheck.focus();
  await expect(recheck).toBeFocused();
  await recheck.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Simulated RPC unavailable" })).toBeVisible();
  await page.getByRole("button", { name: "Retry verification" }).click();
  const recheckTimeout = Number(process.env.RD_LIVE_RECHECK_TIMEOUT_MS || "60000");
  await expect(
    page.getByText(new RegExp(`${process.env.RD_LIVE_RECEIPT_VERDICT ?? "NO"} at finalized slot`)),
  ).toBeVisible({ timeout: recheckTimeout });
  await expect(
    page.getByRole("region", { name: "Finalized evidence and settlement" }).getByRole("status").filter({ hasText: /^MATCH$/ }),
  ).toBeVisible({ timeout: recheckTimeout });
  await expect(page.getByText("receipt digest MATCH", { exact: true })).toBeVisible({ timeout: recheckTimeout });

  const screenshot = test.info().outputPath("rechecked-receipt.png");
  await page.screenshot({ path: screenshot });
  await test.info().attach("rechecked-receipt", { path: screenshot, contentType: "image/png" });
  if (process.env.RD_LIVE_RECEIPT_VERDICT === "YES") {
    await page.route("**/api/verify/evaluate", async (route) => {
      const request = route.request().postDataJSON() as { anchorSignature: string };
      const response = await route.fetch();
      const body = await response.json();
      body.observations = body.observations.filter(
        (record: { method: string; params: unknown[] }) =>
          record.method !== "getTransaction" || record.params[0] === request.anchorSignature,
      );
      await route.fulfill({ response, json: body });
    }, { times: 1 });
    await page.getByRole("button", { name: "Recheck finalized evidence" }).click();
    await expect(page.getByText(/INCONCLUSIVE at finalized slot/)).toBeVisible({ timeout: recheckTimeout });
    await expect(page.getByRole("status").filter({ hasText: /^UNVERIFIABLE$/ })).toBeVisible({
      timeout: recheckTimeout,
    });
  }

  await page.reload();
  await expect(page.getByText("Recheck finalized evidence")).toBeVisible();
  expect(errors).toEqual([]);
});
