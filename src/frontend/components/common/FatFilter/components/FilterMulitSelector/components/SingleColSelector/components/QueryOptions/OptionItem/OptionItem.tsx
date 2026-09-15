import React from "react";
import { HighLightText } from "components";
import styles from "./OptionItem.less";
import { Checkbox, Tooltip } from "antd";

interface OptionItemProps {
  onSelect?: (value?: string, checked?: boolean) => void;
  searchText?: string;
  option: UI.Option;
}

const OptionItem = (props: OptionItemProps) => {
  const { searchText, option, onSelect } = props;
  return (
    <div className={styles.container}>
      <Checkbox
        value={option.value}
        onChange={(e) => {
          const checked = e.target.checked;
          onSelect?.(option.value, checked);
        }}
      >
        <Tooltip title={option.label || ""}>
          <span className={styles.itemLabel}>
            <HighLightText searchText={searchText}>
              {option.label?.toString() || "--"}
            </HighLightText>
          </span>
        </Tooltip>
      </Checkbox>
    </div>
  );
};

export default OptionItem;
