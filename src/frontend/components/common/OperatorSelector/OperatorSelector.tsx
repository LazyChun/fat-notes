import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./OperatorSelector.less";
import { Dropdown } from "antd";
import { Tip } from "components";
import { useI18n } from "hooks";
import { filter } from "utils";

interface OperatorSelectorProps {
  options: Filter.SelectOption[];
  value?: string;
  onSelect?: (value: string) => void;
}

// 操作符选择器
const OperatorSelector = (props: OperatorSelectorProps) => {
  const { options, value, onSelect } = props;
  const i18n = useI18n();
  // 选择操作符
  const handleSelect = (value: string) => {
    onSelect?.(value);
  };
  const filterOptions = useMemo(() => {
    return options.filter((item) => item.value !== value);
  }, [options, value]);
  return (
    <Dropdown
      trigger={["click"]}
      classNames={{ root: classNames(styles.overlay) }}
      menu={{
        items: filterOptions.map((item) => {
          return {
            label: (
              <Tip
                placement={"left"}
                text={i18n.text("filter.operator." + item.value)}
              >
                <div>{item.label}</div>
              </Tip>
            ),
            key: item.value,
            onClick: () => handleSelect(item.value),
          };
        }),
      }}
    >
      <Tip text={i18n.text("common.filter.operator.tip")}>
        <div className={classNames(styles.container)}>
          {filter.getSignByType(value) || "="}
        </div>
      </Tip>
    </Dropdown>
  );
};

export default OperatorSelector;
