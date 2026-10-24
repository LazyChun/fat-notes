import React from "react";
import { Tooltip } from "antd";
import { IconType } from "enums";
import { useI18n } from "hooks";
import Icon from "../../icons/Icon";
import styles from "./SystemVarMark.less";

// 系统变量标记。名称后的圆叉图标，悬停时说明这是系统变量
const SystemVarMark = () => {
  const i18n = useI18n();
  return (
    <Tooltip
      title={i18n.text("common.var.type.system")}
      placement="top"
      zIndex={2000}
      getPopupContainer={() => document.body}
    >
      <span
        className={styles.mark}
        onMouseDown={(e) => e.preventDefault()}
      >
        <Icon type={IconType.SYSTEM_MARK} size={16} />
      </span>
    </Tooltip>
  );
};

export default SystemVarMark;
