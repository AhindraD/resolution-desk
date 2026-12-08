import { expect, test } from "@playwright/test";

import golden from "@resolution-desk/verifier/fixtures/golden-v1.json";

test("browser Web Crypto digests match Node golden vectors", async ({
  page,
}) => {
  await page.goto("/hash-parity");
  await expect(page.getByTestId("rule-hash")).toHaveText(golden.rule_hash);
  await expect(page.getByTestId("receipt-hash")).toHaveText(
    golden.receipt_hash,
  );
  await expect(page.getByTestId("expected-rule-hash")).toHaveText(
    golden.rule_hash,
  );
  await expect(page.getByTestId("expected-receipt-hash")).toHaveText(
    golden.receipt_hash,
  );
});
