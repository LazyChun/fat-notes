export type TerminalShell = "powershell" | "cmd" | "bash";

export const TERMINAL_OUT_KEYS = ["stdout", "stderr", "exitCode", "cwd"];

export const DEFAULT_TERMINAL_POWERSHELL = `# 联动进来的值用 $变量名 引用，例如 $name
Write-Output "Hello"
`;

export const DEFAULT_TERMINAL_CMD = `rem 联动进来的值用 $变量名 引用，例如 $name
echo Hello
`;

export const DEFAULT_TERMINAL_BASH = `# 联动进来的值用 $变量名 引用，例如 $name
echo "Hello"
`;

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

export const normalizeTerminalShell = (shell?: string): TerminalShell => {
  if (shell === "cmd" || shell === "bash") return shell;
  return "powershell";
};

export const terminalSourceOf = (
  conf: { powershell?: string; cmd?: string; bash?: string } | undefined,
  shell: TerminalShell,
) => {
  if (shell === "cmd") return conf?.cmd || DEFAULT_TERMINAL_CMD;
  if (shell === "bash") return conf?.bash || DEFAULT_TERMINAL_BASH;
  return conf?.powershell || DEFAULT_TERMINAL_POWERSHELL;
};

const stringifyTerminalValue = (value: unknown) => {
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

const quoteTerminalValue = (value: string, shell: TerminalShell) => {
  if (shell === "powershell") {
    return `'${value.replace(/'/g, "''")}'`;
  }
  if (shell === "cmd") {
    return `"${value.replace(/"/g, '""').replace(/%/g, "%%")}"`;
  }
  return `'${value.replace(/'/g, `'\\''`)}'`;
};

// 只替换联动进来的变量名，命令里的 $PWD 这类 shell 变量保持原样
export const substituteTerminalVars = (
  script: string,
  inputs: Record<string, unknown>,
  shell: TerminalShell,
) => {
  const keys = Object.keys(inputs || {})
    .filter((key) => IDENTIFIER.test(key))
    .sort((a, b) => b.length - a.length);
  if (!keys.length || !script) return script;
  const pattern = new RegExp(
    keys.map((key) => `\\$\\{${key}\\}|\\$${key}\\b`).join("|"),
    "g",
  );
  return script.replace(pattern, (match) => {
    const key = match.startsWith("${") ? match.slice(2, -1) : match.slice(1);
    return quoteTerminalValue(stringifyTerminalValue(inputs[key]), shell);
  });
};

export const clampTerminalTimeout = (timeout?: number) => {
  const value = Number(timeout);
  if (!Number.isFinite(value) || value <= 0) return 60;
  return Math.min(600, Math.max(1, Math.round(value)));
};
