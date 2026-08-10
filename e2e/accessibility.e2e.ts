import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

async function expectNoWcagViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  expect(
    results.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        summary: node.failureSummary,
      })),
    })),
  ).toEqual([]);
}

test("home meets automated WCAG A and AA checks", async ({ page }) => {
  await page.goto("/?lang=en");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(1_400);
  await expectNoWcagViolations(page);
});

test("generated result and sharing dialog meet automated WCAG checks", async ({
  page,
}) => {
  await page.goto("/?lang=en");
  await page.getByRole("textbox", { name: "Surname" }).fill("Salazar");
  await page.getByRole("button", { name: "Discover my surname" }).click();
  await expect(
    page.getByRole("dialog", { name: "Your emblem is ready" }),
  ).toBeVisible();
  await expectNoWcagViolations(page);
});
