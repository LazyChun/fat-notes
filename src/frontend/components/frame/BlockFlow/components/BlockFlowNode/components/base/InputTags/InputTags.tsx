import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import classNames from "classnames";
import styles from "./InputTags.less";
import { Popover } from "antd";
import { flow } from "utils";
import { Icon } from "components";
import { IconType } from "enums";
import { Else, If, Then } from "react-if";
interface InputTagsProps {
  inParams?: LogicFlow.InParams;
  title?: string;
}

interface TagItem {
  id: string;
  dataType: string;
  name: string;
  warning: boolean;
}

const GAP_PX = 6;
const MORE_BTN_WIDTH_PX = 26;

const formatDataType = (dataType: string) => {
  let t = dataType || "";
  if (!t) return "str";
  // 兼容旧数据：array 映射为标准的 arrObject 类型
  if (t === "array") t = "arrObject";
  const fT = flow.getVarDataType(t);
  return fT?.shortName || t;
};

const getSeparator = (typeLabel: string) => {
  return typeLabel === "{}" || typeLabel === "[]" ? " " : ": ";
};

const TagPill = (props: {
  item: TagItem;
  innerRef?: (el: HTMLSpanElement | null) => void;
}) => {
  const { item, innerRef } = props;
  const typeLabel = formatDataType(item.dataType);
  const sep = getSeparator(typeLabel);
  return (
    <span
      ref={innerRef}
      className={classNames(
        styles.tag,
        item.warning ? styles.warningTag : styles.normalTag,
      )}
    >
      <span className={styles.type}>{typeLabel}</span>
      <span className={styles.sep}>{sep}</span>
      <span className={styles.text}>{item.name}</span>
    </span>
  );
};

const parseRgb = (color: string) => {
  const m = color
    .replace(/\s+/g, "")
    .match(/^rgba?\((\d+),(\d+),(\d+)(?:,([\d.]+))?\)$/i);
  if (!m) return undefined;
  return {
    r: Number(m[1]),
    g: Number(m[2]),
    b: Number(m[3]),
    a: m[4] ? Number(m[4]) : 1,
  };
};

const isTransparent = (color: string) => {
  if (!color) return true;
  if (color === "transparent") return true;
  const rgb = parseRgb(color);
  return rgb ? rgb.a === 0 : false;
};

const findEffectiveBg = (el: HTMLElement | null) => {
  let cur: HTMLElement | null = el;
  while (cur) {
    const bg = getComputedStyle(cur).backgroundColor;
    if (bg && !isTransparent(bg)) return bg;
    cur = cur.parentElement;
  }
  return undefined;
};

const InputTags: React.FC<InputTagsProps> = (props) => {
  const { inParams = [], title } = props;
  const tags: TagItem[] = useMemo(() => {
    return (inParams || []).map((p) => {
      const hasAssign =
        (typeof p.value === "string" && p.value.trim().length > 0) ||
        !!p.varRef;
      const name = p.name?.trim() ? p.name.trim() : "未定义";
      return {
        id: p.id,
        dataType: p.dataType,
        name,
        warning: !hasAssign,
      };
    });
  }, [inParams]);

  const contentRef = useRef<HTMLDivElement>(null);
  const [contentWidth, setContentWidth] = useState(0);
  const [fadeBg, setFadeBg] = useState<string>();
  const [isDarkBg, setIsDarkBg] = useState(false);

  useLayoutEffect(() => {
    if (!contentRef.current) return;
    const el = contentRef.current;
    const ro = new ResizeObserver(() => {
      setContentWidth(el.getBoundingClientRect().width);
    });
    ro.observe(el);
    setContentWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const bg = findEffectiveBg(el);
    if (bg) {
      setFadeBg(bg);
      const rgb = parseRgb(bg);
      if (rgb) {
        const luminance = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b;
        setIsDarkBg(luminance < 140);
      }
    }
  }, []);

  const measureRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const [tagWidths, setTagWidths] = useState<number[]>([]);

  const tagKeySig = useMemo(() => tags.map((t) => t.id).join("|"), [tags]);
  useLayoutEffect(() => {
    const widths = tags.map(
      (_, idx) => measureRefs.current[idx]?.getBoundingClientRect().width || 0,
    );
    setTagWidths(widths);
  }, [tagKeySig]);

  const { visibleTags, hiddenTags } = useMemo(() => {
    if (tags.length === 0) {
      return { visibleTags: [] as TagItem[], hiddenTags: [] as TagItem[] };
    }
    if (
      contentWidth <= 0 ||
      tagWidths.length !== tags.length ||
      tagWidths.some((w) => w <= 0)
    ) {
      return { visibleTags: tags, hiddenTags: [] as TagItem[] };
    }

    const fitsWithin = (maxWidth: number) => {
      let used = 0;
      let count = 0;
      for (let i = 0; i < tags.length; i++) {
        const w = tagWidths[i] || 0;
        const next = used + w + (count > 0 ? GAP_PX : 0);
        if (next > maxWidth) break;
        used = next;
        count++;
      }
      return count;
    };

    const totalWidth =
      tagWidths.reduce((sum, w) => sum + w, 0) + GAP_PX * (tags.length - 1);
    if (totalWidth <= contentWidth) {
      return { visibleTags: tags, hiddenTags: [] as TagItem[] };
    }

    const available = Math.max(0, contentWidth - MORE_BTN_WIDTH_PX - GAP_PX);
    const countWithMore = fitsWithin(available);
    return {
      visibleTags: tags.slice(0, countWithMore),
      hiddenTags: tags.slice(countWithMore),
    };
  }, [contentWidth, tagWidths, tags]);

  const popoverContent = useMemo(() => {
    return (
      <div className={styles.popoverContent}>
        {tags.map((t) => (
          <TagPill key={t.id} item={t} />
        ))}
      </div>
    );
  }, [tags]);

  const fadeStyle = useMemo(() => {
    return fadeBg
      ? ({ ["--tagsFadeBg" as any]: fadeBg } as React.CSSProperties)
      : undefined;
  }, [fadeBg]);

  return (
    <div className={classNames(styles.row, isDarkBg ? styles.dark : null)}>
      <div className={styles.label}>{title || "输入"}</div>
      <div className={styles.content} ref={contentRef}>
        <If condition={tags.length}>
          <Then>
            <div
              className={classNames(
                styles.viewport,
                hiddenTags.length > 0 ? styles.faded : null,
              )}
              style={fadeStyle}
            >
              {visibleTags.map((t) => (
                <TagPill key={t.id} item={t} />
              ))}
            </div>
            {hiddenTags.length > 0 ? (
              <Popover content={popoverContent} trigger="hover">
                <div className={styles.moreBtn}>
                  <Icon size={16} type={IconType.ELLIPSIS} />
                </div>
              </Popover>
            ) : null}
            <div className={styles.measure}>
              {tags.map((t, idx) => (
                <TagPill
                  key={t.id}
                  item={t}
                  innerRef={(el) => {
                    measureRefs.current[idx] = el;
                  }}
                />
              ))}
            </div>
          </Then>
          <Else>--</Else>
        </If>
      </div>
    </div>
  );
};

export default InputTags;
