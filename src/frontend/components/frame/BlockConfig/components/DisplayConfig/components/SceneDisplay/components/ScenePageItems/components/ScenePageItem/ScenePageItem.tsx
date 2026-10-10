import React from "react";
import { DisplayBox } from "../../../../../Common";
import { useI18n } from "hooks";
import styles from "./ScenePageItem.less";
import { Input } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { isEmpty } from "lodash";
import { When } from "react-if";

interface ScenePageItemProps {
  box: BlockOptions.SceneBox;
  index: number;
  canRemove: boolean;
  onRename: (name: string) => void;
  onRemove: (boxId: string) => void;
}

// 场景页面单项配置
const ScenePageItem = (props: ScenePageItemProps) => {
  const { box, index, canRemove, onRename, onRemove } = props;
  const i18n = useI18n();

  // 删除页面 页面内有组件时二次确认
  const handleDelete = async () => {
    if (isEmpty(box?.blocks)) {
      onRemove(box.id);
      return;
    }
    const confirmed = await $.confirm(
      i18n.text("block.scene.page.delete.title"),
      i18n.text("block.scene.page.delete.content"),
    );
    if (confirmed) {
      onRemove(box.id);
    }
  };

  return (
    <DisplayBox className={styles.container}>
      <div className={styles.box}>
        <div className={styles.content}>
          <Input
            placeholder={i18n.text("block.scene.pageName") + (index + 1)}
            value={box?.name}
            maxLength={100}
            onChange={(e) => onRename(e.target.value)}
          />
        </div>
        <div className={styles.remove}>
          <When condition={canRemove}>
            <Icon
              size={16}
              onClick={handleDelete}
              type={IconType.TRASH}
              button
            />
          </When>
        </div>
      </div>
    </DisplayBox>
  );
};

export default ScenePageItem;
