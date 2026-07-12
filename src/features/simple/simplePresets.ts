import { createDefaultRules } from "../../core";
import type { PasswordRules } from "../../core/types";

export interface SimplePreset {
  id: "general" | "easy" | "alphanumeric" | "strong";
  name: string;
  description: string;
  rules: PasswordRules;
}

const general = createDefaultRules();
general.length.fixed = 18;
general.length.min = 18;
general.length.max = 18;

const easy = createDefaultRules();
easy.length.fixed = 16;
easy.length.min = 16;
easy.length.max = 16;
easy.classes.symbols = { enabled: false, min: 0, max: 0 };
easy.minimumDistinctClasses = 3;
easy.firstCharacter = { type: "any" };

const alphanumeric = createDefaultRules();
alphanumeric.length.fixed = 18;
alphanumeric.length.min = 18;
alphanumeric.length.max = 18;
alphanumeric.classes.symbols = { enabled: false, min: 0, max: 0 };
alphanumeric.minimumDistinctClasses = 3;

const strong = createDefaultRules();
strong.length.fixed = 24;
strong.length.min = 24;
strong.length.max = 24;
strong.repetition.allowAdjacentDuplicates = false;

export const SIMPLE_PRESETS: SimplePreset[] = [
  {
    id: "general",
    name: "通用密码",
    description: "18 位 · 大小写、数字与常见符号",
    rules: general,
  },
  {
    id: "easy",
    name: "容易输入",
    description: "16 位 · 字母与数字 · 不含易混淆字符",
    rules: easy,
  },
  {
    id: "alphanumeric",
    name: "无特殊符号",
    description: "18 位 · 大小写与数字",
    rules: alphanumeric,
  },
  {
    id: "strong",
    name: "高强度",
    description: "24 位 · 四类字符 · 相同字符不相邻",
    rules: strong,
  },
];

export const DEFAULT_PASSWORD_RULES: PasswordRules = general;

export const SIMPLE_RULE_FACTS = [
  "首字符必须为字母",
  "特殊字符只使用 ! @ # $ % * - _",
  "排除易混淆字符 0 O 1 I l |",
];
