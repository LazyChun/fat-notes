import React, { useRef, useEffect, useCallback, useMemo } from "react";
import styles from "./VarInput.less";
import Editor, { loader, OnMount, Monaco } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import type { editor } from "monaco-editor";
import { useI18n } from "hooks";
import { basic } from "utils";
import { matchPinyin } from "@/utils/pinyinMatch";

loader.config({ monaco });

// Set to track registered languages
const registeredLanguages = new Set<string>();

interface VarItem {
  // 变量id
  id: string;
  // 变量名称
  name: string;
}

interface VarInputProps {
  // 变量列表
  vars: VarItem[];
  // 当前值
  value?: string;
  // 值变化回调
  onChange?: (value: string) => void;
  // 编辑器高度
  height?: number | string;
  // 语言类型
  language?: string;
  // 占位符
  placeholder?: string;
  // 是否只读
  readOnly?: boolean;
  // 状态
  status?: "error" | "warning";
}

const VarInput = (props: VarInputProps) => {
  const {
    vars = [],
    value = "",
    onChange,
    height = 100,
    language = "plaintext",
    placeholder = "",
    readOnly = false,
    status,
  } = props;

  const i18n = useI18n();

  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const disposableRef = useRef<monaco.IDisposable | null>(null);

  // Generate unique language ID for this instance to avoid global completion provider conflicts
  const uniqueLanguageId = useMemo(() => {
    return `${language}_${basic.uuid()}`;
  }, [language]);

  // 注册变量自动完成提供器
  const registerCompletionProvider = useCallback(
    (monacoInstance: Monaco) => {
      // 清理之前的注册
      if (disposableRef.current) {
        disposableRef.current.dispose();
      }

      // Register unique language if not already registered
      if (!registeredLanguages.has(uniqueLanguageId)) {
        monacoInstance.languages.register({ id: uniqueLanguageId });
        registeredLanguages.add(uniqueLanguageId);
      }

      // 注册自动完成提供器
      disposableRef.current =
        monacoInstance.languages.registerCompletionItemProvider(
          uniqueLanguageId,
          {
            triggerCharacters: ["$"],
            provideCompletionItems: (model, position) => {
              const textUntilPosition = model.getValueInRange({
                startLineNumber: position.lineNumber,
                startColumn: 1,
                endLineNumber: position.lineNumber,
                endColumn: position.column,
              });

              // 查找最后一个$符号及其后面的文本
              const lastDollarIndex = textUntilPosition.lastIndexOf("$");
              if (lastDollarIndex === -1) {
                return { suggestions: [] };
              }

              const textAfterDollar = textUntilPosition.slice(
                lastDollarIndex + 1,
              );

              // 如果$和光标之间有空格或换行，则不匹配
              if (/\s/.test(textAfterDollar)) {
                return { suggestions: [] };
              }

              // 计算替换范围
              const wordRange = new monacoInstance.Range(
                position.lineNumber,
                lastDollarIndex + 2, // +2 因为column从1开始，且跳过$
                position.lineNumber,
                position.column,
              );

              // 模糊匹配过滤变量
              const searchText = textAfterDollar;
              const filteredVars = vars.filter((v) =>
                matchPinyin(v.name, searchText),
              );

              // 生成自动完成建议
              const suggestions: monaco.languages.CompletionItem[] =
                filteredVars.map((varItem, index) => ({
                  label: varItem.name,
                  kind: monacoInstance.languages.CompletionItemKind.Variable,
                  insertText: varItem.name,
                  detail: `${i18n.text("common.variable")}: ${varItem.name}`,
                  documentation: `${i18n.text("common.variableId")}: ${
                    varItem.id
                  }`,
                  range: wordRange,
                  sortText: String(index).padStart(5, "0"),
                }));

              return { suggestions };
            },
          },
        );
    },
    [vars, uniqueLanguageId],
  );

  // 编辑器挂载回调
  const handleEditorDidMount: OnMount = (editor, monacoInstance) => {
    editorRef.current = editor;
    monacoRef.current = monacoInstance;

    // 注册变量自动完成
    registerCompletionProvider(monacoInstance);

    // 监听内容变化
    editor.onDidChangeModelContent(() => {
      const newValue = editor.getValue();
      onChange?.(newValue);
    });
  };

  // 当vars变化时重新注册提供器
  useEffect(() => {
    if (monacoRef.current) {
      registerCompletionProvider(monacoRef.current);
    }
  }, [vars, registerCompletionProvider]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      if (disposableRef.current) {
        disposableRef.current.dispose();
      }
    };
  }, []);

  const containerClassName = `${styles.container}${
    status === "error" ? " " + styles.error : ""
  }${status === "warning" ? " " + styles.warning : ""}`;

  return (
    <div className={containerClassName}>
      <Editor
        height={height}
        language={uniqueLanguageId}
        value={value}
        onMount={handleEditorDidMount}
        options={{
          minimap: { enabled: false },
          lineNumbers: "off",
          glyphMargin: false,
          folding: false,
          lineDecorationsWidth: 0,
          lineNumbersMinChars: 0,
          renderLineHighlight: "none",
          scrollBeyondLastLine: false,
          wordWrap: "on",
          automaticLayout: true,
          readOnly,
          scrollbar: {
            vertical: "auto",
            horizontal: "auto",
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8,
          },
          padding: { top: 8, bottom: 8 },
          quickSuggestions: {
            other: true,
            comments: false,
            strings: true,
          },
          suggestOnTriggerCharacters: true,
          acceptSuggestionOnEnter: "on",
          tabCompletion: "on",
          suggest: {
            showKeywords: false,
            showSnippets: false,
            showWords: false,
            showVariables: true,
          },
        }}
      />
      {!value && placeholder && (
        <div className={styles.placeholder}>{placeholder}</div>
      )}
    </div>
  );
};

export default VarInput;
