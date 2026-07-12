import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import App from "../src/App";

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
  Element.prototype.scrollIntoView = vi.fn();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("password generator components", () => {
  it("generates a result immediately and supports compact presets", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    const output = container.querySelector("output");
    if (!output) throw new Error("Password output was not rendered");
    await waitFor(() => expect(output).toHaveAttribute("aria-label", "当前生成的密码"));
    expect(output?.textContent).toHaveLength(18);
    expect(screen.getByRole("button", { name: "复制密码" })).toBeEnabled();

    await user.selectOptions(screen.getByRole("combobox", { name: "方案" }), "strong");
    await waitFor(() => expect(output.textContent).toHaveLength(24));
  });

  it("exposes the generator view controls as a disclosure group", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("group", { name: "生成器视图" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "生成器板块" })).not.toBeInTheDocument();

    const moreRules = screen.getByRole("button", { name: "更多规则" });
    const moreRulesPanel = document.getElementById("more-rules-panel");
    expect(moreRules).toHaveAttribute("aria-controls", "more-rules-panel");
    expect(moreRules).toHaveAttribute("aria-expanded", "false");
    expect(moreRulesPanel).toHaveAttribute("hidden");

    await user.click(moreRules);
    expect(moreRules).toHaveAttribute("aria-expanded", "true");
    expect(moreRulesPanel).not.toHaveAttribute("hidden");

    await user.click(screen.getByRole("button", { name: "快速生成" }));
    expect(moreRules).toHaveAttribute("aria-expanded", "false");
    expect(moreRulesPanel).toHaveAttribute("hidden");
  });

  it("invalidates copying and shows a conflict next to the related controls", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "更多规则" }));
    await user.click(screen.getByRole("button", { name: "长度、字符数量与允许符号" }));
    const fixedLength = await screen.findByLabelText(/固定为/);
    await user.clear(fixedLength);
    await user.type(fixedLength, "2");

    await waitFor(() => expect(screen.getByRole("button", { name: "复制密码" })).toBeDisabled());
    expect(await screen.findAllByText(/各字符类别最低数量总和/)).not.toHaveLength(0);
    expect(screen.getByRole("alert")).toHaveTextContent("当前规则互相冲突");
  });
});
