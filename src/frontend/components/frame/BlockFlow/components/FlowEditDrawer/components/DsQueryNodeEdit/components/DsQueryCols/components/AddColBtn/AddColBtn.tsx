import React, { useMemo } from "react";
import styles from "./AddColBtn.less";
import { IconType } from "enums";
import { Icon } from "components";
import { Dropdown } from "antd";
import type { MenuProps } from "antd";

interface AddColBtnProps {
  dsCols: Db.DbsColumn[];
  onAddCol: (dsColId: string) => void;
}

const AddColBtn = (props: AddColBtnProps) => {
  const { dsCols, onAddCol } = props;

  const menuItems: MenuProps["items"] = useMemo(() => {
    return dsCols.map((col) => ({
      key: col.id,
      label: col.name,
      onClick: () => onAddCol(col.id),
    }));
  }, [dsCols, onAddCol]);

  return (
    <Dropdown menu={{ items: menuItems }} trigger={["click"]}>
      <Icon size={16} button type={IconType.ADD} />
    </Dropdown>
  );
};

export default AddColBtn;
