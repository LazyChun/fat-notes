import React from "react";
import styles from "./StaticOptions.less";
import classNames from "classnames";
import { Input, Button } from "antd";
import { useI18n } from "hooks";
import { EmptyHint, OptionItem } from "../";
import { debounce, isEmpty, uniq } from "lodash";
import { useSafeState } from "ahooks";
import { If, Else, Then } from "react-if";
import { Checkbox } from "antd";

interface StaticOptionsProps {
  item: Filter.Item;
  option: Filter.Option;

  // 取消输入
  onCancel?: () => void;
  // 确定按钮
  onConfirm?: (itemKeys: string[]) => void;
}

const StaticOptions = (props: StaticOptionsProps) => {
  const { option, item, onCancel, onConfirm } = props;
  const totalItems = option.selectOptions || [];
  const i18n = useI18n();
  // 搜索字段
  const [searchText, setSearchText] = useSafeState<string>("");
  // 选中的值
  const [selectedValues, setSelectedValues] = useSafeState<string[]>([]);
  // 查询
  const handleSearch = (value: string) => {
    setSearchText(value);
  };
  // 选中维度
  const handleSelect = (value?: string, checked?: boolean) => {
    if (checked) {
      const newSelectedValues = uniq([...selectedValues, value]).map(
        (item) => item || ""
      );
      setSelectedValues(newSelectedValues);
    } else {
      const newSelectedValues = selectedValues.filter((item) => item !== value);
      setSelectedValues(newSelectedValues);
    }
  };
  // 确认按钮
  const handleSave = () => {
    onConfirm?.(selectedValues);
  };
  return (
    <div className={classNames(styles.container)}>
      <div className={styles.inputSearch}>
        <Input.Search
          allowClear={true}
          maxLength={100}
          size={"small"}
          placeholder={i18n.text("common.filter.entity.searchText.placeholder")}
          onChange={debounce((e) => handleSearch(e.target.value?.trim()), 500)}
        />
      </div>
      <If condition={totalItems.length}>
        <Then>
          <div className={styles.container}>
            <Checkbox.Group
              className={styles.checkGroup}
              value={selectedValues}
            >
              {totalItems.map((item, index) => {
                return (
                  <OptionItem
                    key={index}
                    onSelect={handleSelect}
                    option={{ value: item.value, label: String(item.label) }}
                    searchText={searchText}
                  />
                );
              })}
            </Checkbox.Group>
          </div>
          <div className={styles.btnDiv}>
            <Button
              size="small"
              disabled={isEmpty(selectedValues)}
              type="primary"
              onClick={() => handleSave()}
            >
              {i18n.text("common.ok")}
            </Button>
            <Button size="small" onClick={() => onCancel?.()}>
              {i18n.text("common.cancel")}
            </Button>
          </div>
        </Then>
        <Else>
          <EmptyHint />
        </Else>
      </If>
    </div>
  );
};

export default StaticOptions;
