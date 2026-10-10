import React from "react";
import { Button } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { DisplayCollapse, DisplayHighLight } from "../../../Common";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { useI18n } from "hooks";
import styles from "./ScenePageItems.less";
import { ScenePageItem } from "./components";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { onSwitchScenePage } from "reducers/frame/sceneSlice";
import { basic } from "utils";

// 场景页面配置 新增/重命名/删除页面
const ScenePageItems = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const blockId = useAppSelector((state) => state.blockEdit.currentBlock?.id);
  const scene = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.scene,
  );
  const boxs = scene?.boxs || [];

  // 更新场景配置
  const updateScene = (extra: Partial<BlockOptions.Scene>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.scene",
        value: { ...scene, boxs, ...extra },
      }),
    );
  };

  // 删除页面 初始页面被删除时回退到首个页面
  const handleRemove = (boxId: string) => {
    const newBoxs = boxs.filter((b) => b.id !== boxId);
    const extra: Partial<BlockOptions.Scene> = { boxs: newBoxs };
    if (scene?.selectedBox === boxId) {
      extra.selectedBox = newBoxs[0]?.id;
    }
    updateScene(extra);
  };

  // 重命名页面
  const handleRename = (boxId: string, name: string) => {
    updateScene({
      boxs: boxs.map((b) => (b.id === boxId ? { ...b, name } : b)),
    });
  };

  // 新增页面 并在预览中切换到新页面
  const handleAdd = () => {
    const newBox: BlockOptions.SceneBox = { id: basic.uuid(), blocks: [] };
    updateScene({ boxs: boxs.concat(newBox) });
    if (blockId) {
      dispatch(onSwitchScenePage({ blockId, boxId: newBox.id }));
    }
  };

  return (
    <DisplayCollapse
      defaultExpand={true}
      title={i18n.text("block.scene.display.pages")}
    >
      <div className={styles.container}>
        {boxs.map((box, index) => {
          return (
            <ScenePageItem
              key={box.id}
              box={box}
              index={index}
              canRemove={boxs.length > 1}
              onRemove={handleRemove}
              onRename={(name) => handleRename(box.id, name)}
            />
          );
        })}
        <Button
          type={"primary"}
          size={"small"}
          style={{ marginTop: 4 }}
          onClick={handleAdd}
          icon={<PlusOutlined />}
        >
          <DisplayHighLight>
            {i18n.text("block.scene.pages.add")}
          </DisplayHighLight>
        </Button>
      </div>
    </DisplayCollapse>
  );
};

export default ScenePageItems;
