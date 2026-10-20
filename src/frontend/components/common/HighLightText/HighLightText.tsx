/**
 * 按关键词拆段并强调命中文本
 *
 * @author AgentCode
 * @date 2026-09-12
 */
import React from "react";

export interface HighLightRange {
  start: number;
  end: number;
}

export interface HighLightTextProps {
  children?: string;
  searchText?: string;
  /** 显式命中区间（如拼音匹配），优先于 searchText */
  ranges?: HighLightRange[];
  className?: string;
  highLightColor?: string;
  highLightFontSize?: number;
  highLightClass?: string;
}

interface TextPiece {
  text: string;
  hit: boolean;
}

// 大小写不敏感，标出关键词每一次出现 - AgentCode
const splitPieces = (source: string, keyword: string): TextPiece[] => {
  if (!keyword) {
    return [{ text: source, hit: false }];
  }
  const pieces: TextPiece[] = [];
  const lowerSource = source.toLocaleLowerCase();
  const lowerKeyword = keyword.toLocaleLowerCase();
  let cursor = 0;
  let found = lowerSource.indexOf(lowerKeyword, cursor);
  while (found !== -1) {
    if (found > cursor) {
      pieces.push({ text: source.slice(cursor, found), hit: false });
    }
    pieces.push({
      text: source.slice(found, found + keyword.length),
      hit: true,
    });
    cursor = found + keyword.length;
    found = lowerSource.indexOf(lowerKeyword, cursor);
  }
  if (cursor < source.length) {
    pieces.push({ text: source.slice(cursor), hit: false });
  }
  return pieces;
};

/** 按显式区间拆段（用于拼音等非原文子串命中） */
const splitByRanges = (
  source: string,
  ranges: HighLightRange[],
): TextPiece[] => {
  if (!source || !ranges?.length) {
    return [{ text: source, hit: false }];
  }
  const sorted = ranges
    .map((r) => ({
      start: Math.max(0, Math.min(source.length, r.start)),
      end: Math.max(0, Math.min(source.length, r.end)),
    }))
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start);
  if (!sorted.length) {
    return [{ text: source, hit: false }];
  }
  const pieces: TextPiece[] = [];
  let cursor = 0;
  for (const range of sorted) {
    if (range.start < cursor) continue;
    if (range.start > cursor) {
      pieces.push({ text: source.slice(cursor, range.start), hit: false });
    }
    pieces.push({ text: source.slice(range.start, range.end), hit: true });
    cursor = range.end;
  }
  if (cursor < source.length) {
    pieces.push({ text: source.slice(cursor), hit: false });
  }
  return pieces;
};

const HighLightText = (props: HighLightTextProps) => {
  const {
    searchText,
    ranges,
    children,
    highLightColor,
    highLightFontSize,
    highLightClass,
    className,
  } = props;

  const source = children || "";
  const keyword = searchText?.trim() ?? "";
  const pieces =
    ranges && ranges.length > 0
      ? splitByRanges(source, ranges)
      : splitPieces(source, keyword);
  const hasHit = pieces.some((p) => p.hit);

  if (!hasHit) {
    return <span className={className}>{children}</span>;
  }

  return (
    <span className={className}>
      {pieces.map((piece, i) =>
        piece.hit ? (
          <span
            key={i}
            className={highLightClass}
            style={{
              color: highLightColor || "#000",
              fontWeight: highLightFontSize || 600,
            }}
          >
            {piece.text}
          </span>
        ) : (
          piece.text
        ),
      )}
    </span>
  );
};

export default HighLightText;
