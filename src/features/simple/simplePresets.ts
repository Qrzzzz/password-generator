import { createDefaultRules } from "../../core";
import type { PasswordRules } from "../../core/types";

export interface SimplePreset {
  id: "general" | "alphanumeric" | "long";
  name: string;
  description: string;
  rules: PasswordRules;
}

const general = createDefaultRules();
const alphanumeric = createDefaultRules();
alphanumeric.classes.symbols = { enabled: false, min: 0, max: 0 };
alphanumeric.minimumDistinctClasses = 3;
const longer = createDefaultRules();
longer.length.fixed = 24;
longer.length.min = 24;
longer.length.max = 24;

export const SIMPLE_PRESETS: SimplePreset[] = [
  {
    id: "general",
    name: "通用",
    description: "16 位 · 大小写、数字与常见符号 · 排除易混淆字符",
    rules: general,
  },
  {
    id: "alphanumeric",
    name: "仅字母数字",
    description: "16 位 · 大小写与数字 · 不使用符号",
    rules: alphanumeric,
  },
  {
    id: "long",
    name: "更长密码",
    description: "24 位 · 大小写、数字与常见符号",
    rules: longer,
  },
];

export const DEFAULT_PASSWORD_RULES: PasswordRules = general;

export const SIMPLE_RULE_FACTS = [
  "首字符必须为字母",
  "特殊字符只使用 ! @ # $ % * - _",
  "排除易混淆字符 0 O 1 I l |",
];
