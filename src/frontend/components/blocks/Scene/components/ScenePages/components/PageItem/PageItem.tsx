import React, { useEffect } from "react";
import styles from "./PageItem.less";
import classNames from "classnames";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import { Input } from "antd";

interface PageItemProps {
  box: BlockOptions.SceneBox;
  active: boolean;
  editable: boolean;
  canRemove: boolean;
  defaultName: string;
  onSwitchPage: (boxId: string) => void;
  onRemovePage: (boxId: string) => void;
  onRenamePage: (boxId: string, name: string) => void;
}

// 场景页面单项 支持切换、重命名与删除
const PageItem = (props: PageItemProps) => {
  const {
    box,
    active,
    editable,
    canRemove,
    defaultName,
    onSwitchPage,
    onRemovePage,
    onRenamePage,
  } = props;
  const i18n = useI18n();
  const [editMode, setEditMode] = useSafeState(false);
  const [name, setName] = useSafeState(box.name || "");

  useEffect(() => {
    setName(box.name || "");
  }, [box.name]);

  // 确认重命名
  const handleConfirmRename = () => {
    setEditMode(false);
    if ((box.name || "") !== name) {
      onRenamePage(box.id, name);
    }
  };

  return (
    <div
      className={classNames(styles.container, {
        [styles.active]: active,
      })}
      onClick={() => onSwitchPage(box.id)}
    >
      {editMode ? (
        <Input
          autoFocus
          size="small"
          className={styles.nameInput}
          value={name}
          maxLength={100}
          placeholder={defaultName}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setName(e.target.value)}
          onBlur={handleConfirmRename}
          onKeyDown={(e) => {
            if (e.code === "Enter") {
              handleConfirmRename();
            }
            if (e.code === "Escape") {
              setName(box.name || "");
              setEditMode(false);
            }
          }}
        />
      ) : (
        <div className={styles.name} title={box.name || defaultName}>
          {box.name || defaultName}
        </div>
      )}
      {editable && (
        <div className={styles.icons} onClick={(e) => e.stopPropagation()}>
          {!editMode && (
            <Tip text={i18n.text("block.scene.page.rename.hint")}>
              <Icon
                size={14}
                button
                type={IconType.EDIT}
                onClick={() => setEditMode(true)}
              />
            </Tip>
          )}
          {canRemove && (
            <Tip text={i18n.text("block.scene.page.delete.hint")}>
              <Icon
                size={14}
                button
                type={IconType.TRASH}
                onClick={() => onRemovePage(box.id)}
              />
            </Tip>
          )}
        </div>
      )}
    </div>
  );
};

export default PageItem;
