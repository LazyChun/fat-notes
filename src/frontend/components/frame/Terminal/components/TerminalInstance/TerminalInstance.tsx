/*
 * TerminalInstance: a single xterm-based terminal session with a line-based
 * REPL loop. The user types a command into the prompt, presses Enter, and the
 * command is sent to the backend `/app/terminal/exec` endpoint. Stdout/stderr
 * are written back to the xterm. Built-in `cd` is handled server-side and the
 * resulting cwd is synced back into Redux.
 */
import React, { useEffect, useRef } from "react";
import { Terminal as Xterm, IDisposable } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { useAppDispatch } from "reducers/store";
import {
  TerminalSession,
  onUpdateTerminalCwd,
} from "reducers/frame/terminalSlice";
import styles from "./TerminalInstance.less";

interface TerminalInstanceProps {
  session: TerminalSession;
}

interface ExecResult {
  command: string;
  cwd: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  error: string;
  clear?: boolean;
}

// ANSI helpers (xterm supports standard SGR sequences)
const ANSI = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
  cyan: "\x1b[34m",
  gray: "\x1b[90m",
  bold: "\x1b[1m",
};

const CR = "\r";
const LF = "\n";
const CRLF = "\r\n";

const toCRLF = (text: string): string => {
  if (!text) return "";
  const normalized = text
    .split(CR + LF)
    .join(LF)
    .split(CR)
    .join(LF);
  return normalized.split(LF).join(CRLF);
};

const buildPrompt = (cwd: string, shell: string): string => {
  const prefix =
    shell === "powershell"
      ? `${ANSI.green}PS${ANSI.reset} `
      : `${ANSI.green}$${ANSI.reset} `;
  const path = cwd ? `${ANSI.cyan}${cwd}${ANSI.reset}` : "";
  return `${prefix}${path}${ANSI.bold}>${ANSI.reset} `;
};

const TerminalInstance: React.FC<TerminalInstanceProps> = ({ session }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Xterm | null>(null);
  const inputRef = useRef<string>("");
  const cursorPosRef = useRef<number>(0);
  const cwdRef = useRef<string>(session.cwd || "");
  const runningRef = useRef<boolean>(false);
  const historyRef = useRef<string[]>([]);
  const historyIdxRef = useRef<number>(-1);
  const dispatch = useAppDispatch();
  const dataDisposableRef = useRef<IDisposable | null>(null);
  const resizeObsRef = useRef<ResizeObserver | null>(null);

  // Keep cwdRef in sync if Redux session.cwd changes externally.
  useEffect(() => {
    cwdRef.current = session.cwd || "";
  }, [session.cwd]);

  const writePrompt = () => {
    const term = termRef.current;
    if (!term) return;
    inputRef.current = "";
    cursorPosRef.current = 0;
    term.write(buildPrompt(cwdRef.current, session.shell));
  };

  const writeOutput = (result: ExecResult) => {
    const term = termRef.current;
    if (!term) return;
    if (result.stdout) {
      term.write(toCRLF(result.stdout));
      if (!result.stdout.endsWith("\n")) term.write(CRLF);
    }
    if (result.stderr) {
      term.write(`${ANSI.yellow}${toCRLF(result.stderr)}${ANSI.reset}`);
      if (!result.stderr.endsWith("\n")) term.write(CRLF);
    }
    if (result.error) {
      term.write(
        `${ANSI.red}[error] ${toCRLF(result.error)}${ANSI.reset}${CRLF}`,
      );
    }
    if (typeof result.exitCode === "number" && result.exitCode !== 0) {
      term.write(`${ANSI.red}[exit ${result.exitCode}]${ANSI.reset}${CRLF}`);
    }
  };

  const refreshLine = () => {
    const term = termRef.current;
    if (!term) return;
    // Move cursor to start of line, clear the line, rewrite prompt + input
    term.write("\x1b[2K\r");
    term.write(buildPrompt(cwdRef.current, session.shell));
    term.write(inputRef.current);
    // Move cursor back if needed
    const tail = inputRef.current.length - cursorPosRef.current;
    if (tail > 0) {
      term.write(`\x1b[${tail}D`);
    }
  };

  // Replace the current input buffer (e.g. on history navigation) without
  // re-painting the colored prompt. We only rewrite the input area.
  const replaceInput = (next: string) => {
    const term = termRef.current;
    if (!term) return;
    const prev = inputRef.current;
    // Move cursor to start of the input region
    if (cursorPosRef.current > 0) {
      term.write(`\x1b[${cursorPosRef.current}D`);
    }
    // Erase from cursor to end of line, then write the new input
    term.write("\x1b[K");
    term.write(next);
    inputRef.current = next;
    cursorPosRef.current = next.length;
    // If the new input is shorter, the leftover characters are already cleared
    // by \x1b[K above (it clears to end of the visible line); if the line
    // wrapped previously, we additionally pad spaces to overwrite the tail.
    const diff = prev.length - next.length;
    if (diff > 0) {
      term.write(" ".repeat(diff));
      term.write(`\x1b[${diff}D`);
    }
  };

  const submitCommand = async (raw: string) => {
    const term = termRef.current;
    if (!term) return;
    runningRef.current = true;
    try {
      const resp = await $.post<ExecResult>("app/terminal/exec", {
        command: raw,
        cwd: cwdRef.current,
        timeout: 120,
      });
      if (resp.isOk && resp.data) {
        const result = resp.data;
        if (result.clear) {
          term.clear();
        } else {
          writeOutput(result);
        }
        if (result.cwd && result.cwd !== cwdRef.current) {
          cwdRef.current = result.cwd;
          dispatch(onUpdateTerminalCwd({ id: session.id, cwd: result.cwd }));
        }
      } else {
        term.write(
          `${ANSI.red}[error] request failed: ${resp.message || "unknown"}${ANSI.reset}${CRLF}`,
        );
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      term.write(`${ANSI.red}[error] ${msg}${ANSI.reset}${CRLF}`);
    } finally {
      runningRef.current = false;
      writePrompt();
    }
  };

  const handleKey = (data: string) => {
    const term = termRef.current;
    if (!term || runningRef.current) return;
    // data may contain multiple bytes for one keystroke (escape sequences)
    for (let i = 0; i < data.length; ) {
      const ch = data[i];
      const code = ch.charCodeAt(0);
      // Enter (\r)
      if (ch === "\r") {
        const cmd = inputRef.current;
        term.write(CRLF);
        if (cmd.trim()) {
          historyRef.current.push(cmd);
          historyIdxRef.current = historyRef.current.length;
          submitCommand(cmd);
        } else {
          writePrompt();
        }
        return;
      }
      // Ctrl+C
      if (code === 3) {
        term.write(`${ANSI.gray}^C${ANSI.reset}${CRLF}`);
        writePrompt();
        return;
      }
      // Backspace (\x7f) or DEL
      if (code === 127 || code === 8) {
        if (cursorPosRef.current > 0) {
          const before = inputRef.current.slice(0, cursorPosRef.current - 1);
          const after = inputRef.current.slice(cursorPosRef.current);
          inputRef.current = before + after;
          cursorPosRef.current -= 1;
          if (after.length === 0) {
            // Fast path: erase one cell at end of input
            term.write("\b \b");
          } else {
            // Move back one, rewrite the tail + a trailing space to overwrite
            // the removed character, then move cursor back to its new position.
            term.write("\b" + after + " ");
            term.write(`\x1b[${after.length + 1}D`);
          }
        }
        i += 1;
        continue;
      }
      // Escape sequences (arrow keys etc.)
      if (code === 27 && data[i + 1] === "[") {
        const seq = data[i + 2];
        if (seq === "A") {
          // Up arrow - history previous
          if (historyRef.current.length > 0) {
            historyIdxRef.current = Math.max(0, historyIdxRef.current - 1);
            replaceInput(historyRef.current[historyIdxRef.current] || "");
          }
          i += 3;
          continue;
        }
        if (seq === "B") {
          // Down arrow - history next
          if (historyRef.current.length > 0) {
            historyIdxRef.current = Math.min(
              historyRef.current.length,
              historyIdxRef.current + 1,
            );
            replaceInput(historyRef.current[historyIdxRef.current] || "");
          }
          i += 3;
          continue;
        }
        if (seq === "C") {
          // Right arrow
          if (cursorPosRef.current < inputRef.current.length) {
            cursorPosRef.current += 1;
            term.write("\x1b[C");
          }
          i += 3;
          continue;
        }
        if (seq === "D") {
          // Left arrow
          if (cursorPosRef.current > 0) {
            cursorPosRef.current -= 1;
            term.write("\x1b[D");
          }
          i += 3;
          continue;
        }
        // unknown escape, skip
        i += 3;
        continue;
      }
      // Printable
      if (code >= 32) {
        const before = inputRef.current.slice(0, cursorPosRef.current);
        const after = inputRef.current.slice(cursorPosRef.current);
        inputRef.current = before + ch + after;
        cursorPosRef.current += 1;
        if (after.length === 0) {
          // Fast path: simply append the character
          term.write(ch);
        } else {
          // Insert in the middle: write the new char + the tail, then move
          // the cursor back to just after the inserted character.
          term.write(ch + after);
          term.write(`\x1b[${after.length}D`);
        }
      }
      i += 1;
    }
  };

  // Initialize xterm once per session
  useEffect(() => {
    if (!containerRef.current) return;
    const term = new Xterm({
      convertEol: true,
      cursorBlink: true,
      cursorStyle: "bar",
      fontSize: 13,
      fontFamily:
        'Menlo, Monaco, Consolas, "Courier New", "Microsoft YaHei", monospace',
      theme: {
        background: "#ffffff",
        foreground: "#1f1f1f",
        cursor: "#1f1f1f",
        cursorAccent: "#ffffff",
        selectionBackground: "rgba(0,122,204,0.25)",
        // Standard ANSI palette tuned for a light background
        black: "#000000",
        red: "#cd3131",
        green: "#107c10",
        yellow: "#b58900",
        blue: "#0451a5",
        magenta: "#bc05bc",
        cyan: "#0598bc",
        white: "#555555",
        brightBlack: "#666666",
        brightRed: "#cd3131",
        brightGreen: "#14ce14",
        brightYellow: "#b58900",
        brightBlue: "#0451a5",
        brightMagenta: "#bc05bc",
        brightCyan: "#0598bc",
        brightWhite: "#a5a5a5",
      },
      scrollback: 5000,
    });
    termRef.current = term;
    term.open(containerRef.current);
    // Initial banner
    term.write(
      `${ANSI.gray}FatNotes Terminal (${session.shell})${ANSI.reset}${CRLF}`,
    );
    writePrompt();
    dataDisposableRef.current = term.onData(handleKey);

    // Resize handling: recompute cols/rows based on container size
    const resize = () => {
      if (!containerRef.current || !termRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      // Approximate character cell sizes; matches the chosen font/size.
      const charWidth = 8;
      const charHeight = 17;
      const cols = Math.max(20, Math.floor(rect.width / charWidth));
      const rows = Math.max(5, Math.floor(rect.height / charHeight));
      try {
        termRef.current.resize(cols, rows);
      } catch (_e) {
        // ignore resize errors
      }
    };
    resize();
    if (typeof ResizeObserver !== "undefined") {
      const ob = new ResizeObserver(() => resize());
      ob.observe(containerRef.current);
      resizeObsRef.current = ob;
    }
    term.focus();

    return () => {
      dataDisposableRef.current?.dispose();
      resizeObsRef.current?.disconnect();
      term.dispose();
      termRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={styles.container}
      ref={containerRef}
      onClick={() => termRef.current?.focus()}
    />
  );
};

export default TerminalInstance;
