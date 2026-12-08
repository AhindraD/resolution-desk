import { expect, test } from "@playwright/test";

import golden from "@resolution-desk/verifier/fixtures/golden-v1.json";

test.describe("operator and visitor receipt flow", () => {
  test("visitor can open demo receipt without wallet UI", async ({ page }) => {
    await page.goto("/r/demo");
    await expect(page.getByRole("heading", { name: "Settlement receipt" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "YES" }).first()).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "MATCH" }).first()).toBeVisible();
    await expect(page.getByText(golden.receipt_hash)).toBeVisible();
    await expect(page.getByText(/connect wallet|phantom|solflare/i)).toHaveCount(0);
  });

  test("staged mismatch is labeled and shows MISMATCH", async ({ page }) => {
    await page.goto("/r/demo-mismatch");
    await expect(
      page.getByRole("status").filter({ hasText: /Staged contradiction/i }),
    ).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "MISMATCH" }).first()).toBeVisible();
  });

  test("operator publishes digest and visitor can open it", async ({
    browser,
  }) => {
    const operator = await browser.newContext();
    const visitor = await browser.newContext();
    const operatorPage = await operator.newPage();
    const visitorPage = await visitor.newPage();

    await operatorPage.goto("/operator");
    await operatorPage.getByRole("button", { name: "Publish receipt" }).click();
    await expect(operatorPage.getByTestId("publish-result")).toContainText(
      "/r/",
      { timeout: 15_000 },
    );
    const href = await operatorPage
      .getByTestId("publish-result")
      .locator("a")
      .getAttribute("href");
    expect(href).toMatch(/^\/r\/[a-f0-9]{64}$/);

    await visitorPage.goto(href!);
    await expect(
      visitorPage.getByRole("heading", { name: "Settlement receipt" }),
    ).toBeVisible();
    await expect(
      visitorPage.getByRole("status").filter({ hasText: "MATCH" }).first(),
    ).toBeVisible();

    await operator.close();
    await visitor.close();
  });
});

