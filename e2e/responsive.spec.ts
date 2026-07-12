import { expect, test } from "@playwright/test";

const widths = [320, 390, 768, 1280, 1440];

for (const width of widths) {
  test(`has no page-level horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");

    const simpleOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(simpleOverflow).toBeLessThanOrEqual(1);
    await expect(page.locator("output")).toBeVisible();

    await page.getByRole("tab", { name: "高级模式" }).click();
    const advancedOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(advancedOverflow).toBeLessThanOrEqual(1);
    await expect(page.getByRole("heading", { name: "规则设置" })).toBeVisible();
  });
}

test("keeps navigation links same-tab and points to the published locations", async ({ page }) => {
  await page.goto("./");
  const tools = page.getByRole("link", { name: "工具索引" });
  const source = page.getByRole("link", { name: "源代码" });

  await expect(tools).toHaveAttribute("href", "https://qrzzzz.github.io/tools/");
  await expect(tools).not.toHaveAttribute("target", "_blank");
  await expect(source).toHaveAttribute("href", "https://github.com/Qrzzzz/password-generator");
});
