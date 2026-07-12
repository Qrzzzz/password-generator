import { expect, test } from "@playwright/test";

const appearanceKey = "vitepress-theme-appearance";

test("applies the shared stored preference before use and persists changes", async ({ page }) => {
  await page.addInitScript(
    ([key, value]) => {
      // Init scripts run before every navigation, so only seed the initially empty profile.
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value);
    },
    [appearanceKey, "dark"] as const,
  );
  await page.goto("./");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#111214");

  await page.getByLabel("外观").selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#f5f4ef");
  expect(await page.evaluate((key) => window.localStorage.getItem(key), appearanceKey)).toBe(
    "light",
  );

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("auto follows system appearance changes", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./");
  await page.getByLabel("外观").selectOption("auto");
  await expect(page.locator("html")).toHaveAttribute("data-appearance", "auto");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
