import React from "react";
import styles from "./SearchButton.less";
import { SearchOutlined } from "@ant-design/icons";
import classNames from "classnames";
import { useI18n } from "hooks";

interface SearchButtonProps {
  visible?: boolean;
  onClick?: () => void;
}

// 查询按钮组件
const SearchButton = (props: SearchButtonProps) => {
  const { visible, onClick } = props;
  const i18n = useI18n();

  const handleClick = React.useCallback(() => {
    onClick?.();
  }, [onClick]);

  return (
    <div
      className={classNames(styles.searchBox, visible ? styles.active : "")}
      onClick={handleClick}
    >
      <SearchOutlined className={styles.icon} />
      <span className={styles.text}>
        {i18n.text("common.globalSearch.button.placeholder")}
      </span>
      <span className={styles.shortcut}>Ctrl + K</span>
    </div>
  );
};

export default SearchButton;
