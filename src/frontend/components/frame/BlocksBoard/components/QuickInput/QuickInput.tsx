/*
 * @Description: 快捷输入浮层
 *   双击看板/容器空白处唤起，输入文本生成 Markdown 卡片；
 *   输入 $ 选择卡片类型，支持 $类型:数据源-指标{agg:avg groupBy:cat filters:{cat=tom}} 简易查询语法，
 *   支持 name/bgColor/padding 通用样式及 theme/graphType/lineType 等按卡片类型的样式配置
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import {
  onCloseQuickInput,
  onQuickCreateBlock,
} from "reducers/block/quickInputSlice";
import { subscribe } from "@/pluginSdk/registry";
import { quickInput } from "utils";
import type { QuickInputSuggestion } from "@/utils/quickInput";
import styles from "./QuickInput.less";

const PANEL_WIDTH = 420;
const PANEL_MAX_HEIGHT = 360;

interface QuickInputProps {
  // 当前看板id（多面板场景下仅目标看板渲染浮层）
  boardId?: string;
}

const QuickInput: React.FC<QuickInputProps> = (props) => {
  const { boardId: curBoardId } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { visible, boardId, position, creating, error } = useAppSelector(
    (state) => state.quickInput,
  );
  const dsSources = useAppSelector((state) => state.ds.sources || []);

  const [text, setText] = useState("");
  const [cursorPos, setCursorPos] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [registryVersion, setRegistryVersion] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // 打开时重置并聚焦
  useEffect(() => {
    if (visible) {
      setText("");
      setCursorPos(0);
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [visible]);

  // 插件卡片是运行时注册的，注册完成前打开浮层时要跟着刷新
  useEffect(() => {
    const sub = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => sub.dispose();
  }, []);

  const ctx = useMemo(
    () => ({ i18nText: i18n.text, dsSources }),
    [i18n.text, dsSources],
  );

  const suggestions = useMemo(() => {
    if (!visible) return [];
    return quickInput.getSuggestions(text, cursorPos, ctx);
  }, [visible, text, cursorPos, ctx, registryVersion]);

  // 建议变化时重置选中项
  useEffect(() => {
    setActiveIndex(0);
  }, [suggestions]);

  // 选中项滚动到可视区域
  useEffect(() => {
    const el = listRef.current?.children?.[activeIndex];
    el?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex]);

  const close = () => {
    dispatch(onCloseQuickInput(undefined));
  };

  // 应用建议：替换当前 token 并移动光标
  const applySuggestion = (s: QuickInputSuggestion) => {
    const next =
      text.slice(0, s.replaceFrom) + s.insertText + text.slice(s.replaceTo);
    const nextCursor = s.replaceFrom + s.insertText.length;
    setText(next);
    setCursorPos(nextCursor);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextCursor, nextCursor);
    });
  };

  // 提交创建
  const submit = () => {
    if (creating) return;
    if (!text.trim()) {
      close();
      return;
    }
    dispatch(onQuickCreateBlock({ text, i18nText: i18n.text }));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "ArrowDown" && suggestions.length) {
      e.preventDefault();
      setActiveIndex((idx) => (idx + 1) % suggestions.length);
      return;
    }
    if (e.key === "ArrowUp" && suggestions.length) {
      e.preventDefault();
      setActiveIndex(
        (idx) => (idx - 1 + suggestions.length) % suggestions.length,
      );
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (suggestions.length) {
        applySuggestion(suggestions[activeIndex] || suggestions[0]);
      } else {
        submit();
      }
      return;
    }
    if (e.key === "Tab" && suggestions.length) {
      e.preventDefault();
      applySuggestion(suggestions[activeIndex] || suggestions[0]);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    setCursorPos(e.target.selectionStart ?? e.target.value.length);
  };

  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = e.target as HTMLTextAreaElement;
    setCursorPos(target.selectionStart ?? 0);
  };

  // 浮层位置（限制在视口内）
  const panelStyle = useMemo(() => {
    const x = Math.min(
      position?.x ?? 120,
      window.innerWidth - PANEL_WIDTH - 16,
    );
    const y = Math.min(
      position?.y ?? 120,
      window.innerHeight - PANEL_MAX_HEIGHT - 16,
    );
    return { left: Math.max(8, x), top: Math.max(8, y) };
  }, [position]);

  if (!visible) return null;
  // 多面板场景：仅目标看板渲染
  if (curBoardId && boardId && curBoardId !== boardId) return null;

  return (
    <div className={styles.mask} onMouseDown={close}>
      <div
        className={styles.panel}
        style={panelStyle}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <textarea
          ref={inputRef}
          className={styles.input}
          value={text}
          placeholder={i18n.text("block.quickInput.placeholder")}
          disabled={creating}
          rows={2}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onSelect={handleSelect}
          onBlur={close}
        />
        {error ? <div className={styles.error}>{error}</div> : null}
        {suggestions.length ? (
          <div className={styles.suggestions} ref={listRef}>
            {suggestions.map((s, idx) => (
              <div
                key={`${s.kind}-${s.label}-${idx}`}
                className={classNames(styles.suggestionItem, {
                  [styles.active]: idx === activeIndex,
                })}
                // 阻止输入框失焦
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => applySuggestion(s)}
              >
                <span className={styles.suggestionLabel}>
                  {s.color ? (
                    <span
                      className={styles.colorSwatch}
                      style={{ backgroundColor: s.color }}
                    />
                  ) : null}
                  {s.label}
                </span>
                {s.description ? (
                  <span className={styles.suggestionDesc}>{s.description}</span>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
        <div className={styles.hint}>
          {creating
            ? i18n.text("block.quickInput.creating")
            : i18n.text("block.quickInput.hint")}
        </div>
      </div>
    </div>
  );
};

export default QuickInput;
