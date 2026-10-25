/**
 * Code 卡片的出参解析与运行结果转换。
 * return 对象的字段名就是联动出参。
 */

const JS_RESERVED = new Set([
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "new",
  "null",
  "return",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
  "enum",
  "await",
  "let",
  "static",
  "implements",
  "package",
  "arguments",
  "params",
  "console",
]);

export const DEFAULT_CODE_JAVASCRIPT = `// params 是联动传入的变量，也可以直接写变量名
// console.log 会输出到终端
// return 的字段会成为联动出参
console.log(params);
return {};
`;

export const DEFAULT_CODE_PYTHON = `# params 是联动传入的变量，也可以直接写变量名
# print 会输出到终端
# return 的字段会成为联动出参
print(params)
return {}
`;

const isIdentBoundary = (source: string, index: number, length: number) => {
  const prev = source[index - 1];
  const next = source[index + length];
  if (prev && /[\w$]/.test(prev)) return false;
  if (next && /[\w$]/.test(next)) return false;
  return true;
};

const skipQuoted = (source: string, index: number) => {
  const quote = source[index];
  let i = index + 1;
  while (i < source.length) {
    if (source[i] === "\\") {
      i += 2;
      continue;
    }
    if (source[i] === quote) return i + 1;
    i++;
  }
  return source.length;
};

const readQuoted = (source: string, index: number) => {
  const quote = source[index];
  let i = index + 1;
  let value = "";
  while (i < source.length) {
    if (source[i] === "\\") {
      value += source[i + 1] || "";
      i += 2;
      continue;
    }
    if (source[i] === quote) {
      return { value, next: i + 1 };
    }
    value += source[i];
    i++;
  }
  return null;
};

const skipBracket = (source: string, index: number) => {
  const open = source[index];
  const close = open === "(" ? ")" : open === "[" ? "]" : "}";
  let depth = 0;
  let i = index;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "'" || ch === '"') {
      i = skipQuoted(source, i);
      continue;
    }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return i + 1;
    }
    i++;
  }
  return source.length;
};

const readReturnObjectKeys = (source: string, start: number) => {
  let i = start;
  while (i < source.length && /\s/.test(source[i])) i++;
  if (source[i] !== "{") return [];
  i++;
  const keys: string[] = [];
  let depth = 1;
  let expectKey = true;
  while (i < source.length && depth > 0) {
    const ch = source[i];
    if (ch === "'" || ch === '"') {
      if (depth === 1 && expectKey) {
        const parsed = readQuoted(source, i);
        if (parsed) {
          if (parsed.value) keys.push(parsed.value);
          i = parsed.next;
          expectKey = false;
          continue;
        }
      }
      i = skipQuoted(source, i);
      continue;
    }
    if (ch === "(" || ch === "[") {
      i = skipBracket(source, i);
      continue;
    }
    if (ch === "{") {
      depth++;
      i++;
      continue;
    }
    if (ch === "}") {
      depth--;
      i++;
      if (depth === 1) expectKey = true;
      continue;
    }
    if (depth === 1 && ch === ",") {
      expectKey = true;
      i++;
      continue;
    }
    if (depth === 1 && ch === ":") {
      expectKey = false;
      i++;
      continue;
    }
    if (depth === 1 && expectKey && /[A-Za-z_$]/.test(ch)) {
      const matched = /^[A-Za-z_$][\w$]*/.exec(source.slice(i));
      if (matched) {
        keys.push(matched[0]);
        i += matched[0].length;
        expectKey = false;
        continue;
      }
    }
    i++;
  }
  return keys;
};

// 从 return { ... } 里取出字段名，供联动出参下拉使用
export const extractReturnKeys = (source: string) => {
  const keys: string[] = [];
  const seen = new Set<string>();
  let i = 0;
  let state: "code" | "sq" | "dq" | "line" | "block" | "hash" = "code";
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (state === "line" || state === "hash") {
      if (ch === "\n") state = "code";
      i++;
      continue;
    }
    if (state === "block") {
      if (ch === "*" && next === "/") {
        state = "code";
        i += 2;
        continue;
      }
      i++;
      continue;
    }
    if (state === "sq" || state === "dq") {
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if ((state === "sq" && ch === "'") || (state === "dq" && ch === '"')) {
        state = "code";
      }
      i++;
      continue;
    }
    if (
      (ch === '"' || ch === "'") &&
      source.startsWith(ch + ch + ch, i)
    ) {
      const quote = ch + ch + ch;
      const end = source.indexOf(quote, i + 3);
      i = end === -1 ? source.length : end + 3;
      continue;
    }
    if (ch === "'") {
      state = "sq";
      i++;
      continue;
    }
    if (ch === '"') {
      state = "dq";
      i++;
      continue;
    }
    if (ch === "/" && next === "/") {
      state = "line";
      i += 2;
      continue;
    }
    if (ch === "/" && next === "*") {
      state = "block";
      i += 2;
      continue;
    }
    if (ch === "#") {
      state = "hash";
      i++;
      continue;
    }
    if (source.startsWith("return", i) && isIdentBoundary(source, i, 6)) {
      readReturnObjectKeys(source, i + 6).forEach((key) => {
        if (!key || seen.has(key)) return;
        seen.add(key);
        keys.push(key);
      });
      i += 6;
      continue;
    }
    i++;
  }
  return keys;
};

export const getCodeBlockSource = (blockItem?: {
  options?: { code?: BlockOptions.CodeCard };
}) => {
  const conf = blockItem?.options?.code;
  if (conf?.language === "python") {
    return conf.python || "";
  }
  return conf?.javascript || "";
};

// 代码里能解析出 return 字段时用字段名；否则用上一次运行记下的字段
export const getCodeBlockOutKeys = (blockItem?: {
  options?: { code?: BlockOptions.CodeCard };
}) => {
  const parsed = extractReturnKeys(getCodeBlockSource(blockItem));
  if (parsed.length) return parsed;
  return (blockItem?.options?.code?.outKeys || []).filter(
    (key: string) => !!key,
  );
};

const stringifyCodeValue = (value: unknown) => {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

// 把 return 结果收成联动出参。对象用字段名，其它值收成 result
export const toCodeOutputDimensions = (result: unknown) => {
  if (result === undefined || result === null) return {};
  const source =
    typeof result === "object" && !Array.isArray(result)
      ? (result as Record<string, unknown>)
      : { result };
  const dims: Record<string, string> = {};
  Object.entries(source).forEach(([key, value]) => {
    const name = String(key || "").trim();
    if (!name) return;
    dims[name] = stringifyCodeValue(value);
  });
  return dims;
};

// 联动值经常是字符串。能还原成 JSON 时还原，方便代码里直接当对象或数字用
export const coerceCodeValue = (value: unknown) => {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (!text) return value;
  try {
    return JSON.parse(text);
  } catch {
    return value;
  }
};

export const isJsBindingName = (name: string) => {
  return /^[A-Za-z_$][\w$]*$/.test(name) && !JS_RESERVED.has(name);
};
