import { expect, test } from "@playwright/test";

test("provides landmarks, labels, native controls, and an output element", async ({ page }) => {
  await page.goto("./");

  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "站点导航" })).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.locator("output")).toHaveCount(1);
  expect(await page.locator('[aria-live="polite"]').count()).toBeGreaterThan(0);

  await page.getByRole("tab", { name: "高级模式" }).click();
  const unlabeled = await page.locator("input, select, textarea").evaluateAll((elements) =>
    elements
      .filter((element) => {
        const control = element as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
        if (control.type === "hidden") return false;
        if (control.getAttribute("aria-label") || control.getAttribute("aria-labelledby"))
          return false;
        if (control.id && document.querySelector(`label[for="${CSS.escape(control.id)}"]`))
          return false;
        return !control.closest("label");
      })
      .map((element) => element.outerHTML),
  );
  expect(unlabeled).toEqual([]);
});

test("supports keyboard tab selection with arrow keys", async ({ page }) => {
  await page.goto("./");
  const simple = page.getByRole("tab", { name: "简单模式" });
  const advanced = page.getByRole("tab", { name: "高级模式" });

  await simple.focus();
  await page.keyboard.press("ArrowRight");
  await expect(advanced).toBeFocused();
  await expect(advanced).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("ArrowLeft");
  await expect(simple).toBeFocused();
  await expect(simple).toHaveAttribute("aria-selected", "true");
});

test("keeps primary interactive targets at least 44 by 44 CSS pixels", async ({ page }) => {
  await page.goto("./");
  const targets = [
    ["简单模式", page.getByRole("tab", { name: "简单模式" })],
    ["高级模式", page.getByRole("tab", { name: "高级模式" })],
    ["复制密码", page.getByRole("button", { name: "复制密码" })],
    ["重新生成", page.getByRole("button", { name: "重新生成" })],
    ["隐藏", page.getByRole("button", { name: "隐藏" })],
  ] as const;

  for (const [name, target] of targets) {
    const box = await target.boundingBox();
    expect(box, `${name} interactive target should be visible`).not.toBeNull();
    expect(box?.width ?? 0, `${name} target width`).toBeGreaterThanOrEqual(44);
    expect(box?.height ?? 0, `${name} target height`).toBeGreaterThanOrEqual(44);
  }
});

test("honors reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const timing = await page.locator("body").evaluate((body) => {
    const style = getComputedStyle(body);
    return { duration: style.transitionDuration, behavior: style.scrollBehavior };
  });
  expect(Number.parseFloat(timing.duration)).toBeLessThanOrEqual(0.001);
  expect(timing.behavior).not.toBe("smooth");
});
