import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`Settlement Comparator landing page at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Check what settled." })).toBeVisible();
    const art = page.getByRole("img", { name: /graphite plates engraved/ });
    await expect(art).toBeVisible();
    await expect.poll(() => art.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const comparison = page.getByText("Demo comparison").locator("..");
    await expect(comparison).toBeVisible();
    await expect(comparison).toHaveCSS("animation-name", /confirm-match/);
    await page.screenshot({ path: info.outputPath("landing-motion.png"), fullPage: true });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(comparison).toHaveCSS("animation-name", "none");
    await expect(comparison.getByText("MATCH", { exact: false })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open operator" })).toHaveAttribute("href", "/operator");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: info.outputPath("landing.png"), fullPage: true });

    const workflow = page.getByRole("link", { name: "See how it works" });
    await workflow.focus();
    await workflow.press("Enter");
    await expect(page).toHaveURL(/#how-it-works$/);
    await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();

    const receiptPanel = page.locator("details").filter({ hasText: "Re-run the receipt" });
    const receiptToggle = receiptPanel.locator("summary");
    const receiptField = receiptPanel.getByText("Canonical JSON + SHA-256");
    await expect(receiptField).toBeHidden();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(() => receiptPanel.evaluate(
      (panel) => getComputedStyle(panel, "::details-content").transitionProperty,
    )).toContain("block-size");
    await receiptToggle.focus();
    await receiptToggle.press("Enter");
    await expect(receiptField).toBeVisible();
    await expect(page.getByText("Market PDA + rule hash")).toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: info.outputPath("walkthrough.png"), fullPage: true });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(() => receiptPanel.evaluate(
      (panel) => getComputedStyle(panel, "::details-content").transitionDuration,
    )).toBe("0s");
    await receiptToggle.click();
    await expect(receiptField).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const examples = page.getByRole("region", { name: "Read the two outcomes" });
    await expect(examples.getByRole("link", { name: /Open example receipt/ })).toHaveAttribute("href", "/r/demo");
    await expect(examples.getByRole("link", { name: /Open staged receipt/ })).toHaveAttribute("href", "/r/demo-mismatch");

    await page.getByRole("link", { name: "Verify a receipt" }).click();
    await expect(page).toHaveURL(/\/r\/demo$/);
    await expect(page.getByRole("heading", { name: "Settlement receipt" })).toBeVisible();
    await page.goto("/");
    await page.getByRole("link", { name: "See a staged mismatch" }).click();
    await expect(page.getByText(/Staged contradiction/)).toBeVisible();
    expect(errors).toEqual([]);
  });
}
