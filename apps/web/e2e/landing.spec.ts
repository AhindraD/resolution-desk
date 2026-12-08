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
    await expect(art).toHaveAttribute("data-renderer", "webgl");
    const comparison = page.getByText("Demo comparison").locator("..");
    await expect(comparison).toBeVisible();

    const bounds = await art.boundingBox();
    if (!bounds) throw new Error("Comparator canvas is missing");
    const pointerX = Math.min(width - 4, bounds.x + bounds.width * 0.8);
    await page.mouse.move(pointerX, bounds.y + bounds.height * 0.06);
    const value = (name: string) => async () => Number(await art.getAttribute(name));
    await expect.poll(value("data-light")).toBeGreaterThan(0.25);
    await expect.poll(async () => Math.abs(await value("data-gap")() - 0.6984)).toBeLessThan(0.07);
    const beforeImpact = await value("data-collisions")();
    await page.mouse.move(pointerX, bounds.y + bounds.height * 0.5);
    await expect.poll(value("data-collisions"), { timeout: 9_000 }).toBeGreaterThan(beforeImpact);
    await page.screenshot({ path: info.outputPath("landing-motion.png") });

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
    const example = page.getByRole("region", { name: "The settlement is visible. Is the proof?" });
    const staged = example.getByRole("button", { name: "Staged mismatch" });
    await expect(example.getByRole("link", { name: "Open matching receipt" })).toHaveAttribute("href", "/r/demo");
    await staged.focus();
    await staged.press("Enter");
    await expect(staged).toHaveAttribute("aria-pressed", "true");
    await expect(example.getByText("MISMATCH", { exact: true })).toBeVisible();
    await expect(example.getByText("The resolver records NO", { exact: false })).toBeVisible();
    await example.getByRole("button", { name: /Finalized evidence/ }).click();
    await expect(example.getByText(/qualifying Loader-v3 upgrade at slot 150/)).toBeVisible();
    await expect(example.getByRole("link", { name: /Open staged receipt/ })).toHaveAttribute("href", "/r/demo-mismatch");
    await example.getByRole("button", { name: "Matching", exact: true }).click();
    await expect(example.getByText("MATCH", { exact: true })).toBeVisible();

    const workflowSection = page.locator("#how-it-works");
    const chapters = workflowSection.locator("article");
    const instrument = workflowSection.locator("figure").first().locator("..");
    const diagrams = instrument.locator("figure");
    await expect(chapters).toHaveCount(4);
    const scrollToChapter = async (index: number) => {
      await chapters.nth(index).evaluate((chapter) => {
        const bounds = chapter.getBoundingClientRect();
        window.scrollTo({
          top: bounds.top + window.scrollY + bounds.height / 2 - window.innerHeight * 0.62,
          behavior: "instant",
        });
      });
    };
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await scrollToChapter(1);
    await expect(diagrams.nth(1)).toHaveAttribute("data-current", "");
    const pinnedTop = (await instrument.boundingBox())?.y ?? 0;
    await scrollToChapter(2);
    await expect(diagrams.nth(2)).toHaveAttribute("data-current", "");
    expect(Math.abs(((await instrument.boundingBox())?.y ?? 0) - pinnedTop)).toBeLessThan(3);
    await scrollToChapter(3);
    await expect(diagrams.nth(3)).toHaveAttribute("data-current", "");
    await expect(chapters.nth(3)).toContainText("A disagreement stays visible");
    await scrollToChapter(1);
    await expect(diagrams.nth(1)).toHaveAttribute("data-current", "");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(diagrams.nth(1)).toHaveCSS("transform", "none");

    await expect(page.getByRole("heading", { name: "Market operators" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Reviewers and builders" })).toBeVisible();
    const comparisonTable = page.getByRole("table");
    await expect(comparisonTable.getByRole("columnheader", { name: "Resolution Desk" })).toBeVisible();
    await expect(comparisonTable.getByLabel("Included")).toHaveCount(7);
    const tableFrame = page.getByRole("region", { name: "Verification workflow comparison" });
    expect(await tableFrame.evaluate((frame) => frame.scrollWidth)).toBeLessThanOrEqual(
      await tableFrame.evaluate((frame) => frame.clientWidth),
    );
    const credits = page.locator("footer").getByRole("region", { name: "Solana Perps and Prediction Markets Hackathon" });
    await expect(credits.getByRole("heading", { name: "Judging partners" })).toBeVisible();
    await expect(credits.getByRole("heading", { name: "Event sponsors" })).toBeVisible();
    await expect(credits.getByRole("link", { name: "Spark" })).toHaveAttribute("href", "https://justspark.fun/");
    await expect(credits.getByRole("link", { name: "World" })).toHaveAttribute("href", "https://world.xyz/");
    await expect(credits.getByRole("link", { name: "Phoenix" })).toHaveAttribute("href", "https://phoenix.trade/");
    await expect(credits.getByRole("link", { name: "Solflare" })).toHaveAttribute("href", "https://solflare.com/");
    await expect(credits.getByRole("link", { name: "Phantom" })).toHaveAttribute("href", "https://phantom.com/");
    await expect(credits.getByRole("link", { name: "Solana Playground" })).toBeVisible();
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

test("renders the comparator with Canvas 2D when WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
      apply(target, canvas, args) {
        return args[0] === "webgl" ? null : Reflect.apply(target, canvas, args);
      },
    });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const scene = page.getByRole("img", { name: /graphite Evidence and Settlement plates/i });
  await expect(scene).toHaveAttribute("data-ready", "");
  await expect(scene).toHaveAttribute("data-renderer", "canvas");
  await expect(scene).toHaveAttribute("data-gap", "0.000");
  await expect(page.getByText("Demo comparison")).toBeVisible();
});
