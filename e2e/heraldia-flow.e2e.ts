import { expect, test } from "@playwright/test";

const PUBLIC_EMBLEM_ID = "11111111-1111-4111-8111-111111111111";

test("researches, generates, downloads, shares, regenerates, restores, and clears", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let clipboardText = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: async () => clipboardText,
        writeText: async (value: string) => {
          clipboardText = value;
        },
      },
    });
  });
  await page.route("**/api/publish-emblem", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ id: PUBLIC_EMBLEM_ID }),
    });
  });
  await page.route("**/api/emblem/**", async (route) => {
    await route.fulfill({ status: 404, body: "Not found" });
  });

  await page.goto("/?lang=en");

  const surname = page.getByRole("textbox", { name: "Surname" });
  await expect(surname).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Add family context Optional/i }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByRole("textbox", { name: "Family country or territory" }),
  ).toHaveCount(0);

  await page
    .getByRole("button", { name: /Add family context Optional/i })
    .click();
  await page
    .getByRole("textbox", { name: "Family country or territory" })
    .fill("Canada");
  await surname.fill("Salazar");
  await page.getByRole("button", { name: "Discover my surname" }).click();

  const readyDialog = page.getByRole("dialog", {
    name: "Your emblem is ready",
  });
  await expect(readyDialog).toBeVisible();
  await readyDialog.getByRole("button", { name: "Not now" }).click();
  await expect(
    page.getByRole("heading", { name: "Salazar", level: 3 }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Select the seal to view the place and its historical context.",
    ),
  ).toBeVisible();
  const mapMarker = page.locator(".leaflet-marker-icon");
  await expect(mapMarker).toBeVisible();
  const markerBox = await mapMarker.boundingBox();
  expect(markerBox?.width).toBeGreaterThanOrEqual(44);
  expect(markerBox?.height).toBeGreaterThanOrEqual(52);
  await mapMarker.click();
  await expect(page.locator(".leaflet-popup")).toContainText(
    "North Valley, Portugal",
  );

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("heraldia-salazar.png");

  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(
    page.getByText("Share link copied", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain(`/e/salazar-${PUBLIC_EMBLEM_ID}`);

  const regenerateRequest = page.waitForRequest((request) => {
    if (!request.url().endsWith("/api/generate-emblem")) return false;
    return request.postDataJSON().regenerate === true;
  });
  await page.getByRole("button", { name: "Create another version" }).click();
  await regenerateRequest;
  await expect(readyDialog).toBeVisible();
  await readyDialog.getByRole("button", { name: "Not now" }).click();

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Salazar", level: 3 }),
  ).toBeVisible();
  await expect(readyDialog).toHaveCount(0);

  await page.getByRole("button", { name: "Start a new search" }).click();
  await expect(
    page.getByRole("heading", { name: "Salazar", level: 3 }),
  ).toHaveCount(0);
  await expect(surname).toHaveValue("");
  await expect(
    page.getByRole("button", { name: /Add family context Optional/i }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("keeps localized examples stable and avoids horizontal overflow", async ({
  page,
}) => {
  await page.goto("/?lang=en");
  const englishExample = page.getByRole("button", { name: /^Try / });
  await page.waitForTimeout(150);
  const englishLabel = await englishExample.innerText();
  await page.waitForTimeout(250);
  await expect(englishExample).toHaveText(englishLabel);
  expect(englishLabel).toMatch(/^Try (Smith|O'Connor|Bennett|Cooper|Taylor)$/);

  await page.getByRole("button", { name: "Spanish" }).click();
  const spanishExample = page.getByRole("button", { name: /^Probar / });
  const spanishLabel = await spanishExample.innerText();
  expect(spanishLabel).toMatch(
    /^Probar (Quispe|Salazar|Castañeda|García|Navarro)$/,
  );

  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
});

test("supports keyboard access for the optional section and style controls", async ({
  page,
}) => {
  await page.goto("/?lang=en");
  const contextToggle = page.getByRole("button", {
    name: /Add family context Optional/i,
  });
  await contextToggle.focus();
  await page.keyboard.press("Enter");
  await expect(contextToggle).toHaveAttribute("aria-expanded", "true");

  const medievalStyle = page.getByRole("button", { name: "Medieval Iberian" });
  await medievalStyle.focus();
  await page.keyboard.press("Enter");
  await expect(medievalStyle).toHaveAttribute("aria-pressed", "true");
});
