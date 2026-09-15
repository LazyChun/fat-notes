import React from "react";
import styles from "./AddBlockHeader.less";
import classNames from "classnames";
import { Icon } from "components";
import { IconType } from "enums";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onShowAdd,
  onAddBlockSearch,
  onSwitchAddType,
} from "reducers/block/blockEditSlice";
import { Input, Dropdown, type MenuProps } from "antd";
import { useI18n } from "hooks";

interface AddBlockHeaderProps {}

// 添加组件Sidebar头部
const AddBlockHeader = (props: AddBlockHeaderProps) => {
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  // 关闭Sidebar
  const handleClose = () => {
    dispatch(onShowAdd(false));
  };
  const searchValue = useAppSelector(
    (state) => state.blockEdit.addBlockSearchValue,
  );
  const addType = useAppSelector((state) => state.blockEdit.addType);
  // 查找
  const handleSearch = (value: string) => {
    dispatch(onAddBlockSearch(value));
  };
  const handleMenuClick: MenuProps["onClick"] = ({ key }) => {
    dispatch(onSwitchAddType(String(key)));
  };
  const addTypeText = (() => {
    if (addType === "func") return i18n.text("block.add.selector.func");
    if (addType === "file") return i18n.text("block.add.selector.file");
    return i18n.text("block.add.selector.card");
  })();
  return (
    <div className={classNames(styles.container)}>
      <div className={classNames(styles.left)}>
        <Input
          size={"small"}
          value={searchValue}
          className={classNames(styles.searchInput)}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder={i18n.text("block.add.search.placeholder")}
          allowClear
        />
        <Dropdown
          menu={{
            items: [
              {
                key: "block",
                label: i18n.text("block.add.selector.card"),
              },
              {
                key: "func",
                label: i18n.text("block.add.selector.func"),
              },
              {
                key: "file",
                label: i18n.text("block.add.selector.file"),
              },
            ],
            selectable: true,
            selectedKeys: [addType],
            onClick: handleMenuClick,
          }}
          trigger={["click"]}
        >
          <div className={classNames(styles.blockType)}>
            {addTypeText}
            <Icon size={16} type={IconType.CHEVRON_DOWN} />
          </div>
        </Dropdown>
      </div>
      <Icon
        type={IconType.CLOSE}
        onClick={() => handleClose()}
        size={16}
        button
      />
    </div>
  );
};

export default AddBlockHeader;
