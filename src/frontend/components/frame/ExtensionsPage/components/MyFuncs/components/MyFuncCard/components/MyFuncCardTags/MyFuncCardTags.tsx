import React, { useMemo } from "react";
import styles from "../../MyFuncCard.less";
import { Tag } from "antd";
import { useAppSelector } from "reducers/store";
import { color } from "utils";
import type { SystemTagItem } from "reducers/settings/systemDataSlice";

interface MyFuncCardTagsProps {
  tagIds?: string[];
}

const MyFuncCardTags: React.FC<MyFuncCardTagsProps> = ({ tagIds }) => {
  const systemTags = useAppSelector((state) => state.systemData.tags);

  const tagsMap = useMemo(() => {
    const map = new Map<string, SystemTagItem>();
    systemTags.forEach((t) => map.set(t.id, t));
    return map;
  }, [systemTags]);

  return (
    <div className={styles.cardTags}>
      {tagIds?.map((tagId) => {
        const sysTag = tagsMap.get(tagId);
        const tagName = sysTag ? sysTag.name : "--";
        const bgColor =
          sysTag?.color?.trim() || "var(--fat-bg-color-hover, #f0f0f0)";
        let textColor: string | undefined = undefined;

        if (sysTag?.color?.trim()) {
          const isBgDark = !!color.isDarkColor(bgColor);
          const isBgTransparent = color.isTransparent(bgColor);
          textColor = isBgTransparent
            ? undefined
            : isBgDark
              ? "#ffffff"
              : "rgba(0,0,0,0.88)";
        }

        return (
          <Tag
            key={tagId}
            className={styles.tag}
            variant="filled"
            style={{
              backgroundColor: bgColor,
              color: textColor,
            }}
          >
            {tagName}
          </Tag>
        );
      })}
    </div>
  );
};

export default MyFuncCardTags;
