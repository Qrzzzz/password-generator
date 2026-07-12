import {
  CHARACTER_CLASS_IDS,
  CHARACTER_CLASS_LABELS,
  containsForbiddenSubstring,
  getClassIdForCharacter,
  hasBlockedSequence,
  isPrintableAscii,
  matchesPositionRule,
} from "./charsets";
import { ensureNormalizedRules } from "./normalize";
import type { CharacterClassId, RulesInput, ValidationCheck, ValidationResult } from "./types";

export function validatePassword(password: string, rulesInput: RulesInput): ValidationResult {
  const rules = ensureNormalizedRules(rulesInput);
  const checks: ValidationCheck[] = [];
  const add = (
    id: string,
    label: string,
    passed: boolean,
    message: string,
    fieldId: string,
  ): void => {
    checks.push({ id, label, passed, message, fieldId });
  };

  const lengthPassed =
    rules.length.mode === "fixed"
      ? password.length === rules.length.fixed
      : password.length >= rules.length.min && password.length <= rules.length.max;
  add(
    "length",
    "密码长度",
    lengthPassed,
    lengthPassed
      ? `长度符合 ${rules.length.mode === "fixed" ? String(rules.length.fixed) : `${String(rules.length.min)}–${String(rules.length.max)}`} 位要求。`
      : "密码长度不符合当前规则。",
    "length",
  );

  const printableAscii = [...password].every(isPrintableAscii);
  add(
    "printable-ascii",
    "ASCII 字符范围",
    printableAscii,
    printableAscii ? "所有字符均为可打印 ASCII。" : "密码包含 v1.0 不支持的非 ASCII 或控制字符。",
    rules.characterMode === "custom" ? "custom-characters" : "character-classes",
  );

  const allowedCharacters = [...password].every((character) =>
    rules.availableCharacters.includes(character),
  );
  add(
    "allowed-characters",
    rules.characterMode === "custom" ? "自定义字符集" : "允许的字符范围",
    allowedCharacters,
    allowedCharacters
      ? "所有字符都来自当前允许的字符集。"
      : "密码包含当前规则不允许或已排除的字符。",
    rules.characterMode === "custom" ? "custom-characters" : "character-classes",
  );

  if (rules.excludedCharacters.length > 0) {
    const excludesPassed = [...password].every(
      (character) => !rules.excludedCharacters.includes(character),
    );
    add(
      "excluded-characters",
      "排除字符",
      excludesPassed,
      excludesPassed ? "密码不包含任何已排除字符。" : "密码包含至少一个已排除字符。",
      "excluded-characters",
    );
  }

  if (rules.characterMode === "classes") {
    const counts: Record<CharacterClassId, number> = {
      lowercase: 0,
      uppercase: 0,
      digits: 0,
      symbols: 0,
    };
    for (const character of password) {
      const id = getClassIdForCharacter(character, rules);
      if (id !== null) counts[id] += 1;
    }

    for (const id of CHARACTER_CLASS_IDS) {
      const classRule = rules.classes[id];
      if (!classRule.enabled) continue;
      const count = counts[id];
      const passed = count >= classRule.min && count <= classRule.max;
      add(
        `class-count-${id}`,
        `${CHARACTER_CLASS_LABELS[id]}数量`,
        passed,
        passed
          ? `${CHARACTER_CLASS_LABELS[id]}数量为 ${String(count)}，符合要求。`
          : `${CHARACTER_CLASS_LABELS[id]}数量为 ${String(count)}，要求 ${String(classRule.min)}–${String(classRule.max)}。`,
        `class-${id}`,
      );
    }

    const distinctClasses = CHARACTER_CLASS_IDS.filter((id) => counts[id] > 0).length;
    const distinctPassed = distinctClasses >= rules.minimumDistinctClasses;
    add(
      "minimum-distinct-classes",
      "字符类别组合",
      distinctPassed,
      distinctPassed
        ? `已使用 ${String(distinctClasses)} 类字符，符合至少 ${String(rules.minimumDistinctClasses)} 类的要求。`
        : `只使用了 ${String(distinctClasses)} 类字符，少于要求的 ${String(rules.minimumDistinctClasses)} 类。`,
      "minimum-distinct-classes",
    );
  }

  const first = password[0];
  const firstPassed =
    first !== undefined && matchesPositionRule(first, rules.firstCharacter.candidates);
  add(
    "first-character",
    "首字符",
    firstPassed,
    firstPassed ? "首字符符合位置规则。" : "首字符不符合当前位置规则。",
    "first-character",
  );

  const last = password.at(-1);
  const lastPassed =
    last !== undefined && matchesPositionRule(last, rules.lastCharacter.candidates);
  add(
    "last-character",
    "末字符",
    lastPassed,
    lastPassed ? "末字符符合位置规则。" : "末字符不符合当前位置规则。",
    "last-character",
  );

  if (!rules.repetition.allowAdjacentDuplicates) {
    let passed = true;
    for (let index = 1; index < password.length; index += 1) {
      if (password[index] === password[index - 1]) {
        passed = false;
        break;
      }
    }
    add(
      "adjacent-duplicates",
      "相邻重复",
      passed,
      passed ? "没有相同字符相邻。" : "密码包含相邻的相同字符。",
      "repetition",
    );
  }

  if (rules.repetition.maxOccurrencesPerCharacter !== null) {
    const occurrences = new Map<string, number>();
    let highest = 0;
    for (const character of password) {
      const count = (occurrences.get(character) ?? 0) + 1;
      occurrences.set(character, count);
      highest = Math.max(highest, count);
    }
    const passed = highest <= rules.repetition.maxOccurrencesPerCharacter;
    add(
      "max-occurrences",
      "单个字符出现次数",
      passed,
      passed
        ? `每个字符最多出现 ${String(rules.repetition.maxOccurrencesPerCharacter)} 次。`
        : "至少一个字符超过了允许的出现次数。",
      "repetition",
    );
  }

  const hasSequenceRule =
    rules.repetition.blockAscendingLetters ||
    rules.repetition.blockDescendingLetters ||
    rules.repetition.blockAscendingDigits ||
    rules.repetition.blockDescendingDigits;
  if (hasSequenceRule) {
    const passed = !hasBlockedSequence(password, rules.repetition);
    add(
      "blocked-sequences",
      "连续字符",
      passed,
      passed
        ? "没有触发已启用的三字符连续规则。"
        : "密码包含被当前规则禁止的三字符递增或递减序列。",
      "repetition",
    );
  }

  if (rules.forbiddenSubstrings.length > 0) {
    const passed = !containsForbiddenSubstring(
      password,
      rules.forbiddenSubstrings,
      rules.forbiddenSubstringCaseSensitive,
    );
    add(
      "forbidden-substrings",
      "禁止片段",
      passed,
      passed ? "密码不包含任何临时禁止片段。" : "密码包含至少一个临时禁止片段。",
      "forbidden-substrings",
    );
  }

  const failures = checks.filter(({ passed }) => !passed);
  return {
    isValid: failures.length === 0,
    checks,
    passedCount: checks.length - failures.length,
    totalCount: checks.length,
    failures,
  };
}
