import React, { useEffect, useMemo, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import styles from "./TermianlPanel.less";

// Keep tool id constant in sync with backend
// (src/services/fatMcpService/fatMcpService.py -> system.terminal.exec)
export const TERMINAL_TOOL_ID = "system.terminal.exec";
export const TERMINAL_TOOL_NAME_NORMALIZED = "system_terminal_exec";

export interface TerminalExecResult {
  success?: boolean;
  command?: string;
  cwd?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number;
  error?: string;
}

interface TermianlPanelProps {
  command?: string;
  cwd?: string;
  timeout?: number;
  result?: TerminalExecResult;
  raw?: string;
  /** xterm rows, default auto-calculated by content (min 3, max 20) */
  rows?: number;
  /** xterm cols, default 100 */
  cols?: number;
}

// ---- Helpers ----

const safeString = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  try {
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v);
  }
};

/** Detect whether a tool call/result refers to the built-in terminal tool. */
export const isTerminalToolName = (name: unknown): boolean => {
  const s = String(name || "").trim();
  if (!s) return false;
  return (
    s === TERMINAL_TOOL_ID ||
    s === TERMINAL_TOOL_NAME_NORMALIZED ||
    s.toLowerCase() === "execterminalcmd"
  );
};

/**
 * Parse the content returned by agent_tool_provider for the terminal tool.
 * The content is a JSON string of shape `{entry, result}` where result is
 * the dict returned by execTerminalCmd.
 */
export const parseTerminalResultContent = (
  content: unknown,
): TerminalExecResult | null => {
  if (!content) return null;
  let obj: unknown = content;
  if (typeof content === "string") {
    try {
      obj = JSON.parse(content);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== "object") return null;
  const anyObj = obj as Record<string, unknown>;
  const inner =
    anyObj.result && typeof anyObj.result === "object"
      ? (anyObj.result as Record<string, unknown>)
      : anyObj;
  if (
    "stdout" in inner ||
    "stderr" in inner ||
    "exitCode" in inner ||
    "command" in inner
  ) {
    return inner as TerminalExecResult;
  }
  return null;
};

// ANSI escape helpers (xterm.js supports standard ANSI SGR)
const ANSI = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  gray: "\x1b[90m",
  bold: "\x1b[1m",
};

/** Normalize text for xterm write: ensure CRLF line endings. */
const CR = String.fromCharCode(13);
const LF = String.fromCharCode(10);
const toCRLF = (text: string): string => {
  if (!text) return "";
  // Normalize any CRLF/LF to LF first, then replace LF with CRLF
  const normalized = text
    .split(CR + LF)
    .join(LF)
    .split(CR)
    .join(LF);
  return normalized.split(LF).join(CR + LF);
};

/** Build the full payload written into the xterm. */
const buildTerminalPayload = (
  command: string,
  cwd: string,
  hasResult: boolean,
  stdout: string,
  stderr: string,
  error: string,
  timeout: number | undefined,
  success: boolean | undefined,
  exitCode: number | undefined,
): string => {
  const parts: string[] = [];

  if (cwd) {
    parts.push(`${ANSI.gray}[cwd] ${cwd}${ANSI.reset}\r\n`);
  }
  if (command) {
    parts.push(`${ANSI.green}${ANSI.bold}$ ${ANSI.reset}${command}\r\n`);
  } else {
    parts.push(`${ANSI.gray}(waiting for command...)${ANSI.reset}\r\n`);
  }
  if (!hasResult && typeof timeout === "number") {
    parts.push(`${ANSI.gray}timeout: ${timeout}s${ANSI.reset}\r\n`);
  }

  if (hasResult) {
    if (stdout) parts.push(toCRLF(stdout) + "\r\n");
    if (stderr) {
      parts.push(`${ANSI.yellow}${toCRLF(stderr)}${ANSI.reset}\r\n`);
    }
    if (error) {
      parts.push(`${ANSI.red}[error] ${toCRLF(error)}${ANSI.reset}\r\n`);
    }
    if (!stdout && !stderr && !error) {
      parts.push(`${ANSI.gray}(no output)${ANSI.reset}\r\n`);
    }
    const statusColor = success ? ANSI.green : ANSI.red;
    const statusText = success ? "✓ success" : "✗ failed";
    const exitPart = typeof exitCode === "number" ? ` (exit ${exitCode})` : "";
    parts.push(`${statusColor}${statusText}${exitPart}${ANSI.reset}\r\n`);
  }

  return parts.join("");
};

const countRows = (text: string, cols: number): number => {
  if (!text) return 0;
  let rows = 0;
  // Strip ANSI sequences for length measurement
  const stripped = text.replace(/\x1b\[[0-9;]*m/g, "");
  for (const line of stripped.split("\r\n")) {
    rows += Math.max(1, Math.ceil(line.length / Math.max(1, cols)));
  }
  return rows;
};

// ---- Component ----

const TermianlPanel: React.FC<TermianlPanelProps> = ({
  command,
  cwd,
  timeout,
  result,
  raw,
  rows,
  cols = 100,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);

  const hasResult = !!result;
  const effectiveCommand = command || result?.command || "";
  const effectiveCwd = cwd || result?.cwd || "";
  const stdout = safeString(result?.stdout);
  const stderr = safeString(result?.stderr);
  const exitCode = result?.exitCode;
  const error = result?.error || "";
  const success =
    typeof result?.success === "boolean"
      ? result.success
      : typeof exitCode === "number"
        ? exitCode === 0
        : undefined;

  const payload = useMemo(
    () =>
      buildTerminalPayload(
        effectiveCommand,
        effectiveCwd,
        hasResult,
        stdout,
        stderr,
        error,
        timeout,
        success,
        exitCode,
      ),
    [
      effectiveCommand,
      effectiveCwd,
      hasResult,
      stdout,
      stderr,
      error,
      timeout,
      success,
      exitCode,
    ],
  );

  const effectiveRows = useMemo(() => {
    if (typeof rows === "number" && rows > 0) return rows;
    const n = countRows(payload, cols);
    return Math.min(20, Math.max(3, n));
  }, [rows, cols, payload]);

  // Init xterm once
  useEffect(() => {
    if (!containerRef.current) return;
    const term = new Terminal({
      disableStdin: true,
      convertEol: true,
      cursorBlink: false,
      cursorStyle: "bar",
      cursorInactiveStyle: "none",
      fontSize: 12,
      fontFamily: 'Menlo, Monaco, Consolas, "Courier New", monospace',
      rows: effectiveRows,
      cols,
      theme: {
        background: "#1e1e1e",
        foreground: "#d4d4d4",
        cursor: "#1e1e1e",
        selectionBackground: "rgba(255,255,255,0.2)",
      },
      scrollback: 2000,
    });
    term.open(containerRef.current);
    termRef.current = term;
    return () => {
      term.dispose();
      termRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resize + re-render when payload/rows/cols change
  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    try {
      term.resize(cols, effectiveRows);
    } catch {
      /* ignore resize errors */
    }
    term.reset();
    term.write(payload);
    if (!hasResult && raw) {
      term.write(toCRLF(raw) + "\r\n");
    }
  }, [payload, effectiveRows, cols, hasResult, raw]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.dots}>
          <span className={`${styles.dot} ${styles.dotRed}`} />
          <span className={`${styles.dot} ${styles.dotYellow}`} />
          <span className={`${styles.dot} ${styles.dotGreen}`} />
        </div>
        <div className={styles.title}>
          Terminal
          {effectiveCwd ? ` — ${effectiveCwd}` : ""}
        </div>
        {hasResult && (
          <div
            className={`${styles.status} ${
              success ? styles.statusOk : styles.statusErr
            }`}
          >
            {success ? "✓ success" : "✗ failed"}
            {typeof exitCode === "number" ? ` (exit ${exitCode})` : ""}
          </div>
        )}
      </div>
      <div className={styles.xterm} ref={containerRef} />
    </div>
  );
};

export default TermianlPanel;
