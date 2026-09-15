import React from "react";
import { color } from "utils";
import { Tag } from "antd";

interface FatTagProps {
  tagItem: { color?: string; name?: React.ReactNode };
  tagProps?: { closable?: boolean; onClose?: () => void; className?: string };
}
const FatTag = (props: FatTagProps) => {
  const { tagItem, tagProps } = props;
  const bgColor = tagItem.color?.trim() || "#1677ff";
  const isBgDark = !!color.isDarkColor(bgColor);
  const isBgTransparent = color.isTransparent(bgColor);
  const textColor = isBgTransparent
    ? undefined
    : isBgDark
      ? "#ffffff"
      : "rgba(0,0,0,0.88)";

  return (
    <Tag
      className={tagProps?.className}
      closable={tagProps?.closable}
      onClose={tagProps?.onClose}
      style={{
        backgroundColor: bgColor,
        borderColor: bgColor,
        color: textColor,
        marginInlineEnd: 0,
      }}
    >
      {tagItem.name}
    </Tag>
  );
};

export default FatTag;
