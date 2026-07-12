import { describe, expect, it } from "vitest";

import { createDefaultRules, normalizeRules, summarizeRules } from "../src/core";

describe("summarizeRules", () => {
  it("derives the default summary from structured rules", () => {
    const summary = summarizeRules(createDefaultRules());
    expect(summary).toEqual(
      expect.arrayContaining([
        "固定生成 16 位密码",
        "必须使用全部已启用字符类别",
        "至少包含 1 个小写字母",
        "至少包含 1 个大写字母",
        "至少包含 1 个数字",
        "至少包含 1 个特殊字符",
        "第一个字符必须是字母",
      ]),
    );
  });

  it("describes exact, bounded, and distinct class quantities", () => {
    const rules = createDefaultRules();
    rules.minimumDistinctClasses = 3;
    rules.classes.lowercase = { enabled: true, min: 0, max: null };
    rules.classes.uppercase = { enabled: true, min: 1, max: 3 };
    rules.classes.digits = { enabled: true, min: 4, max: 4 };
    rules.classes.symbols = { enabled: true, min: 0, max: 2 };
    const summary = summarizeRules(rules);
    expect(summary).toEqual(
      expect.arrayContaining([
        "至少使用 4 类允许字符中的 3 类",
        "允许使用小写字母",
        "包含 1–3 个大写字母",
        "恰好包含 4 个数字",
        "最多包含 2 个特殊字符",
      ]),
    );
  });

  it("describes range, position, repetition, and sequence rules", () => {
    const rules = createDefaultRules();
    rules.length.mode = "range";
    rules.length.min = 12;
    rules.length.max = 18;
    rules.length.rangeStrategy = "random";
    rules.firstCharacter = { type: "custom", characters: "ab" };
    rules.lastCharacter = { type: "not-symbol" };
    rules.repetition.allowAdjacentDuplicates = false;
    rules.repetition.maxOccurrencesPerCharacter = 2;
    rules.repetition.blockAscendingLetters = true;
    rules.repetition.blockDescendingDigits = true;
    const summary = summarizeRules(rules);

    expect(summary).toEqual(
      expect.arrayContaining([
        "生成 12–18 位密码，在可行长度中安全随机选择",
        "第一个字符必须是自定义集合中的字符（2 个）",
        "最后一个字符不能是特殊字符",
        "相同字符不得连续",
        "每个字符最多出现 2 次",
        "禁止三个及以上连续的递增字母、递减数字",
      ]),
    );
  });

  it("does not expose temporary forbidden substring values", () => {
    const rules = createDefaultRules();
    rules.forbiddenSubstrings = ["alice", "example"];
    const summary = summarizeRules(rules);
    expect(summary.join(" ")).toContain("2 个临时禁止片段");
    expect(summary.join(" ")).not.toContain("alice");
    expect(summary.join(" ")).not.toContain("example");
  });

  it("summarizes custom printable ASCII rules", () => {
    const rules = createDefaultRules();
    rules.characterMode = "custom";
    rules.customCharacters = "ab _";
    rules.excludeAmbiguousCharacters = false;
    const summary = summarizeRules(rules);
    expect(summary).toContain("只使用自定义字符集中的 4 个字符");
    expect(summary).toContain("自定义字符集包含空格等未分类的可打印 ASCII 字符");
  });

  it("accepts normalized input without maintaining another summary state", () => {
    const rules = createDefaultRules();
    rules.length.fixed = 20;
    expect(summarizeRules(normalizeRules(rules))[0]).toBe("固定生成 20 位密码");
  });
});
