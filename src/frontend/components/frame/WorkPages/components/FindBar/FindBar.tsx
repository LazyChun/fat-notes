import React, { useEffect, useMemo, useRef } from "react";
import classnames from "classnames";
import {
  CloseOutlined,
  DownOutlined,
  UpOutlined,
} from "@ant-design/icons";
import { CaseSensitive } from "lucide-react";
import { Tip } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onCloseFind,
  onFindNext,
  onFindPrev,
  onSetFindKeyword,
  onSetFindMatchCase,
  onSetFindMatchMeta,
} from "reducers/frame/findSlice";
import {
  applyFindHighlights,
  clearFindHighlights,
  collectMatchRanges,
  scrollRangeIntoView,
  selectRangeFallback,
} from "@/utils/pageFind";
import styles from "./FindBar.less";

interface FindBarProps {
  /** 查找作用域根节点；为空时不执行匹配 */
  rootSelector: string;
}

const FindBar = (props: FindBarProps) => {
  const { rootSelector } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const inputRef = useRef<HTMLInputElement>(null);
  const rangesRef = useRef<Range[]>([]);
  const currentIndexRef = useRef(0);
  const { visible, keyword, matchCase, currentIndex, matchCount } =
    useAppSelector((state) => state.pageFind);
  currentIndexRef.current = currentIndex;

  const counterText = useMemo(() => {
    if (!keyword) return "";
    if (matchCount <= 0) return "0/0";
    return `${currentIndex + 1}/${matchCount}`;
  }, [keyword, matchCount, currentIndex]);

  const paint = (ranges: Range[], index: number) => {
    const ok = applyFindHighlights(ranges, index);
    if (ranges.length > 0) {
      const current = ranges[index];
      if (current) {
        scrollRangeIntoView(current);
        if (!ok) {
          selectRangeFallback(current);
        }
      }
    } else if (!ok) {
      window.getSelection()?.removeAllRanges();
    }
  };

  // 打开时聚焦输入框
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [visible]);

  // 收集匹配并监听 DOM 变化
  useEffect(() => {
    if (!visible) {
      clearFindHighlights();
      rangesRef.current = [];
      dispatch(onSetFindMatchMeta({ matchCount: 0, currentIndex: 0 }));
      return;
    }

    const scan = () => {
      const root = document.querySelector(rootSelector) as HTMLElement | null;
      if (!root || !keyword) {
        clearFindHighlights();
        rangesRef.current = [];
        dispatch(onSetFindMatchMeta({ matchCount: 0, currentIndex: 0 }));
        return;
      }

      const ranges = collectMatchRanges(root, keyword, matchCase);
      rangesRef.current = ranges;
      const nextCount = ranges.length;
      const nextIndex =
        nextCount === 0
          ? 0
          : Math.min(currentIndexRef.current, nextCount - 1);
      paint(ranges, nextIndex);
      dispatch(
        onSetFindMatchMeta({
          matchCount: nextCount,
          currentIndex: nextIndex,
        }),
      );
    };

    scan();

    const root = document.querySelector(rootSelector);
    if (!root) return;

    let timer = 0;
    const observer = new MutationObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(scan, 120);
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [visible, keyword, matchCase, rootSelector, dispatch]);

  // 切换当前匹配时更新高亮
  useEffect(() => {
    if (!visible || !keyword) return;
    const ranges = rangesRef.current;
    if (!ranges.length) return;
    const index = Math.min(currentIndex, ranges.length - 1);
    paint(ranges, index);
  }, [visible, keyword, currentIndex]);

  useEffect(() => {
    return () => {
      clearFindHighlights();
    };
  }, []);

  if (!visible) return null;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      dispatch(onCloseFind());
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.shiftKey) {
        dispatch(onFindPrev());
      } else {
        dispatch(onFindNext());
      }
    }
  };

  return (
    <div
      className={classnames(styles.container)}
      data-fat-find-bar="true"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className={styles.box}>
        <input
          ref={inputRef}
          className={styles.input}
          placeholder={i18n.text("common.find.placeholder")}
          value={keyword}
          spellCheck={false}
          onChange={(e) => dispatch(onSetFindKeyword(e.target.value))}
          onKeyDown={handleKeyDown}
        />
        <span
          className={classnames(styles.counter, {
            [styles.counterEmpty]: !!keyword && matchCount === 0,
          })}
        >
          {counterText}
        </span>
        <div className={styles.controls}>
          <Tip title={i18n.text("search.matchCase")} type="tooltip">
            <button
              type="button"
              className={classnames(styles.toggle, {
                [styles.checked]: matchCase,
              })}
              aria-pressed={matchCase}
              aria-label={i18n.text("search.matchCase")}
              onClick={() => dispatch(onSetFindMatchCase(!matchCase))}
            >
              <CaseSensitive size={14} />
            </button>
          </Tip>
          <Tip title={i18n.text("common.find.prev")} type="tooltip">
            <button
              type="button"
              className={styles.toggle}
              aria-label={i18n.text("common.find.prev")}
              disabled={matchCount <= 0}
              onClick={() => dispatch(onFindPrev())}
            >
              <UpOutlined />
            </button>
          </Tip>
          <Tip title={i18n.text("common.find.next")} type="tooltip">
            <button
              type="button"
              className={styles.toggle}
              aria-label={i18n.text("common.find.next")}
              disabled={matchCount <= 0}
              onClick={() => dispatch(onFindNext())}
            >
              <DownOutlined />
            </button>
          </Tip>
          <Tip title={i18n.text("common.find.close")} type="tooltip">
            <button
              type="button"
              className={styles.toggle}
              aria-label={i18n.text("common.find.close")}
              onClick={() => dispatch(onCloseFind())}
            >
              <CloseOutlined />
            </button>
          </Tip>
        </div>
      </div>
    </div>
  );
};

export default FindBar;
