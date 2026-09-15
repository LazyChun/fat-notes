import React, { useEffect, useMemo } from "react";
import styles from "./MulitHighLightInput.less";
import classNames from "classnames";
import { isEmpty, last } from "lodash";
import { InputItem } from "./components";
import { basic } from "utils";
interface MulitHighLightInputProps {
  items: UI.HighLightText[];
  onChange: (items: UI.HighLightText[]) => void;
  searchText?: string;
  searchColor?: string;
  searchClass?: string;
}

const DEFAULT_ITEM: UI.HighLightText = {
  id: basic.uuid(),
  text: "",
  color: "#2994ff",
};

// 多级高亮输入器
const MulitHighLightInput = (props: MulitHighLightInputProps) => {
  const { items, onChange, searchColor, searchText, searchClass } = props;
  useEffect(() => {
    if (isEmpty(items)) {
      onChange([DEFAULT_ITEM]);
    }
  }, [items.length]);

  // 添加item
  const handleAdd = () => {
    const lastItem = last(items);
    const newItem = { ...lastItem, id: basic.uuid() };
    onChange([...items, newItem]);
  };

  // 删除item
  const handleRemove = (id: string) => {
    if (items.length > 1) {
      onChange(items.filter((item) => item.id !== id));
    }
  };

  // 更新item
  const handleUpdate = (item: UI.HighLightText) => {
    const newItems = items.map((i) => {
      if (i.id === item.id) {
        return { ...item };
      }
      return i;
    });
    onChange(newItems);
  };

  return (
    <div className={classNames(styles.container)}>
      {items.map((item, index) => {
        return (
          <InputItem
            key={item.id}
            item={item}
            isLastOne={index === items.length - 1}
            itemLength={items.length || 0}
            searchColor={searchColor}
            searchText={searchText}
            searchClass={searchClass}
            onAdd={handleAdd}
            onRemove={handleRemove}
            onUpdate={handleUpdate}
          />
        );
      })}
    </div>
  );
};

export default MulitHighLightInput;
