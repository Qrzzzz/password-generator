import { expect, test } from "@playwright/test";

const widths = [320, 390, 768, 1280, 1440];

for (const width of widths) {
  test(`has no page-level horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("./");

    const defaultOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(defaultOverflow).toBeLessThanOrEqual(1);
    await expect(page.locator("output")).toBeVisible();

    await page.getByRole("button", { name: "更多规则" }).click();
    await page.getByRole("button", { name: "长度、字符数量与允许符号" }).click();
    const expandedOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(expandedOverflow).toBeLessThanOrEqual(1);
    await expect(page.getByRole("group", { name: "长度" })).toBeVisible();
  });
}

test("keeps the security and source links available in the compact footer", async ({ page }) => {
  await page.goto("./");
  const security = page.getByRole("link", { name: "安全与隐私说明" });
  const source = page.getByRole("link", { name: "MIT · GitHub" });

  await expect(security).toHaveAttribute(
    "href",
    "https://github.com/Qrzzzz/password-generator/blob/main/SECURITY.md",
  );
  await expect(source).toHaveAttribute("href", "https://github.com/Qrzzzz/password-generator");
});
