import React, { useContext, useEffect, useMemo, useRef } from "react";
import classNames from "classnames";
import { Button, Input, Segmented, Splitter, Tooltip } from "antd";
import { CaretRightOutlined, FolderOpenOutlined } from "@ant-design/icons";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { useDeepCompareEffect, useSafeState } from "ahooks";
import { BlockFrame } from "../";
import TerminalOutput, { type TerminalLogLine } from "./TerminalOutput";
import styles from "./Terminal.less";
import { useBlockEvents, useI18n, useTriggerBlockActions } from "hooks";
import { BlockContext } from "contexts";
import { block } from "utils";
import { getWindowUid } from "@/utils/windowUid";
import { useAppDispatch } from "reducers/store";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  clampTerminalTimeout,
  normalizeTerminalShell,
  substituteTerminalVars,
  terminalSourceOf,
  TERMINAL_OUT_KEYS,
  type TerminalShell,
} from "@/utils/terminalCommand";
import {
  CODE_MONACO_THEME,
  codeThemeClassName,
  ensureCodeEditorThemes,
} from "../Code/codeEditorTheme";
import AiScriptGenerate from "@/components/common/AiScriptGenerate/AiScriptGenerate";

loader.config({ monaco });

interface TerminalProps {
  item: Block.Item;
  inConfig?: boolean;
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

const emptyTerminal = (): BlockOptions.TerminalCard => ({
  shell: "powershell",
  showTerminal: true,
  terminalPlacement: "bottom",
  theme: "dark",
  timeout: 60,
  cwd: "",
});

const editorLanguage = (shell: TerminalShell) => {
  if (shell === "cmd") return "bat";
  if (shell === "bash") return "shell";
  return "powershell";
};

const shellLabel = (shell: TerminalShell) => {
  if (shell === "cmd") return "CMD";
  if (shell === "bash") return "Bash";
  return "PowerShell";
};

const Terminal = (props: TerminalProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { readonly } = useContext(BlockContext);
  const { toEItems } = useBlockEvents({ bConfig: item });
  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
  });
  const terminal = item.options?.terminal || emptyTerminal();
  const shell = normalizeTerminalShell(terminal.shell);
  const savedSource = terminalSourceOf(terminal, shell);
  const [draft, setDraft] = useSafeState(savedSource);
  const [cwdDraft, setCwdDraft] = useSafeState(terminal.cwd || "");
  const [running, setRunning] = useSafeState(false);
  const [lines, setLines] = useSafeState<TerminalLogLine[]>([]);
  const itemRef = useRef(item);
  itemRef.current = item;
  const terminalRef = useRef(terminal);
  terminalRef.current = terminal;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const cwdRef = useRef(cwdDraft);
  cwdRef.current = cwdDraft;
  const runningRef = useRef(false);
  const pendingRef = useRef(false);
  const pendingReplaceRef = useRef(false);
  const sawInputsRef = useRef(false);
  const saveTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setDraft(savedSource);
  }, [item.id, shell]);

  useEffect(() => {
    setCwdDraft(item.options?.terminal?.cwd || "");
  }, [item.id]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, []);

  const inputs = useMemo(() => {
    return block.buildFlowRelateInputs(toEItems) || {};
  }, [toEItems]);
  const inputsRef = useRef(inputs);
  inputsRef.current = inputs;
  const inputNames = Object.keys(inputs);

  const persist = (next: BlockOptions.TerminalCard) => {
    terminalRef.current = next;
    if (readonly) return;
    const current = itemRef.current;
    if (inConfig) {
      dispatch(onUpdateEditBlock({ path: "options.terminal", value: next }));
      return;
    }
    dispatch(
      onUpdateBlock({
        ...current,
        options: { ...current.options, terminal: next },
      }),
    );
  };

  const handlePickFolder = async () => {
    if (readonly) return;
    try {
      const result = await $.get<{ path?: string }>(
        `/selectFolder/${getWindowUid()}`,
      );
      const path = result.data?.path;
      if (!result.isOk || !path) return;
      setCwdDraft(path);
      cwdRef.current = path;
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      const current = terminalRef.current || emptyTerminal();
      const currentShell = normalizeTerminalShell(current.shell);
      persist({
        ...emptyTerminal(),
        ...current,
        cwd: path,
        [currentShell]: draftRef.current,
      });
    } catch (error) {
      console.error("选择文件夹失败:", error);
    }
  };

  const scheduleSave = (patch: Partial<BlockOptions.TerminalCard>) => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const current = terminalRef.current || emptyTerminal();
      persist({ ...emptyTerminal(), ...current, ...patch });
    }, 300);
  };

  const appendLines = (next: TerminalLogLine[]) => {
    setLines((prev) => prev.concat(next));
  };

  const handleRun = async (options?: { replace?: boolean }) => {
    if (runningRef.current) {
      pendingRef.current = true;
      if (options?.replace) pendingReplaceRef.current = true;
      return;
    }
    runningRef.current = true;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    const current = terminalRef.current || emptyTerminal();
    const currentShell = normalizeTerminalShell(current.shell);
    const source = draftRef.current || "";
    const cwd = cwdRef.current || "";
    const replace = !!options?.replace;
    const push = (next: TerminalLogLine[]) => {
      if (replace) setLines(next);
      else appendLines(next);
    };
    if (!source.trim()) {
      push([
        { level: "error", text: i18n.text("block.terminal.run.empty") },
      ]);
      runningRef.current = false;
      return;
    }
    setRunning(true);
    push([
      {
        level: "system",
        text: i18n.text("block.terminal.run.start", {
          shell: shellLabel(currentShell),
        }),
      },
    ]);
    try {
      const command = substituteTerminalVars(
        source,
        inputsRef.current,
        currentShell,
      );
      const resp = await $.post<ExecResult>("app/terminal/exec", {
        command,
        cwd: cwd || undefined,
        timeout: clampTerminalTimeout(current.timeout),
        shell: currentShell,
      });
      if (!resp.isOk || !resp.data) {
        appendLines([
          {
            level: "error",
            text: resp.message || i18n.text("block.terminal.run.fail"),
          },
        ]);
        return;
      }
      const result = resp.data;
      if (result.clear) {
        setLines([]);
      } else {
        const nextLines: TerminalLogLine[] = [];
        const stdout = (result.stdout || "").replace(/\s+$/, "");
        const stderr = (result.stderr || "").replace(/\s+$/, "");
        if (stdout) nextLines.push({ level: "log", text: stdout });
        if (stderr) {
          nextLines.push({
            level: result.exitCode ? "error" : "warn",
            text: stderr,
          });
        }
        const timedOut = String(result.error || "").includes("timeout");
        if (timedOut) {
          nextLines.push({
            level: "error",
            text: i18n.text("block.terminal.run.timeout"),
          });
        } else if (result.error) {
          nextLines.push({ level: "error", text: result.error });
        } else if (result.exitCode) {
          nextLines.push({
            level: "error",
            text: i18n.text("block.terminal.run.exit", {
              code: result.exitCode,
            }),
          });
        } else {
          nextLines.push({
            level: "system",
            text: i18n.text("block.terminal.run.done"),
          });
        }
        if (nextLines.length) appendLines(nextLines);
      }
      const nextCwd = result.cwd || cwd;
      const prevSource = terminalSourceOf(current, currentShell);
      if (prevSource !== source || nextCwd !== (current.cwd || "")) {
        persist({
          ...emptyTerminal(),
          ...current,
          cwd: nextCwd,
          [currentShell]: source,
        });
        if (nextCwd !== cwd) setCwdDraft(nextCwd);
      }
      const currentItem = itemRef.current;
      const hasOut = (currentItem.lines || []).some(
        (line) => line.out?.blockId === currentItem.id,
      );
      if (hasOut && !result.clear) {
        handleTrigger("output", undefined, {
          stdout: result.stdout || "",
          stderr: result.stderr || "",
          exitCode: String(result.exitCode ?? ""),
          cwd: nextCwd || "",
        });
      }
    } catch (error) {
      appendLines([
        {
          level: "error",
          text:
            error instanceof Error
              ? error.message
              : i18n.text("block.terminal.run.fail"),
        },
      ]);
    } finally {
      runningRef.current = false;
      setRunning(false);
      if (pendingRef.current) {
        const nextReplace = pendingReplaceRef.current;
        pendingRef.current = false;
        pendingReplaceRef.current = false;
        void handleRun({ replace: nextReplace });
      }
    }
  };
  const handleRunRef = useRef(handleRun);
  handleRunRef.current = handleRun;

  useDeepCompareEffect(() => {
    if (inConfig) return;
    const current = inputsRef.current || {};
    const hasInputs = Object.keys(current).length > 0;
    if (!hasInputs && !sawInputsRef.current) return;
    if (hasInputs) sawInputsRef.current = true;
    void handleRunRef.current({ replace: true });
  }, [inputs, inConfig]);

  const showTerminal = terminal.showTerminal !== false;
  const placement = terminal.terminalPlacement === "right" ? "right" : "bottom";
  const theme = terminal.theme === "light" ? "light" : "dark";
  // setTheme 是全局的。隔离成功后不再让这块编辑器去改全局主题，浅色/深色只作用在自己的容器上。
  const themesReady = ensureCodeEditorThemes();
  const editor = (
    <div
      className={classNames(
        styles.editorPane,
        theme === "light" ? codeThemeClassName.light : codeThemeClassName.dark,
      )}
    >
      <Editor
        height="100%"
        language={editorLanguage(shell)}
        theme={
          themesReady
            ? CODE_MONACO_THEME
            : theme === "light"
              ? "vs"
              : "vs-dark"
        }
        value={draft}
        onMount={(editorInstance) => {
          editorInstance.addCommand(
            monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
            () => {
              void handleRunRef.current();
            },
          );
        }}
        onChange={(value) => {
          const next = value || "";
          setDraft(next);
          scheduleSave({ [shell]: next, cwd: cwdRef.current });
        }}
        options={{
          readOnly: !!readonly,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          wordWrap: "on",
          tabSize: 2,
          automaticLayout: true,
          padding: { top: 8 },
        }}
      />
    </div>
  );

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div
        className={classNames(styles.container, {
          [styles.light]: theme === "light",
        })}
      >
        <div className={styles.toolbar}>
          <Segmented
            size="small"
            value={shell}
            options={[
              { label: "PowerShell", value: "powershell" },
              { label: "CMD", value: "cmd" },
              { label: "Bash", value: "bash" },
            ]}
            onChange={(value) => {
              const nextShell = normalizeTerminalShell(String(value));
              const current = terminalRef.current || emptyTerminal();
              persist({
                ...emptyTerminal(),
                ...current,
                cwd: cwdRef.current,
                [shell]: draftRef.current,
                shell: nextShell,
              });
            }}
          />
          <div className={styles.cwd}>
            <Input
              size="small"
              className={styles.cwdInput}
              value={cwdDraft}
              disabled={!!readonly}
              placeholder={i18n.text("block.terminal.cwd.placeholder")}
              onChange={(event) => {
                const next = event.target.value;
                setCwdDraft(next);
                scheduleSave({ cwd: next, [shell]: draftRef.current });
              }}
            />
            <Tooltip title={i18n.text("block.terminal.cwd.pick")}>
              <Button
                size="small"
                icon={<FolderOpenOutlined />}
                disabled={!!readonly}
                onClick={(event) => {
                  event.stopPropagation();
                  void handlePickFolder();
                }}
              />
            </Tooltip>
          </div>
          <span className={styles.vars}>
            {inputNames.length
              ? i18n.text("block.terminal.vars", {
                  names: inputNames.join(", "),
                })
              : i18n.text("block.terminal.vars.empty")}
          </span>
          <AiScriptGenerate
            scene="terminal"
            codeType={shell}
            code={draft}
            extra={cwdDraft}
            inputs={inputNames.map((name) => ({ name }))}
            outputs={TERMINAL_OUT_KEYS.map((name) => ({ name }))}
            disabled={!!readonly}
            onApply={(next) => {
              setDraft(next);
              draftRef.current = next;
              scheduleSave({ [shell]: next, cwd: cwdRef.current });
            }}
          />
          <Button
            type="primary"
            size="small"
            icon={<CaretRightOutlined />}
            loading={running}
            onClick={() => {
              void handleRun();
            }}
          >
            {i18n.text("block.terminal.run")}
          </Button>
        </div>
        <div className={styles.body}>
          {showTerminal ? (
            <Splitter
              key={placement}
              orientation={placement === "right" ? "horizontal" : "vertical"}
              style={{ height: "100%" }}
            >
              <Splitter.Panel defaultSize="68%" min="20%">
                {editor}
              </Splitter.Panel>
              <Splitter.Panel defaultSize="32%" min="16%">
                <TerminalOutput lines={lines} onClear={() => setLines([])} />
              </Splitter.Panel>
            </Splitter>
          ) : (
            editor
          )}
        </div>
      </div>
    </BlockFrame>
  );
};

export default Terminal;
