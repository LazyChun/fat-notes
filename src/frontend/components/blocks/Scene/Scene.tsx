import React, { useContext, useMemo } from "react";
import styles from "./Scene.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { ScenePages } from "./components";
import { onUpdateBlock, onUpdateBlocks } from "reducers/board/boardSlice";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  onRemoveSceneActivePage,
  onSwitchScenePage,
} from "reducers/frame/sceneSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { BlockContext } from "contexts";
import { useI18n } from "hooks";
import { basic, block } from "utils";
import { isEmpty } from "lodash";

interface SceneProps {
  item: Block.Item;
  inConfig?: boolean;
}

// 场景组件 支持多级切片页面，通过事件动作在页面间切换
const Scene = (props: SceneProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const { readonly } = useContext(BlockContext);
  const readonlyMode = !!readonly;
  const board = useAppSelector(
    (state) => state.board?.boards?.find((b) => b.id === item.boardId),
  );
  // 配置弹窗中预览的是编辑态卡片，修改需写回 blockEdit.currentBlock
  const editScene = useAppSelector((state) => {
    const current = state.blockEdit.currentBlock;
    return inConfig && current?.id === item.id
      ? current?.options?.scene
      : undefined;
  });
  const isEditing = !!editScene;
  const scene = editScene || item.options?.scene;
  const boxs = useMemo(() => scene?.boxs || [], [scene?.boxs]);
  // 运行时通过事件切换的页面记录
  const runtimeBoxId = useAppSelector(
    (state) => state.scene?.activePages?.[item.id],
  );
  // 当前展示页面：运行时切换记录 > 配置的初始页面 > 第一个页面
  const activeBoxId = useMemo(() => {
    const exists = (id?: string) => !!id && boxs.some((b) => b.id === id);
    if (exists(runtimeBoxId)) return runtimeBoxId;
    if (exists(scene?.selectedBox)) return scene?.selectedBox;
    return boxs[0]?.id;
  }, [boxs, runtimeBoxId, scene?.selectedBox]);
  const showPages = !readonlyMode || !!scene?.showNavigator;

  // 更新场景配置
  const updateScene = (extra: Partial<BlockOptions.Scene>) => {
    const newScene: BlockOptions.Scene = { ...scene, boxs, ...extra };
    if (isEditing) {
      dispatch(onUpdateEditBlock({ path: "options.scene", value: newScene }));
      return;
    }
    dispatch(
      onUpdateBlock({
        ...item,
        options: { ...item?.options, scene: newScene },
      }),
    );
  };

  // 同步子组件容器布局
  const handleUpdateBox = (boxId: string, newBox: BlockOptions.ItemsBox) => {
    updateScene({
      boxs: boxs.map((b) =>
        b.id === boxId ? ({ ...b, ...newBox } as BlockOptions.SceneBox) : b,
      ),
    });
  };

  // 切换页面 仅更新运行时记录，初始页面在配置面板中单独设置
  const handleSwitchPage = (boxId: string) => {
    if (boxId === activeBoxId) return;
    dispatch(onSwitchScenePage({ blockId: item.id, boxId }));
  };

  // 新增页面并切换到新页面
  const handleAddPage = () => {
    const newBox: BlockOptions.SceneBox = {
      id: basic.uuid(),
      blocks: [],
    };
    updateScene({ boxs: boxs.concat(newBox) });
    dispatch(onSwitchScenePage({ blockId: item.id, boxId: newBox.id }));
  };

  // 删除页面 看板中编辑时同时删除页面内的子组件
  const handleRemovePage = async (boxId: string) => {
    const target = boxs.find((b) => b.id === boxId);
    if (!target || boxs.length <= 1) return;
    if (!isEmpty(target.blocks)) {
      const confirmed = await $.confirm(
        i18n.text("block.scene.page.delete.title"),
        i18n.text("block.scene.page.delete.content"),
      );
      if (!confirmed) return;
    }

    const newBoxs = boxs.filter((b) => b.id !== boxId);
    // 配置弹窗中可能取消保存，此时不直接删除看板中的子组件
    if (!isEditing && board) {
      const relIds = target.blocks.map((rel) => rel.id);
      const removeIds = [
        ...relIds,
        ...block.getAllChildrenBlockIds(board.blocks || [], relIds),
      ];
      if (!isEmpty(removeIds)) {
        dispatch(
          onUpdateBlocks(
            board.blocks.filter((b) => !removeIds.includes(b.id)),
          ),
        );
      }
    }
    if (runtimeBoxId === boxId) {
      dispatch(onRemoveSceneActivePage(item.id));
    }
    const extra: Partial<BlockOptions.Scene> = { boxs: newBoxs };
    if (scene?.selectedBox === boxId) {
      extra.selectedBox = newBoxs[0]?.id;
    }
    updateScene(extra);
  };

  // 重命名页面
  const handleRenamePage = (boxId: string, name: string) => {
    updateScene({
      boxs: boxs.map((b) => (b.id === boxId ? { ...b, name } : b)),
    });
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        {showPages && (
          <ScenePages
            boxs={boxs}
            activeBoxId={activeBoxId}
            editable={!readonlyMode}
            onSwitchPage={handleSwitchPage}
            onAddPage={handleAddPage}
            onRemovePage={handleRemovePage}
            onRenamePage={handleRenamePage}
          />
        )}
        <div className={classNames(styles.pages)}>
          {boxs.map((box) => {
            return (
              <div
                key={box.id}
                className={classNames(styles.page, {
                  [styles.pageActive]: box.id === activeBoxId,
                })}
              >
                <BlocksBox
                  cols={item?.layout?.w}
                  blockId={item.id}
                  boardId={item.boardId}
                  box={box}
                  allowDrop={box.id === activeBoxId && !readonlyMode}
                  onUpdateBox={(newBox) => handleUpdateBox(box.id, newBox)}
                />
              </div>
            );
          })}
        </div>
      </div>
    </BlockFrame>
  );
};

export default Scene;
