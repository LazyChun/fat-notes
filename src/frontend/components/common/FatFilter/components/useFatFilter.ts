import { head, isEmpty } from "lodash";
import { useMemo } from "react";
import { basic } from "utils";

interface UseFatFilterProps {
  // 过滤选项
  options: Filter.Option[];
  // 默认展示的过滤项，没有设置默认为第一项
  defaultShow?: string[];
  // 过滤值
  items: Filter.Item[];
  mode?: "classic" | "intuitive";
}

const useFatFilter = (props: UseFatFilterProps) => {
  const { items, options, defaultShow, mode } = props;
  // 展示的item
  const showItems = useMemo(() => {
    if (isEmpty(items) && mode === "intuitive") {
      return [];
    }
    let defaultOptions = options.filter((item) =>
      defaultShow?.includes(item.keyword),
    );
    if (isEmpty(defaultOptions) && mode === "classic") {
      defaultOptions = head(options) ? [head(options)] : [];
    }
    const notDefaultItems = items.filter(
      (item) => !defaultOptions.find((o) => o?.keyword === item.keyword),
    );
    const sItems = defaultOptions
      .map((option) => {
        const existedItem = items.find((i) => i.keyword === option.keyword);
        if (existedItem) {
          return existedItem;
        }
        return {
          id: basic.uuid(),
          keyword: option.keyword,
          value: undefined,
          operator: head(option.operators)?.type,
        };
      })
      .concat(notDefaultItems);
    return sItems;
  }, [$.toKey(defaultShow, items), options, mode]);
  return { showItems };
};

export default useFatFilter;
