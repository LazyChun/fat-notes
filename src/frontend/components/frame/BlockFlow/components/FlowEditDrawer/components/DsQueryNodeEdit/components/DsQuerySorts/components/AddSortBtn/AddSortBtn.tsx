import React, { useMemo } from "react";
import styles from "./AddSortBtn.less";
import { IconType } from "enums";
import { Icon } from "components";
import { Dropdown } from "antd";
import type { MenuProps } from "antd";

interface AddSortBtnProps {
  dsCols: Db.DbsColumn[];
  onAddSort: (dsColId: string) => void;
}

const AddSortBtn = (props: AddSortBtnProps) => {
  const { dsCols, onAddSort } = props;

  const menuItems: MenuProps["items"] = useMemo(() => {
    return dsCols.map((col) => ({
      key: col.id,
      label: col.name,
      onClick: () => onAddSort(col.id),
    }));
  }, [dsCols, onAddSort]);

  return (
    <Dropdown menu={{ items: menuItems }} trigger={["click"]}>
      <Icon size={16} button type={IconType.ADD} />
    </Dropdown>
  );
};

export default AddSortBtn;
