import React from "react";
import styles from "./FatFilter.less";
import classNames from "classnames";
import {
  FilterItem,
  FilterAdd,
  IntuitiveFilterItem,
  IntuitiveFilterAdd,
} from "./components";
import useFatFilter from "./components/useFatFilter";
import { If, Else, Then } from "react-if";
import { SizeType } from "antd/lib/config-provider/SizeContext";

interface FatFilterProps {
  // 过滤选项
  options: Filter.Option[];
  // 默认展示的过滤项，没有设置默认为第一项
  defaultShow?: string[];
  // 可重复选项
  repeatable?: boolean;
  // 过滤值
  items: Filter.Item[];
  // 更新过滤值
  onUpdateItems: (items: Filter.Item[]) => void;
  mode?: "classic" | "intuitive";
  // 没有边距
  noPadding?: boolean;
  // 输入框大小
  inputSize?: SizeType;
  // 按下 $ 时提示这些变量
  vars?: LogicFlow.VarItem[];
}

const FatFilter = (props: FatFilterProps) => {
  const {
    defaultShow,
    items,
    repeatable,
    options,
    onUpdateItems,
    mode = "classic",
    noPadding,
    inputSize = "small",
    vars,
  } = props;
  const { showItems } = useFatFilter({ defaultShow, items, options, mode });

  // 更新value
  const handleUpdateValue = (id: string, value: string) => {
    onUpdateItems(
      showItems.map((item) => {
        if (item.id === id) {
          return { ...item, value };
        }
        return item;
      })
    );
  };

  // 更新item
  const handleUpdateItem = (item: Filter.Item) => {
    onUpdateItems(
      showItems.map((i) => {
        if (i.id === item.id) {
          return { ...i, ...item };
        }
        return i;
      })
    );
  };

  return (
    <div
      className={classNames(styles.container, {
        [styles.noPadding]: noPadding,
      })}
    >
      {showItems.map((item, index) => {
        return mode === "classic" ? (
          <FilterItem
            key={index}
            onUpdateValue={handleUpdateValue}
            onRemove={(id) =>
              onUpdateItems(showItems.filter((item) => item.id !== id))
            }
            onUpdateItem={handleUpdateItem}
            item={item}
            options={options}
            inputSize={inputSize}
            vars={vars}
          />
        ) : (
          <IntuitiveFilterItem
            key={index}
            onUpdateValue={handleUpdateValue}
            onRemove={(id) =>
              onUpdateItems(showItems.filter((item) => item.id !== id))
            }
            inputSize={inputSize}
            onUpdateItem={handleUpdateItem}
            item={item}
            options={options}
            vars={vars}
          />
        );
      })}
      <If condition={mode === "intuitive"}>
        <Then>
          <IntuitiveFilterAdd
            options={options}
            inputSize={inputSize}
            usedItems={showItems}
            repeatable={repeatable}
            onAdd={(newItem) => onUpdateItems([...showItems, newItem])}
          />
        </Then>
        <Else>
          <FilterAdd
            options={options}
            usedItems={showItems}
            repeatable={repeatable}
            onAdd={(newItem) => onUpdateItems([...showItems, newItem])}
          />
        </Else>
      </If>
    </div>
  );
};

export default FatFilter;
