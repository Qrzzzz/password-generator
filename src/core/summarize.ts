import { CHARACTER_CLASS_IDS, CHARACTER_CLASS_LABELS, classifyAsciiCharacter } from "./charsets";
import { ensureNormalizedRules, isNormalizedRules } from "./normalize";
import type { CharacterClassId, PositionRule, RulesInput } from "./types";

function describePosition(position: PositionRule): string {
  switch (position.type) {
    case "any":
      return "任意允许字符";
    case "letter":
      return "字母";
    case "lowercase":
      return "小写字母";
    case "uppercase":
      return "大写字母";
    case "digit":
      return "数字";
    case "symbol":
      return "特殊字符";
    case "not-symbol":
      return "非特殊字符";
    case "custom":
      return `自定义集合中的字符（${String([...new Set(position.characters)].length)} 个）`;
  }
}

function formatCharacterList(characters: string): string {
  return [...characters].map((character) => (character === " " ? "空格" : character)).join(" ");
}

export function summarizeRules(rulesInput: RulesInput): string[] {
  const rules = ensureNormalizedRules(rulesInput);
  const summary: string[] = [];

  if (rules.length.mode === "fixed") {
    summary.push(`固定生成 ${String(rules.length.fixed)} 位密码`);
  } else {
    summary.push(
      `生成 ${String(rules.length.min)}–${String(rules.length.max)} 位密码，${
        rules.length.rangeStrategy === "maximum" ? "使用允许的最长长度" : "在可行长度中安全随机选择"
      }`,
    );
  }

  if (rules.characterMode === "custom") {
    summary.push(`只使用自定义字符集中的 ${String(rules.customCharacters.length)} 个字符`);
  } else {
    const enabled = CHARACTER_CLASS_IDS.filter((id) => rules.classes[id].enabled);
    if (rules.minimumDistinctClasses >= enabled.length && enabled.length > 0) {
      summary.push("必须使用全部已启用字符类别");
    } else if (rules.minimumDistinctClasses > 0) {
      summary.push(
        `至少使用 ${String(enabled.length)} 类允许字符中的 ${String(rules.minimumDistinctClasses)} 类`,
      );
    }

    for (const id of enabled) {
      const rule = rules.classes[id];
      const sourceMax = isNormalizedRules(rulesInput) ? rule.max : rulesInput.classes[id].max;
      let amount: string;
      if (sourceMax !== null && rule.min === sourceMax) {
        amount = `恰好包含 ${String(rule.min)} 个`;
      } else if (rule.min > 0 && sourceMax !== null) {
        amount = `包含 ${String(rule.min)}–${String(sourceMax)} 个`;
      } else if (rule.min > 0) {
        amount = `至少包含 ${String(rule.min)} 个`;
      } else if (sourceMax !== null) {
        amount = `最多包含 ${String(sourceMax)} 个`;
      } else {
        amount = "允许使用";
      }
      summary.push(`${amount}${CHARACTER_CLASS_LABELS[id]}`);
    }

    if (rules.classes.symbols.enabled) {
      summary.push(
        rules.symbolCharacters.length > 0
          ? `特殊字符只能使用 ${formatCharacterList(rules.symbolCharacters)}`
          : "特殊字符白名单为空",
      );
    }
  }

  if (rules.firstCharacter.rule.type !== "any") {
    summary.push(`第一个字符必须是${describePosition(rules.firstCharacter.rule)}`);
  }
  if (rules.lastCharacter.rule.type !== "any") {
    summary.push(
      rules.lastCharacter.rule.type === "not-symbol"
        ? "最后一个字符不能是特殊字符"
        : `最后一个字符必须是${describePosition(rules.lastCharacter.rule)}`,
    );
  }

  if (!rules.repetition.allowAdjacentDuplicates) {
    summary.push("相同字符不得连续");
  }
  if (rules.repetition.maxOccurrencesPerCharacter === 1) {
    summary.push("每个字符只能出现一次");
  } else if (rules.repetition.maxOccurrencesPerCharacter !== null) {
    summary.push(`每个字符最多出现 ${String(rules.repetition.maxOccurrencesPerCharacter)} 次`);
  }

  const sequenceRules: string[] = [];
  if (rules.repetition.blockAscendingLetters) sequenceRules.push("递增字母");
  if (rules.repetition.blockDescendingLetters) sequenceRules.push("递减字母");
  if (rules.repetition.blockAscendingDigits) sequenceRules.push("递增数字");
  if (rules.repetition.blockDescendingDigits) sequenceRules.push("递减数字");
  if (sequenceRules.length > 0) {
    summary.push(`禁止三个及以上连续的${sequenceRules.join("、")}`);
  }

  if (rules.excludedCharacters.length > 0) {
    summary.push(`不包含 ${formatCharacterList(rules.excludedCharacters)}`);
  }
  if (rules.forbiddenSubstrings.length > 0) {
    summary.push(
      `不包含 ${String(rules.forbiddenSubstrings.length)} 个临时禁止片段（${
        rules.forbiddenSubstringCaseSensitive ? "区分" : "不区分"
      }大小写）`,
    );
  }

  if (
    rules.characterMode === "custom" &&
    [...rules.customCharacters].some((character) => classifyAsciiCharacter(character) === null)
  ) {
    summary.push("自定义字符集包含空格等未分类的可打印 ASCII 字符");
  }

  return summary;
}

export function summarizeClassCounts(rulesInput: RulesInput): Record<CharacterClassId, string> {
  const rules = ensureNormalizedRules(rulesInput);
  return Object.fromEntries(
    CHARACTER_CLASS_IDS.map((id) => {
      const rule = rules.classes[id];
      return [id, `${String(rule.min)}–${String(rule.max)}`];
    }),
  ) as Record<CharacterClassId, string>;
}
