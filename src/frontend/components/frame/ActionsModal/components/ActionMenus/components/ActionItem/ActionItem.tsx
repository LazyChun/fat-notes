import React from "react";
import styles from "./ActionItem.less";
import classNames from "classnames";
import { Tip, Icon, EllipsisText, HighLightText } from "components";
import { Space } from "antd";
import { useI18n } from "hooks";
import { IconType } from "enums";

interface ActionItemProps {
  action: Block.Action;
  onDeleteAction: (actionId: string) => void;
  onAddAction: (parentId: string) => void;
  // 过滤值
  searchValue?: string;
  selected?: boolean;
}

const ActionItem = (props: ActionItemProps) => {
  const { action, onDeleteAction, onAddAction, searchValue, selected } = props;
  const i18n = useI18n();
  return (
    <div
      className={classNames(styles.container, { [styles.selected]: selected })}
    >
      <Space size={2}>
        <EllipsisText title={action.name}>
          <HighLightText searchText={searchValue}>{action.name}</HighLightText>
        </EllipsisText>
      </Space>
      <Space size={2} className={styles.icons}>
        <Tip text={i18n.text("action.children.add.hint")}>
          <Icon
            className={classNames(styles.icon)}
            buttonClass={styles.iconBtn}
            size={14}
            button
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onAddAction(action.id);
            }}
            type={IconType.ADD}
          />
        </Tip>
        <Tip text={i18n.text("action.delete.hint")}>
          <Icon
            className={classNames(styles.icon)}
            buttonClass={styles.iconBtn}
            size={14}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onDeleteAction(action.id);
            }}
            button
            type={IconType.TRASH}
          />
        </Tip>
      </Space>
    </div>
  );
};

export default ActionItem;
