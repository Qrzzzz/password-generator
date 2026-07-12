import {
  CHARACTER_CLASS_IDS,
  CHARACTER_CLASS_LABELS,
  containsForbiddenSubstring,
  getClassIdForCharacter,
  intersectCharacters,
  sanitizePrintableAscii,
} from "./charsets";
import { MAX_PASSWORD_LENGTH } from "./constants";
import { ensureNormalizedRules } from "./normalize";
import type {
  CharacterClassId,
  NormalizedRules,
  RuleAnalysis,
  RuleDiagnostic,
  RuleDiagnosticSeverity,
  RulesInput,
} from "./types";

function createDiagnostic(
  severity: RuleDiagnosticSeverity,
  code: string,
  fieldId: string,
  message: string,
  reason: string,
  suggestion: string,
): RuleDiagnostic {
  return { severity, code, fieldId, message, reason, suggestion };
}

function isValidCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_PASSWORD_LENGTH;
}

function isValidLength(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 1 && value <= MAX_PASSWORD_LENGTH;
}

function endpointClassCounts(
  characters: readonly string[],
  rules: NormalizedRules,
): Record<CharacterClassId, number> {
  const counts: Record<CharacterClassId, number> = {
    lowercase: 0,
    uppercase: 0,
    digits: 0,
    symbols: 0,
  };
  for (const character of characters) {
    const id = getClassIdForCharacter(character, rules);
    if (id !== null) counts[id] += 1;
  }
  return counts;
}

function endpointAssignmentHasCapacity(
  endpoints: readonly string[],
  length: number,
  rules: NormalizedRules,
): boolean {
  const endpointSlots = endpoints.length;
  const remaining = length - endpointSlots;
  if (remaining < 0) return false;

  const occurrenceLimit = rules.repetition.maxOccurrencesPerCharacter;
  if (occurrenceLimit !== null) {
    const endpointOccurrences = new Map<string, number>();
    for (const character of endpoints) {
      const count = (endpointOccurrences.get(character) ?? 0) + 1;
      if (count > occurrenceLimit) return false;
      endpointOccurrences.set(character, count);
    }
    const remainingCharacterCapacity = [...rules.availableCharacters].reduce(
      (capacity, character) =>
        capacity + Math.max(0, occurrenceLimit - (endpointOccurrences.get(character) ?? 0)),
      0,
    );
    if (remainingCharacterCapacity < remaining) return false;
  }

  if (rules.characterMode !== "classes") return true;

  const counts = endpointClassCounts(endpoints, rules);
  let requiredRemaining = 0;
  let maximumRemaining = 0;
  const guaranteedDistinct = new Set<CharacterClassId>();
  const possibleAdditionalDistinct: CharacterClassId[] = [];

  for (const id of CHARACTER_CLASS_IDS) {
    const classRule = rules.classes[id];
    const used = counts[id];
    if (used > classRule.max) return false;
    const needed = Math.max(0, classRule.min - used);
    requiredRemaining += needed;
    maximumRemaining += Math.max(0, classRule.max - used);
    if (used > 0 || needed > 0) guaranteedDistinct.add(id);
    if (used === 0 && needed === 0 && classRule.characters.length > 0 && classRule.max > 0) {
      possibleAdditionalDistinct.push(id);
    }
  }

  const extraDistinctNeeded = Math.max(0, rules.minimumDistinctClasses - guaranteedDistinct.size);
  if (extraDistinctNeeded > possibleAdditionalDistinct.length) return false;
  if (requiredRemaining + extraDistinctNeeded > remaining) return false;
  return maximumRemaining >= remaining;
}

export function hasFeasibleEndpointAssignment(
  length: number,
  rules: NormalizedRules,
  checkForbidden = true,
): boolean {
  if (length === 1) {
    const candidates = intersectCharacters(
      rules.firstCharacter.candidates,
      rules.lastCharacter.candidates,
    );
    for (const character of candidates) {
      if (endpointAssignmentHasCapacity([character], length, rules)) return true;
    }
    return false;
  }

  for (const first of rules.firstCharacter.candidates) {
    for (const last of rules.lastCharacter.candidates) {
      if (length === 2 && !rules.repetition.allowAdjacentDuplicates && first === last) {
        continue;
      }
      if (
        checkForbidden &&
        length === 2 &&
        containsForbiddenSubstring(
          first + last,
          rules.forbiddenSubstrings,
          rules.forbiddenSubstringCaseSensitive,
        )
      ) {
        continue;
      }
      if (endpointAssignmentHasCapacity([first, last], length, rules)) {
        return true;
      }
    }
  }
  return false;
}

export function hasFeasibleAdjacentSequence(length: number, rules: NormalizedRules): boolean {
  if (rules.repetition.allowAdjacentDuplicates) return true;
  let endings = new Set(
    length === 1
      ? intersectCharacters(rules.firstCharacter.candidates, rules.lastCharacter.candidates)
      : rules.firstCharacter.candidates,
  );

  for (let index = 1; index < length; index += 1) {
    const candidates =
      index === length - 1 ? rules.lastCharacter.candidates : rules.availableCharacters;
    const next = new Set<string>();
    for (const candidate of candidates) {
      if ([...endings].some((previous) => previous !== candidate)) next.add(candidate);
    }
    if (next.size === 0) return false;
    endings = next;
  }
  return endings.size > 0;
}

function possibleOutputLengths(rules: NormalizedRules): number[] {
  if (rules.length.mode === "fixed") return [rules.length.fixed];
  if (rules.length.rangeStrategy === "maximum") return [rules.length.max];
  const lengths: number[] = [];
  for (let length = rules.length.min; length <= rules.length.max; length += 1) {
    lengths.push(length);
  }
  return lengths;
}

export function analyzeRules(rulesInput: RulesInput): RuleAnalysis {
  const rules = ensureNormalizedRules(rulesInput);
  const diagnostics: RuleDiagnostic[] = [];
  const seenCodes = new Set<string>();
  const add = (diagnostic: RuleDiagnostic): void => {
    if (seenCodes.has(diagnostic.code)) return;
    seenCodes.add(diagnostic.code);
    diagnostics.push(diagnostic);
  };

  const schemaVersion: number = rulesInput.schemaVersion;
  if (schemaVersion !== 1) {
    add(
      createDiagnostic(
        "error",
        "unsupported-schema-version",
        "presets",
        "当前规则使用了不受支持的数据版本。",
        `规则版本为 ${String(schemaVersion)}，本版本只支持 schemaVersion 1。`,
        "请重新选择内置预设，或使用兼容的规则迁移器导入。",
      ),
    );
  }

  const rawLengthValues =
    rules.length.mode === "fixed" ? [rules.length.fixed] : [rules.length.min, rules.length.max];
  let lengthShapeIsValid = rawLengthValues.every(isValidLength);

  if (!lengthShapeIsValid) {
    add(
      createDiagnostic(
        "error",
        "length-out-of-range",
        "length",
        "密码长度必须是 1–256 之间的整数。",
        "当前长度包含小数、非数字或超出允许范围的值。",
        "请把所有长度字段改为 1–256 之间的整数。",
      ),
    );
  }
  if (
    rules.length.mode === "range" &&
    Number.isFinite(rules.length.min) &&
    Number.isFinite(rules.length.max) &&
    rules.length.min > rules.length.max
  ) {
    lengthShapeIsValid = false;
    add(
      createDiagnostic(
        "error",
        "length-min-greater-than-max",
        "minimum-length",
        "最短长度不能大于最长长度。",
        `当前最短长度为 ${String(rules.length.min)}，最长长度为 ${String(rules.length.max)}。`,
        "请减小最短长度，或增大最长长度。",
      ),
    );
  }

  if (lengthShapeIsValid) {
    if (rules.length.effectiveMin < 8) {
      add(
        createDiagnostic(
          "warning",
          "short-password",
          "length",
          `当前规则允许生成少于 8 位的密码。`,
          "较短密码通常更容易被猜测，部分网站也会拒绝。",
          "如果目标网站允许，建议将最短长度提高到至少 8 位。",
        ),
      );
    }
    if (rules.length.effectiveMax > 64) {
      add(
        createDiagnostic(
          "warning",
          "very-long-password",
          "length",
          `当前规则允许生成超过 64 位的密码。`,
          "部分网站会截断或拒绝过长密码。",
          "请先确认目标网站的最大长度。",
        ),
      );
    }
    if (rules.length.mode === "range") {
      add(
        createDiagnostic(
          "info",
          `range-strategy-${rules.length.rangeStrategy}`,
          "length",
          rules.length.rangeStrategy === "maximum"
            ? `长度范围将始终使用允许的最大值 ${String(rules.length.max)}。`
            : `每次会在 ${String(rules.length.min)}–${String(rules.length.max)} 位的可行长度中安全随机选择。`,
          "这是当前选择的范围长度策略。",
          "如需改变行为，请切换范围策略。",
        ),
      );
    }
  }

  let classCountsAreValid = true;
  if (rules.characterMode === "classes") {
    for (const id of CHARACTER_CLASS_IDS) {
      const classRule = rules.classes[id];
      if (!classRule.enabled) continue;
      if (!isValidCount(classRule.min) || !isValidCount(classRule.max)) {
        classCountsAreValid = false;
        add(
          createDiagnostic(
            "error",
            `class-count-invalid-${id}`,
            `class-${id}`,
            `${CHARACTER_CLASS_LABELS[id]}的最少和最多数量必须是 0–256 之间的整数。`,
            "当前数量包含小数、非数字或超出允许范围的值。",
            "请修正这一类别的数量。",
          ),
        );
      } else if (classRule.min > classRule.max) {
        classCountsAreValid = false;
        add(
          createDiagnostic(
            "error",
            `class-min-greater-than-max-${id}`,
            `class-${id}`,
            `${CHARACTER_CLASS_LABELS[id]}的最少数量不能大于最多数量。`,
            `当前最少为 ${String(classRule.min)}，最多为 ${String(classRule.max)}。`,
            "请减小最少数量，或增大最多数量。",
          ),
        );
      }
      if (classRule.min > 0 && classRule.characters.length === 0) {
        add(
          createDiagnostic(
            "error",
            `required-class-empty-${id}`,
            `class-${id}`,
            `规则要求使用${CHARACTER_CLASS_LABELS[id]}，但该类别没有可用字符。`,
            "该类别的字符已被字符范围或排除规则全部移除。",
            "请恢复至少一个可用字符，或把该类别的最少数量改为 0。",
          ),
        );
      }
    }

    if (rules.classes.symbols.enabled && rules.symbolCharacters.length === 0) {
      add(
        createDiagnostic(
          "error",
          "enabled-symbols-empty",
          "symbol-characters",
          "特殊字符已启用，但特殊字符白名单为空。",
          "输入的字符不是 ASCII 标点、被去重，或已被排除规则全部移除。",
          "请添加至少一个可打印 ASCII 标点，或关闭特殊字符类别。",
        ),
      );
    }

    if (
      !Number.isSafeInteger(rules.minimumDistinctClasses) ||
      rules.minimumDistinctClasses < 0 ||
      rules.minimumDistinctClasses > 4
    ) {
      classCountsAreValid = false;
      add(
        createDiagnostic(
          "error",
          "minimum-distinct-classes-invalid",
          "minimum-distinct-classes",
          "至少使用的字符类别数量必须是 0–4 之间的整数。",
          "当前类别组合数量超出了四个内置类别。",
          "请把类别数量调整为 0–4。",
        ),
      );
    }

    if (classCountsAreValid && lengthShapeIsValid) {
      const enabled = CHARACTER_CLASS_IDS.filter((id) => rules.classes[id].enabled);
      const usableForDistinct = enabled.filter(
        (id) => rules.classes[id].characters.length > 0 && rules.classes[id].max > 0,
      );
      const sumMinimum = enabled.reduce((sum, id) => sum + rules.classes[id].min, 0);
      const sumMaximum = enabled.reduce((sum, id) => sum + rules.classes[id].max, 0);
      const positiveMinimumClasses = enabled.filter((id) => rules.classes[id].min > 0).length;
      const distinctLowerBound =
        sumMinimum + Math.max(0, rules.minimumDistinctClasses - positiveMinimumClasses);

      if (sumMinimum > rules.length.effectiveMax) {
        add(
          createDiagnostic(
            "error",
            "class-minimum-sum-exceeds-length",
            "character-classes",
            `各字符类别最低数量总和为 ${String(sumMinimum)}，超过可用长度 ${String(rules.length.effectiveMax)}。`,
            "密码没有足够位置容纳所有最低数量。",
            "请增加密码长度，或降低一个或多个类别的最低数量。",
          ),
        );
      }
      if (rules.minimumDistinctClasses > usableForDistinct.length) {
        add(
          createDiagnostic(
            "error",
            "distinct-classes-exceed-enabled",
            "minimum-distinct-classes",
            `要求至少使用 ${String(rules.minimumDistinctClasses)} 类字符，但只有 ${String(usableForDistinct.length)} 类可以使用。`,
            "部分类别已关闭、没有可用字符，或最多数量为 0。",
            "请启用更多可用类别，或降低至少使用的类别数量。",
          ),
        );
      }
      if (distinctLowerBound > rules.length.effectiveMax) {
        add(
          createDiagnostic(
            "error",
            "distinct-class-minimum-exceeds-length",
            "minimum-distinct-classes",
            `当前最低数量和类别组合至少需要 ${String(distinctLowerBound)} 个位置。`,
            `密码最多只有 ${String(rules.length.effectiveMax)} 位。`,
            "请增加长度、降低类别最低数量，或减少必须使用的类别数。",
          ),
        );
      }

      const requiredFillLength =
        rules.length.mode === "fixed" || rules.length.rangeStrategy === "maximum"
          ? rules.length.effectiveMax
          : rules.length.effectiveMin;
      if (sumMaximum < requiredFillLength) {
        add(
          createDiagnostic(
            "error",
            "class-maximum-sum-below-length",
            "character-classes",
            `各字符类别最高数量总和为 ${String(sumMaximum)}，不足以填满 ${String(requiredFillLength)} 位密码。`,
            "达到所有类别上限后仍有位置无法填充。",
            "请提高一个或多个类别的最高数量，或缩短密码。",
          ),
        );
      } else if (
        rules.length.mode === "range" &&
        rules.length.rangeStrategy === "random" &&
        sumMaximum < rules.length.effectiveMax
      ) {
        add(
          createDiagnostic(
            "info",
            "range-partially-limited-by-class-maxima",
            "character-classes",
            `类别最高数量使可行长度最多为 ${String(sumMaximum)} 位。`,
            "更长的范围值无法由当前类别上限填满。",
            "如需覆盖完整长度范围，请提高类别上限。",
          ),
        );
      }
    }
  } else if (rules.customCharacters.length === 0) {
    add(
      createDiagnostic(
        "error",
        "custom-character-set-empty",
        "custom-characters",
        "自定义字符集没有任何可用字符。",
        "输入为空、包含非 ASCII 控制字符，或已被排除规则全部移除。",
        "请添加至少一个可打印 ASCII 字符，或减少排除字符。",
      ),
    );
  }

  if (rules.availableCharacters.length === 0) {
    add(
      createDiagnostic(
        "error",
        "no-available-characters",
        rules.characterMode === "custom" ? "custom-characters" : "character-classes",
        "当前规则没有任何可用于生成密码的字符。",
        "所有类别均被关闭，或所有字符均被排除。",
        "请启用一个含有可用字符的类别，或恢复自定义字符。",
      ),
    );
  }
  if (rules.firstCharacter.candidates.length === 0) {
    add(
      createDiagnostic(
        "error",
        "first-character-empty",
        "first-character",
        "首字符规则没有任何候选字符。",
        "首字符要求的类别已关闭或相关字符已全部被排除。",
        "请放宽首字符规则，或恢复至少一个符合条件的字符。",
      ),
    );
  }
  if (rules.lastCharacter.candidates.length === 0) {
    add(
      createDiagnostic(
        "error",
        "last-character-empty",
        "last-character",
        "末字符规则没有任何候选字符。",
        "末字符要求的类别已关闭或相关字符已全部被排除。",
        "请放宽末字符规则，或恢复至少一个符合条件的字符。",
      ),
    );
  }

  const occurrenceLimit = rules.repetition.maxOccurrencesPerCharacter;
  if (occurrenceLimit !== null && (!Number.isSafeInteger(occurrenceLimit) || occurrenceLimit < 1)) {
    add(
      createDiagnostic(
        "error",
        "max-occurrences-invalid",
        "repetition",
        "每个字符的最多出现次数必须是大于 0 的整数。",
        "0 次或非整数无法用于填充密码。",
        "请填写至少 1，或关闭出现次数限制。",
      ),
    );
  } else if (lengthShapeIsValid && rules.availableCharacters.length > 0) {
    const effectiveOccurrenceLimit = occurrenceLimit ?? Number.POSITIVE_INFINITY;
    const capacity = rules.availableCharacters.length * effectiveOccurrenceLimit;
    const requiredLength =
      rules.length.mode === "fixed" || rules.length.rangeStrategy === "maximum"
        ? rules.length.effectiveMax
        : rules.length.effectiveMin;
    if (capacity < requiredLength) {
      add(
        createDiagnostic(
          "error",
          occurrenceLimit === 1
            ? "unique-characters-insufficient"
            : "occurrence-capacity-insufficient",
          "repetition",
          occurrenceLimit === 1
            ? `不允许重复，但只有 ${String(rules.availableCharacters.length)} 个可用字符，无法生成 ${String(requiredLength)} 位密码。`
            : `字符出现次数上限只能提供 ${String(capacity)} 个位置，无法生成 ${String(requiredLength)} 位密码。`,
          "可用字符数量与每字符出现上限的乘积小于密码长度。",
          "请增加可用字符、提高出现次数上限，或缩短密码。",
        ),
      );
    }
  }

  const canCheckEndpoints =
    lengthShapeIsValid &&
    classCountsAreValid &&
    rules.availableCharacters.length > 0 &&
    rules.firstCharacter.candidates.length > 0 &&
    rules.lastCharacter.candidates.length > 0 &&
    (occurrenceLimit === null || (Number.isSafeInteger(occurrenceLimit) && occurrenceLimit >= 1));

  if (canCheckEndpoints) {
    const lengths = possibleOutputLengths(rules);
    const anyFeasible = lengths.some(
      (length) =>
        hasFeasibleEndpointAssignment(length, rules) && hasFeasibleAdjacentSequence(length, rules),
    );
    if (!anyFeasible) {
      const forbiddenOnly = lengths.some(
        (length) =>
          length === 2 &&
          hasFeasibleEndpointAssignment(length, rules, false) &&
          !hasFeasibleEndpointAssignment(length, rules, true),
      );
      add(
        forbiddenOnly
          ? createDiagnostic(
              "error",
              "only-result-is-forbidden",
              "forbidden-substrings",
              "所有可构造的结果都包含禁止片段。",
              "当前长度、字符集与首尾规则只留下了被禁止的组合。",
              "请放宽字符集或位置规则，或移除对应禁止片段。",
            )
          : createDiagnostic(
              "error",
              "position-count-conflict",
              "first-character",
              "首尾位置规则与字符数量或重复限制互相冲突。",
              "首尾候选会超过某类别的固定数量，或占用满足最低数量所需的位置。",
              "请放宽首尾规则、类别数量或重复限制。",
            ),
      );
    }

    const singleTargetLength =
      rules.length.mode === "fixed" || rules.length.rangeStrategy === "maximum"
        ? rules.length.effectiveMax
        : null;
    if (singleTargetLength !== null) {
      let uniqueValue: string | null = null;
      if (singleTargetLength === 1) {
        const candidates = intersectCharacters(
          rules.firstCharacter.candidates,
          rules.lastCharacter.candidates,
        );
        if (candidates.length === 1) uniqueValue = candidates;
      } else if (
        rules.availableCharacters.length === 1 &&
        rules.firstCharacter.candidates === rules.availableCharacters &&
        rules.lastCharacter.candidates === rules.availableCharacters
      ) {
        uniqueValue = rules.availableCharacters.repeat(singleTargetLength);
      }
      if (
        uniqueValue !== null &&
        containsForbiddenSubstring(
          uniqueValue,
          rules.forbiddenSubstrings,
          rules.forbiddenSubstringCaseSensitive,
        )
      ) {
        add(
          createDiagnostic(
            "error",
            "only-result-is-forbidden",
            "forbidden-substrings",
            "当前规则唯一可构造的结果包含禁止片段。",
            "字符集、长度和位置限制把输出收窄为一个被禁止的值。",
            "请增加可用字符、改变长度，或移除对应禁止片段。",
          ),
        );
      }
    }
  }

  if (rules.characterMode === "classes") {
    const normalizedSymbols = sanitizePrintableAscii(rulesInput.symbolCharacters, {
      allowSpace: false,
      punctuationOnly: true,
    });
    if (normalizedSymbols.length < new Set(rulesInput.symbolCharacters).size) {
      add(
        createDiagnostic(
          "info",
          "symbol-input-normalized",
          "symbol-characters",
          "特殊字符输入已去重，并忽略空格、控制字符或非 ASCII 标点。",
          "v1.0 的特殊字符白名单只接受可打印 ASCII 标点。",
          "请查看界面显示的最终可用字符数量。",
        ),
      );
    }
  }

  const errors = diagnostics.filter(({ severity }) => severity === "error");
  const warnings = diagnostics.filter(({ severity }) => severity === "warning");
  const infos = diagnostics.filter(({ severity }) => severity === "info");
  return {
    normalizedRules: rules,
    diagnostics,
    isValid: errors.length === 0,
    errors,
    warnings,
    infos,
  };
}
