import React, { useMemo } from "react";
import { Icon } from "components";
import { IconType } from "enums";
import { Dropdown, MenuProps, Space, Tag } from "antd";
import { When } from "react-if";
import { basic } from "utils";

interface AddDsColBtnProps {
  dsCols: Db.DbsColumn[];
  usedColIds: string[];
  onAddCol: (col: LogicFlow.DsColUpdate) => void;
  dbCols: Db.DbColumn[];
}

const AddDsColBtn = (props: AddDsColBtnProps) => {
  const { dsCols, usedColIds, onAddCol, dbCols } = props;

  // Get unused columns
  const unusedCols = useMemo(() => {
    return dsCols.filter((col) => !usedColIds.includes(col.id));
  }, [dsCols, usedColIds]);

  // Build dropdown menu items
  const menuItems: MenuProps["items"] = useMemo(() => {
    return unusedCols.map((col) => {
      const dbCol = dbCols.find((c) => c.id === col.dbColumnId);
      return {
        key: col.id,
        label: (
          <Space>
            {col.name}
            <When condition={!!dbCol?.dataType}>
              <Tag>{dbCol?.dataType}</Tag>
            </When>
          </Space>
        ),
      };
    });
  }, [unusedCols, dbCols]);

  // Handle menu item click
  const handleMenuClick: MenuProps["onClick"] = ({ key, domEvent }) => {
    domEvent.stopPropagation();
    const selectedCol = dsCols.find((col) => col.id === key);
    if (selectedCol) {
      const newColUpdate: LogicFlow.DsColUpdate = {
        id: basic.uuid(),
        dsColId: selectedCol.id,
        value: "",
      };
      onAddCol(newColUpdate);
    }
  };

  return (
    <When condition={unusedCols.length > 0}>
      <Dropdown
        menu={{ items: menuItems, onClick: handleMenuClick }}
        trigger={["click"]}
        placement="bottomLeft"
        dropdownRender={(menu) => (
          <div
            onMouseDown={(e) => {
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
            }}
          >
            {menu}
          </div>
        )}
      >
        <span>
          <Icon button size={20} type={IconType.ADD} />
        </span>
      </Dropdown>
    </When>
  );
};

export default AddDsColBtn;
