/**
 * 按关键词拆段并强调命中文本
 *
 * @author AgentCode
 * @date 2026-09-12
 */
import React from "react";

export interface HighLightTextProps {
  children?: string;
  searchText?: string;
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

const HighLightText = (props: HighLightTextProps) => {
  const {
    searchText,
    children,
    highLightColor,
    highLightFontSize,
    highLightClass,
    className,
  } = props;

  const keyword = searchText?.trim() ?? "";
  const pieces = splitPieces(children || "", keyword);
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
