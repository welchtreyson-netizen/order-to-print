import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test.beforeEach(async ({ page, request }) => {
  const { session } = await (await request.get("/api/batch")).json();
  await request.post("/api/reset", { data: { session, demo: true } });
  await page.goto("/");
  await expect(page.getByAltText("Badge proof")).toBeVisible();
});
test("import, edit, save, approve, paginate and download a valid sheet", async ({
  page,
}) => {
  await page.getByText("Manage batch").click();
  await page.getByText("Start empty batch").click();
  await page.getByRole("main").getByText("Import orders").click();
  await page.getByLabel("CSV orders").fill("wrong,columns");
  await page.getByText("Add to queue").click();
  await expect(page.getByRole("alert")).toContainText("column");
  await page.getByLabel("CSV file").setInputFiles("public/example.csv");
  await page.getByText("Add to queue").click();
  await expect(page.getByLabel("Full name")).toHaveValue("Sasha Wells");
  await page.getByLabel("Full name").fill("Rory & Blair");
  await page.getByLabel("Dusk").click();
  for (let i = 0; i < 9; i++)
    await page.getByLabel("Increase quantity").click();
  await page.getByText("Save draft").click();
  await expect(page.getByText("Unsaved")).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel("Full name")).toHaveValue("Rory & Blair");
  await page.getByText("Approve & next").click();
  await expect(page.getByLabel("Full name")).toHaveValue("Eli Song");
  await page.getByText("Print sheets").click();
  await expect(page.getByText("Sheet 1 of 2")).toBeVisible();
  await page.getByLabel("Paper size").selectOption("Letter");
  await page.getByLabel("Next page").click();
  await expect(page.getByText("Sheet 2 of 2")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByText("Download SVG").click();
  const svg = await readFile(await (await download).path(), "utf8");
  expect(svg).toContain('width="215.9mm"');
  expect(svg).not.toContain("Eli Song");
  expect(
    await page.evaluate((text) => {
      const doc = new DOMParser().parseFromString(text, "image/svg+xml");
      return [
        doc.querySelectorAll("parsererror").length,
        [...doc.querySelectorAll("text")].filter(
          (t) => t.textContent === "Rory & Blair",
        ).length,
      ];
    }, svg),
  ).toEqual([0, 2]);
});
test("phone queue, invalid proof, guides and approval reversal", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Show orders").click();
  await page.getByRole("searchbox").fill("Noah");
  await page.getByText("Noah Ellis").click();
  await page.getByText("Reopen for review").click();
  await expect(page.locator(".status")).toHaveText("Needs review");
  await page.getByText("Guides").click();
  await expect(page.locator(".safe")).toBeVisible();
  await page.getByLabel("Full name").fill("東京");
  await expect(page.getByRole("alert")).toContainText("Latin");
  await expect(page.getByText("Approve & next")).toBeDisabled();
  await page.getByLabel("Restore imported values").click();
  await expect(page.getByText("Approve & next")).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
test("local model extracts a note for human review", async ({ page }) => {
  test.skip(!process.env.TEST_LOCAL_AI, "Requires a local inference server");
  await page.getByText("Import orders").click();
  await page.getByText("Local AI").click();
  await page
    .getByLabel("Order note")
    .fill("Please make 2 Speaker badges for Rowan Hale from Blue Finch.");
  await page.getByText("Extract for review").click();
  await expect(page.getByLabel("Full name")).toHaveValue("Rowan Hale", {
    timeout: 20000,
  });
  await expect(page.getByLabel("Organization")).toHaveValue("Blue Finch");
  await expect(page.locator(".stepper")).toHaveText("2");
  await expect(page.getByText("Needs review", { exact: true })).toBeVisible();
  await expect(page.locator(".source")).toContainText("2 Speaker badges");
});
