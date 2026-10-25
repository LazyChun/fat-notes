import * as monaco from "monaco-editor";

/**
 * Monaco 的 editor.setTheme 会改全局配色，后挂载的编辑器会盖掉先挂载的。
 * Code / 终端卡片各自有浅色/深色，所以这里把语法色锁进一份固定的哨兵主题，
 * 再用更高优先级的 CSS 按容器类名分别还原 vs / vs-dark。
 * 其它地方的编辑器仍然走原来的 setTheme，只更新那份不带容器类名的底色。
 */

export const CODE_MONACO_THEME = "fat-code-keep";

export const codeThemeClassName = {
  light: "code-theme-light",
  dark: "code-theme-dark",
} as const;

const SENTINEL_THEME = "fat-code-sentinel";

interface TokenColor {
  token: string;
  light: string;
  dark: string;
  sentinel: string;
}

interface ThemeService {
  setTheme: (themeName: string) => void;
}

// 与 monaco 内置 vs / vs-dark 的 token 规则对齐。某一侧没有单独规则时，用它在该主题里实际继承到的颜色。
const TOKEN_COLORS: Array<[string, string, string]> = [
  ["", "000000", "D4D4D4"],
  ["invalid", "cd3131", "f44747"],
  ["variable", "001188", "74B0DF"],
  ["variable.predefined", "4864AA", "4864AA"],
  ["variable.parameter", "001188", "9CDCFE"],
  ["constant", "dd0000", "569CD6"],
  ["comment", "008000", "608B4E"],
  ["number", "098658", "B5CEA8"],
  ["number.hex", "3030c0", "5BB498"],
  ["regexp", "800000", "B46695"],
  ["annotation", "808080", "cc6666"],
  ["type", "008080", "3DC9B0"],
  ["delimiter", "000000", "DCDCDC"],
  ["delimiter.html", "383838", "808080"],
  ["delimiter.xml", "0000FF", "808080"],
  ["tag", "800000", "569CD6"],
  ["tag.id.pug", "4F76AC", "4F76AC"],
  ["tag.class.pug", "4F76AC", "4F76AC"],
  ["meta.scss", "800000", "A79873"],
  ["meta.tag", "000000", "CE9178"],
  ["metatag", "e00000", "DD6A6F"],
  ["metatag.content.html", "FF0000", "9CDCFE"],
  ["metatag.html", "808080", "569CD6"],
  ["metatag.xml", "808080", "569CD6"],
  ["key", "863B00", "9CDCFE"],
  ["string.key.json", "A31515", "9CDCFE"],
  ["string.value.json", "0451A5", "CE9178"],
  ["attribute.name", "FF0000", "9CDCFE"],
  ["attribute.value", "0451A5", "CE9178"],
  ["attribute.value.number", "098658", "CE9178"],
  ["attribute.value.number.css", "098658", "B5CEA8"],
  ["attribute.value.unit", "098658", "CE9178"],
  ["attribute.value.unit.css", "098658", "B5CEA8"],
  ["attribute.value.hex.css", "0451A5", "D4D4D4"],
  ["attribute.value.html", "0000FF", "CE9178"],
  ["attribute.value.xml", "0000FF", "CE9178"],
  ["string", "A31515", "CE9178"],
  ["string.html", "0000FF", "CE9178"],
  ["string.sql", "FF0000", "FF0000"],
  ["string.yaml", "0451A5", "CE9178"],
  ["keyword", "0000FF", "569CD6"],
  ["keyword.json", "0451A5", "CE9178"],
  ["keyword.flow", "AF00DB", "C586C0"],
  ["keyword.flow.scss", "0000FF", "569CD6"],
  ["operator.scss", "666666", "909090"],
  ["operator.sql", "778899", "778899"],
  ["operator.swift", "666666", "909090"],
  ["predefined.sql", "C700C7", "FF00FF"],
];

const FONT_RULES: monaco.editor.ITokenThemeRule[] = [
  { token: "emphasis", fontStyle: "italic" },
  { token: "strong", fontStyle: "bold" },
  { token: "metatag.php", fontStyle: "bold" },
];

let state: "idle" | "pending" | "ready" | "failed" = "idle";

export function ensureCodeEditorThemes(): boolean {
  if (state === "ready") return true;
  if (state === "failed" || state === "pending") return false;
  if (typeof document === "undefined" || !document.body || !document.head) {
    return false;
  }
  state = "pending";
  try {
    install();
    state = "ready";
    return true;
  } catch (error) {
    state = "failed";
    console.error("Code editor theme isolation failed", error);
    return false;
  }
}

function install() {
  const tokens = TOKEN_COLORS.map<TokenColor>((item, index) => ({
    token: item[0],
    light: item[1],
    dark: item[2],
    sentinel: (index + 1).toString(16).padStart(6, "0"),
  }));
  const host = document.createElement("div");
  host.style.cssText =
    "position:fixed;left:-9999px;top:0;width:80px;height:40px;overflow:hidden;pointer-events:none;";
  document.body.appendChild(host);
  let editor: monaco.editor.IStandaloneCodeEditor | null = null;
  let restoreTheme: "vs" | "vs-dark" | null = null;
  try {
    editor = monaco.editor.create(host, {
      value: "",
      language: "plaintext",
      minimap: { enabled: false },
      automaticLayout: false,
      scrollBeyondLastLine: false,
      // 系统高对比度会绕过 setTheme，直接换掉哨兵主题，令牌色号就对不上了
      autoDetectHighContrast: false,
    });
    const initialKind = detectThemeKind(readThemeCss());
    restoreTheme = initialKind;
    monaco.editor.setTheme("vs");
    const lightCss = readThemeCss();
    monaco.editor.setTheme("vs-dark");
    const darkCss = readThemeCss();
    if (
      !lightCss.includes("--vscode-editor-background") ||
      !darkCss.includes("--vscode-editor-background")
    ) {
      throw new Error("missing monaco theme css");
    }
    monaco.editor.defineTheme(SENTINEL_THEME, {
      base: "vs-dark",
      inherit: false,
      rules: [
        ...FONT_RULES,
        ...tokens.map((item) => ({
          token: item.token,
          foreground: item.sentinel,
        })),
      ],
      colors: {
        "editor.background": "#1E1E1E",
        "editor.foreground": "#D4D4D4",
      },
    });
    monaco.editor.setTheme(SENTINEL_THEME);
    const mtkBySentinel = parseTokenClasses(readThemeCss());
    const matched = tokens.filter((item) => mtkBySentinel.has(item.sentinel));
    if (matched.length < tokens.length) {
      throw new Error("sentinel token classes were not generated");
    }
    const sheets = {
      light: buildSheet(
        lightCss,
        codeThemeClassName.light,
        tokens,
        mtkBySentinel,
        "light",
      ),
      dark: buildSheet(
        darkCss,
        codeThemeClassName.dark,
        tokens,
        mtkBySentinel,
        "dark",
      ),
      lightBase: buildSheet(lightCss, null, tokens, mtkBySentinel, "light"),
      darkBase: buildSheet(darkCss, null, tokens, mtkBySentinel, "dark"),
    };
    const style = document.createElement("style");
    style.id = "fat-code-editor-theme";
    const applyBase = (kind: "vs" | "vs-dark") => {
      const base = kind === "vs" ? sheets.lightBase : sheets.darkBase;
      style.textContent = `${base}\n${sheets.light}\n${sheets.dark}`;
      document.head.appendChild(style);
    };
    applyBase(initialKind);
    lockThemeService(editor, applyBase);
    restoreTheme = null;
  } finally {
    if (restoreTheme) {
      try {
        monaco.editor.setTheme(restoreTheme);
      } catch {
        // 回滚失败时保留哨兵主题，避免把异常再抛出去盖住真正的原因
      }
    }
    try {
      editor?.dispose();
    } catch {
      // 探测用的临时编辑器销毁失败不影响已经装好的主题
    }
    host.remove();
  }
}

function lockThemeService(
  editor: monaco.editor.IStandaloneCodeEditor,
  applyBase: (kind: "vs" | "vs-dark") => void,
) {
  const service = (
    editor as monaco.editor.IStandaloneCodeEditor & {
      _standaloneThemeService?: ThemeService;
    }
  )._standaloneThemeService;
  if (!service) {
    throw new Error("monaco theme service is unavailable");
  }
  const rawSetTheme = service.setTheme.bind(service);
  service.setTheme = (themeName: string) => {
    if (themeName === SENTINEL_THEME) {
      rawSetTheme(themeName);
      return;
    }
    if (themeName === CODE_MONACO_THEME) return;
    applyBase(normalizeTheme(themeName));
  };
}

function normalizeTheme(themeName: string): "vs" | "vs-dark" {
  if (
    themeName === "vs" ||
    themeName === "light" ||
    themeName === "hc-light"
  ) {
    return "vs";
  }
  return "vs-dark";
}

function readThemeCss() {
  return document.querySelector("style.monaco-colors")?.textContent || "";
}

function detectThemeKind(css: string): "vs" | "vs-dark" {
  const matched = css.match(/--vscode-editor-background:\s*([^;]+)/i);
  const value = (matched?.[1] || "").trim().toLowerCase();
  if (
    value === "#1e1e1e" ||
    value === "#000000" ||
    value.includes("30, 30, 30") ||
    value.includes("0, 0, 0")
  ) {
    return "vs-dark";
  }
  return "vs";
}

function parseTokenClasses(css: string) {
  const result = new Map<string, string>();
  forEachRule(css, (selector, body) => {
    const matched = selector.match(/^\.mtk(\d+)$/);
    if (!matched) return;
    const color = body.match(/color:\s*(#[0-9a-fA-F]{6})/i);
    if (!color) return;
    result.set(color[1].slice(1).toLowerCase(), `mtk${matched[1]}`);
  });
  return result;
}

function buildSheet(
  css: string,
  scope: string | null,
  tokens: TokenColor[],
  mtkBySentinel: Map<string, string>,
  kind: "light" | "dark",
) {
  const rules: string[] = [];
  forEachRule(css, (selector, body) => {
    if (selector.includes("@") || body.includes("url(")) return;
    if (isStockTokenColor(selector)) return;
    const nextSelector = scope ? prefixSelector(selector, scope) : selector;
    if (!nextSelector) return;
    rules.push(`${nextSelector}{${body}}`);
  });
  tokens.forEach((item) => {
    const className = mtkBySentinel.get(item.sentinel);
    if (!className) return;
    const color = kind === "light" ? item.light : item.dark;
    const selector = scope ? `.${scope} .${className}` : `.${className}`;
    rules.push(`${selector}{color:#${color};}`);
  });
  return rules.join("\n");
}

function prefixSelector(selector: string, scope: string) {
  return selector
    .split(",")
    .map((part) => {
      const trimmed = part.trim();
      if (!trimmed) return "";
      return `.${scope} ${trimmed}`;
    })
    .filter(Boolean)
    .join(",");
}

function isStockTokenColor(selector: string) {
  const parts = selector
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 && parts.every((part) => /^\.mtk\d+$/.test(part));
}

function forEachRule(
  css: string,
  visit: (selector: string, body: string) => void,
) {
  let cursor = 0;
  while (cursor < css.length) {
    const open = css.indexOf("{", cursor);
    if (open < 0) return;
    const close = css.indexOf("}", open + 1);
    if (close < 0) return;
    const selector = css.slice(cursor, open).trim();
    const body = css.slice(open + 1, close);
    if (selector) visit(selector, body);
    cursor = close + 1;
  }
}
