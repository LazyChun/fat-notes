import React, { useMemo, useState } from "react";
import classNames from "classnames";
import styles from "./FilterAdd.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Dropdown } from "antd";
import { filter, basic } from "utils";
import { isEmpty } from "lodash";

interface FilterAddProps {
  // 可重复选项
  repeatable?: boolean;
  // 过滤选项
  options: Filter.Option[];
  // 过滤值
  usedItems: Filter.Item[];
  onAdd?: (item: Filter.Item) => void;
}

const FilterAdd = (props: FilterAddProps) => {
  const { repeatable, options, usedItems, onAdd } = props;
  const i18n = useI18n();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const filterOptions = useMemo(() => {
    if (repeatable) {
      return options;
    }
    return options.filter(
      (item) => !usedItems.find((i) => i.keyword === item.keyword),
    );
  }, [usedItems, repeatable, options]);

  // 添加过滤元素
  const handleAdd = (keyword: string, operator: string) => {
    const newItem: Filter.Item = { id: basic.uuid(), keyword, operator };
    onAdd?.(newItem);
  };

  if (isEmpty(filterOptions)) {
    return null;
  }
  return (
    <div className={classNames(styles.container)}>
      <Dropdown
        trigger={["click"]}
        onOpenChange={setDropdownOpen}
        classNames={{ root: styles.overlay }}
        menu={{
          items: filterOptions.map((o) => {
            return {
              key: o.keyword,
              label: o.label,
              popupClassName: styles.overlay,
              children: o.operators?.map((i) => {
                return {
                  key: o.keyword + "_" + i.type,
                  onClick: () => handleAdd(o.keyword, i.type),
                  label: (
                    <Tip
                      text={i18n.text("filter.operator." + i.type)}
                      placement={"right"}
                    >
                      <div>{filter.getSignByType(i.type)}</div>
                    </Tip>
                  ),
                };
              }),
            };
          }),
        }}
      >
        <Tip
          text={i18n.text("common.filter.add.hint")}
          noTipWhen={dropdownOpen}
        >
          <Icon type={IconType.ADD} button noStopPropagation size={16} />
        </Tip>
      </Dropdown>
    </div>
  );
};

export default FilterAdd;
