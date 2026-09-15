import React from "react";
import classNames from "classnames";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";

interface AddTableBtnProps {
  onShow?: (open: boolean) => void;
}

// 添加数据表
const AddTableBtn = (props: AddTableBtnProps) => {
  const i18n = useI18n();
  const { onShow } = props;
  return (
    <Tip text={i18n.text("block.dbSource.addTable.hint")}>
      <Icon
        onClick={() => onShow?.(true)}
        size={16}
        button
        type={IconType.ADD}
      />
    </Tip>
  );
};

export default AddTableBtn;
