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
    const art = page.getByRole("img", { name: /graphite Evidence and Settlement plates/i });
    await expect(art).toBeVisible();
    await expect(art).toHaveAttribute("data-ready", "");
    const comparison = page.getByText("Demo comparison").locator("..");
    await expect(comparison).toBeVisible();

    const bounds = await art.boundingBox();
    if (!bounds) throw new Error("Comparator canvas is missing");
    const pointerX = Math.min(width - 4, bounds.x + bounds.width * 0.8);
    await page.mouse.move(pointerX, bounds.y + bounds.height * 0.06);
    const value = (name: string) => async () => Number(await art.getAttribute(name));
    await expect.poll(value("data-light")).toBeGreaterThan(0.25);
    await expect.poll(value("data-gap")).toBeGreaterThan(0.6);
    await page.screenshot({ path: info.outputPath("landing-motion.png"), fullPage: true });
    const beforeImpact = await value("data-collisions")();
    await page.mouse.move(pointerX, bounds.y + bounds.height * 0.5);
    await expect.poll(value("data-collisions")).toBeGreaterThan(beforeImpact);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(art).not.toHaveAttribute("data-impact", "");
    await page.mouse.move(pointerX, bounds.y + bounds.height * 0.06);
    await expect(art).toHaveAttribute("data-gap", "0.000");
    await expect(art).toHaveAttribute("data-light", "0.000");
    await expect(comparison.getByText("MATCH", { exact: false })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open operator" }).first()).toHaveAttribute("href", "/operator");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: info.outputPath("landing.png"), fullPage: true });

    const workflow = page.getByRole("link", { name: "See how it works" });
    await workflow.focus();
    await workflow.press("Enter");
    await expect(page).toHaveURL(/#how-it-works$/);
    await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();

    await expect(page.getByRole("heading", { name: "The settlement is visible. Is the proof?" })).toBeVisible();
    const feature = page.getByRole("group", { name: "Verification stages" });
    const diagram = page.locator("#feature-diagram");
    await expect(diagram.getByText("Rule commitment and market window")).toBeVisible();
    const cases = [
      ["Follow the finalized evidence", "Finalized upgrade inside the window", "Incomplete history"],
      ["Replay a wallet-free receipt", "Receipt verification inputs", "Readers can recompute the digest"],
      ["Compare the two outcomes", "Evidence YES versus settlement NO", "A disagreement stays visible"],
    ];
    for (const [buttonName = "", chartName = "", copy = ""] of cases) {
      const button = feature.getByRole("button", { name: buttonName });
      await button.focus();
      await button.press("Enter");
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(diagram.getByText(chartName)).toBeVisible();
      await expect(feature.getByText(copy, { exact: false })).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "Market operators" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reviewers and builders" })).toBeVisible();
    const comparisonTable = page.getByRole("table");
    await expect(comparisonTable.getByRole("columnheader", { name: "Resolution Desk" })).toBeVisible();
    await expect(comparisonTable.getByLabel("Included")).toHaveCount(7);
    const tableFrame = page.getByRole("region", { name: "Verification workflow comparison" });
    expect(await tableFrame.evaluate((frame) => frame.scrollWidth)).toBeLessThanOrEqual(
      await tableFrame.evaluate((frame) => frame.clientWidth),
    );
    const footer = page.getByRole("navigation", { name: "Footer" });
    await expect(footer.getByRole("link", { name: "Testing guide" })).toHaveAttribute("href", /docs\/TESTING\.md$/);
    await expect(footer.getByRole("link", { name: "Solana" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: info.outputPath("landing-story.png"), fullPage: true });

    await page.getByRole("link", { name: "Verify a receipt" }).first().click();
    await expect(page).toHaveURL(/\/r\/demo$/);
    await expect(page.getByRole("heading", { name: "Settlement receipt" })).toBeVisible();
    await page.goto("/");
    await page.getByRole("link", { name: "Open the staged mismatch" }).click();
    await expect(page.getByText(/Staged contradiction/)).toBeVisible();
    expect(errors).toEqual([]);
  });
}
