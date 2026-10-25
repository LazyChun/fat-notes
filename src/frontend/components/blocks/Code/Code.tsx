import React, { useContext, useEffect, useMemo, useRef } from "react";
import classNames from "classnames";
import { Button, Segmented, Splitter } from "antd";
import { CaretRightOutlined } from "@ant-design/icons";
import Editor, { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import { useDeepCompareEffect, useSafeState } from "ahooks";
import { BlockFrame } from "../";
import CodeTerminal from "./CodeTerminal";
import styles from "./Code.less";
import { useBlockEvents, useI18n, useTriggerBlockActions } from "hooks";
import { BlockContext } from "contexts";
import { block } from "utils";
import { useAppDispatch } from "reducers/store";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  DEFAULT_CODE_JAVASCRIPT,
  DEFAULT_CODE_PYTHON,
  coerceCodeValue,
  toCodeOutputDimensions,
} from "@/utils/codeReturn";
import { runJavaScript, type CodeLogLine } from "./runCode";
import {
  CODE_MONACO_THEME,
  codeThemeClassName,
  ensureCodeEditorThemes,
} from "./codeEditorTheme";
import AiScriptGenerate from "@/components/common/AiScriptGenerate/AiScriptGenerate";

loader.config({ monaco });

interface CodeProps {
  item: Block.Item;
  inConfig?: boolean;
}

const emptyCode = (): BlockOptions.CodeCard => ({
  language: "javascript",
  javascript: DEFAULT_CODE_JAVASCRIPT,
  python: DEFAULT_CODE_PYTHON,
  showTerminal: true,
  terminalPlacement: "bottom",
  theme: "dark",
  outKeys: [],
});

const Code = (props: CodeProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { readonly } = useContext(BlockContext);
  const { toEItems } = useBlockEvents({ bConfig: item });
  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
  });
  const code = item.options?.code || emptyCode();
  const language = code.language === "python" ? "python" : "javascript";
  const savedSource =
    language === "python"
      ? code.python || DEFAULT_CODE_PYTHON
      : code.javascript || DEFAULT_CODE_JAVASCRIPT;
  const [draft, setDraft] = useSafeState(savedSource);
  const [running, setRunning] = useSafeState(false);
  const [lines, setLines] = useSafeState<CodeLogLine[]>([]);
  const itemRef = useRef(item);
  itemRef.current = item;
  const codeRef = useRef(code);
  codeRef.current = code;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const runningRef = useRef(false);
  const pendingRef = useRef(false);
  const pendingReplaceRef = useRef(false);
  const sawInputsRef = useRef(false);
  const saveTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setDraft(savedSource);
  }, [item.id, language]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, []);

  const inputs = useMemo(() => {
    const raw = block.buildFlowRelateInputs(toEItems) || {};
    return Object.keys(raw).reduce<Record<string, unknown>>((result, key) => {
      result[key] = coerceCodeValue(raw[key]);
      return result;
    }, {});
  }, [toEItems]);
  const inputsRef = useRef(inputs);
  inputsRef.current = inputs;

  const inputNames = Object.keys(inputs);

  const persist = (next: BlockOptions.CodeCard) => {
    codeRef.current = next;
    if (readonly) return;
    const current = itemRef.current;
    if (inConfig) {
      dispatch(onUpdateEditBlock({ path: "options.code", value: next }));
      return;
    }
    dispatch(
      onUpdateBlock({
        ...current,
        options: { ...current.options, code: next },
      }),
    );
  };

  const scheduleSave = (source: string) => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      const current = codeRef.current || emptyCode();
      const lang = current.language === "python" ? "python" : "javascript";
      persist({
        ...emptyCode(),
        ...current,
        [lang]: source,
      });
    }, 300);
  };

  const appendLines = (next: CodeLogLine[]) => {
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
    const source = draftRef.current || "";
    const replace = !!options?.replace;
    if (!source.trim()) {
      const emptyLine: CodeLogLine = {
        level: "error",
        text: i18n.text("block.code.run.empty"),
      };
      if (replace) setLines([emptyLine]);
      else appendLines([emptyLine]);
      runningRef.current = false;
      return;
    }
    setRunning(true);
    const startLine: CodeLogLine = {
      level: "system",
      text: i18n.text("block.code.run.start", { language }),
    };
    if (replace) setLines([startLine]);
    else appendLines([startLine]);
    try {
      const runInputs = inputsRef.current;
      const result =
        language === "python"
          ? await runPython(source, runInputs)
          : await runJavaScript(source, runInputs);
      if (result.logs.length) appendLines(result.logs);
      if (!result.ok) {
        const errorText =
          result.error === "timeout"
            ? i18n.text("block.code.run.timeout")
            : result.error === "empty"
              ? i18n.text("block.code.run.empty")
              : result.error || i18n.text("block.code.run.fail");
        appendLines([{ level: "error", text: errorText }]);
        return;
      }
      const dims = toCodeOutputDimensions(result.result);
      const current = codeRef.current || emptyCode();
      const nextOutKeys = Object.keys(dims);
      const prevOutKeys = current.outKeys || [];
      const prevSource =
        language === "python" ? current.python || "" : current.javascript || "";
      const sameKeys =
        prevOutKeys.length === nextOutKeys.length &&
        prevOutKeys.every((key, index) => key === nextOutKeys[index]);
      if (prevSource !== source || !sameKeys) {
        persist({
          ...emptyCode(),
          ...current,
          [language]: source,
          outKeys: nextOutKeys,
        });
      }
      let preview = "";
      try {
        preview = JSON.stringify(result.result ?? {}, null, 2);
      } catch {
        preview = String(result.result);
      }
      appendLines([
        { level: "info", text: preview },
        { level: "system", text: i18n.text("block.code.run.done") },
      ]);
      const currentItem = itemRef.current;
      const hasOut = (currentItem.lines || []).some(
        (line) => line.out?.blockId === currentItem.id,
      );
      if (hasOut) {
        handleTrigger("output", undefined, dims);
      }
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

  // 联动变量变化后自动执行。没有入参时不跑，避免一挂载就执行。
  useDeepCompareEffect(() => {
    if (inConfig) return;
    const current = inputsRef.current || {};
    const hasInputs = Object.keys(current).length > 0;
    if (!hasInputs && !sawInputsRef.current) return;
    if (hasInputs) sawInputsRef.current = true;
    void handleRunRef.current({ replace: true });
  }, [inputs, inConfig]);

  const showTerminal = code.showTerminal !== false;
  const placement = code.terminalPlacement === "right" ? "right" : "bottom";
  const theme = code.theme === "light" ? "light" : "dark";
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
        language={language}
        theme={
          themesReady
            ? CODE_MONACO_THEME
            : theme === "light"
              ? "vs"
              : "vs-dark"
        }
        value={draft}
        onChange={(value) => {
          const next = value || "";
          setDraft(next);
          scheduleSave(next);
        }}
        options={{
          readOnly: !!readonly,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          fontSize: 13,
          wordWrap: "on",
          tabSize: language === "python" ? 4 : 2,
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
            value={language}
            options={[
              { label: "JavaScript", value: "javascript" },
              { label: "Python", value: "python" },
            ]}
            onChange={(value) => {
              const nextLang = value === "python" ? "python" : "javascript";
              const current = itemRef.current.options?.code || emptyCode();
              persist({
                ...emptyCode(),
                ...current,
                [language]: draftRef.current,
                language: nextLang,
              });
            }}
          />
          <span className={styles.vars}>
            {inputNames.length
              ? i18n.text("block.code.vars", { names: inputNames.join(", ") })
              : i18n.text("block.code.vars.empty")}
          </span>
          <div className={styles.actions}>
            <AiScriptGenerate
              scene="block"
              codeType={language}
              code={draft}
              inputs={inputNames.map((name) => ({ name }))}
              outputs={(code.outKeys || []).map((name) => ({ name }))}
              disabled={!!readonly}
              onApply={(next) => {
                setDraft(next);
                draftRef.current = next;
                scheduleSave(next);
              }}
            />
            <Button
              type="primary"
              size="small"
              icon={<CaretRightOutlined />}
              loading={running}
              onClick={() => {
                handleRun();
              }}
            >
              {i18n.text("block.code.run")}
            </Button>
          </div>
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
                <CodeTerminal
                  lines={lines}
                  onClear={() => setLines([])}
                />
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

const runPython = async (
  code: string,
  params: Record<string, unknown>,
) => {
  const resp = await $.post<{
    ok: boolean;
    result: unknown;
    logs: CodeLogLine[];
    error: string;
  }>("app/codeBlock/run", {
    language: "python",
    code,
    params,
  });
  if (!resp.isOk || !resp.data) {
    return {
      ok: false,
      result: null,
      logs: [] as CodeLogLine[],
      error: resp.message || "fail",
    };
  }
  return resp.data;
};

export default Code;
