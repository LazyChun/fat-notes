import React from "react";
import styles from "./SearchNodesInput.less";
import { Input } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";

interface SearchNodesInputProps {
  searchValue?: string;
  onUpdateValue: (v: string) => void;
}

const SearchNodesInput = (props: SearchNodesInputProps) => {
  const { searchValue, onUpdateValue } = props;
  const i18n = useI18n();
  return (
    <div
      className={styles.container}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <Input
        style={{ borderRadius: 6 }}
        placeholder={i18n.text("block.flow.node.search.placeholder")}
        prefix={<Icon size={16} type={IconType.SEARCH} />}
        value={searchValue}
        onChange={(e) => onUpdateValue(e.target.value)}
      />
    </div>
  );
};

export default SearchNodesInput;
