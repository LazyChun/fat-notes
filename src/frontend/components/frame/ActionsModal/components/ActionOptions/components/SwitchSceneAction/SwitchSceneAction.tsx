import React, { useMemo } from "react";
import styles from "./SwitchSceneAction.less";
import { Select } from "antd";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { BlockType } from "enums";
import { useAppSelector } from "reducers/store";
import { ActionTriggerSelector } from "../common";

interface SwitchSceneActionProps {
  action: Block.Action;
  onUpdateValue: (
    key: keyof Block.Action,
    value: object | null | string | undefined | number
  ) => void;
}

// 切换场景页面动作配置
const SwitchSceneAction = (props: SwitchSceneActionProps) => {
  const { action, onUpdateValue } = props;
  const i18n = useI18n();
  const { currentBlock } = useAppSelector((state) => state.blockAction);
  const { boards } = useAppSelector((state) => state.board);

  const scenes = useMemo(() => {
    const board = boards.find((item) => item.id === currentBlock?.boardId);
    return (board?.blocks || []).filter(
      (item) => item.type === BlockType.scene
    );
  }, [boards, currentBlock?.boardId]);

  const sceneBlock = useMemo(() => {
    return scenes.find((item) => item.id === action.switchScene?.sceneBlockId);
  }, [scenes, action.switchScene?.sceneBlockId]);

  const boxs = useMemo(() => {
    return sceneBlock?.options?.scene?.boxs || [];
  }, [sceneBlock]);

  const handleSelectScene = (sceneBlockId: string) => {
    // 切换场景后清空页面选择
    onUpdateValue("switchScene", { sceneBlockId, boxId: undefined });
  };

  const handleSelectBox = (boxId: string) => {
    onUpdateValue("switchScene", { ...action.switchScene, boxId });
  };

  return (
    <div className={styles.container}>
      <ActionTriggerSelector
        action={action}
        onUpdateTrigger={(t) => onUpdateValue("trigger", t)}
      />
      <FatForm.Item label={i18n.text("action.switchScene.scene.title")}>
        <Select
          style={{ width: 240 }}
          value={action.switchScene?.sceneBlockId}
          onSelect={handleSelectScene}
        >
          {scenes.map((item) => {
            return (
              <Select.Option key={item.id} value={item.id}>
                {item.title || item.defaultTitle || item.id}
              </Select.Option>
            );
          })}
        </Select>
      </FatForm.Item>
      <FatForm.Item label={i18n.text("action.switchScene.page.title")}>
        <Select
          style={{ width: 240 }}
          value={action.switchScene?.boxId}
          disabled={!sceneBlock}
          onSelect={handleSelectBox}
        >
          {boxs.map((box, index) => {
            return (
              <Select.Option key={box.id} value={box.id}>
                {box.name ||
                  `${i18n.text("block.scene.pageName")}${index + 1}`}
              </Select.Option>
            );
          })}
        </Select>
      </FatForm.Item>
    </div>
  );
};

export default SwitchSceneAction;
