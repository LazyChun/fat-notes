import React from "react";
import { Tip } from "components";

export interface MulitHightLightProps {
  children?: string;
  items: UI.HighLightText[];
  // 样式
  className?: string;
  // 高亮字体大小
  highLightFontWeight?: number;
  // 搞了类型
  highLightClass?: string;
}

// 高亮文本
const MulitHighLight = (props: MulitHightLightProps) => {
  const { items, className, children, highLightFontWeight, highLightClass } =
    props;
  // 高亮搜索到的字符
  const highLight = (val: string, level: number = 0) => {
    const item = items[level];
    if (!item || !item?.text) {
      return val || "";
    }
    const searchLowerCase = item.text?.trim().toLowerCase();
    let index = 0;
    let newSearch = "";
    if (searchLowerCase && val.toLowerCase().indexOf(searchLowerCase) !== -1) {
      index = val.toLowerCase().indexOf(searchLowerCase);
      newSearch = val.substring(index, index + searchLowerCase.length);
    }
    const highValue = (
      <span
        className={highLightClass}
        style={{
          color: item.color || "#000",
          fontWeight: highLightFontWeight || 600,
          cursor: item.link ? "pointer" : "text",
        }}
        onClick={() =>
          !item.link
            ? null
            : item.linkNewPage
            ? $.open(item.link)
            : $.push(item.link)
        }
      >
        {newSearch}
      </span>
    );
    if (newSearch && val.indexOf(newSearch) !== -1) {
      return (
        <span>
          {highLight(val.substring(0, index), level + 1)}
          {item.linkTitle ? (
            <Tip text={item.linkTitle}>{highValue}</Tip>
          ) : (
            highValue
          )}
          {highLight(val.substring(index + newSearch.length))}
        </span>
      );
    } else {
      return <span>{highLight(val, level + 1)}</span>;
    }
  };
  return <span className={className}>{highLight(children || "")}</span>;
};

export default MulitHighLight;
