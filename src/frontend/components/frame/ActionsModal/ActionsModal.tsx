import React from "react";
import { Modal } from "antd";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onClose } from "reducers/block/blockActionSlice";
import { useI18n } from "hooks";
import { ActionsContent, ModalTitle } from "./components";
import { onFetchBoard } from "reducers/board/boardSlice";

const ActionsModal = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { currentBlock, saveLoading, dataLoading } = useAppSelector(
    (state) => state.blockAction
  );
  const boards = useAppSelector((state) => state.board.boards);
  // 更新仪表盘配置数据
  const onReloadBoard = () => {
    dispatch(onFetchBoard({ id: currentBlock.boardId }));
  };

  // 关闭弹框
  const handleClose = () => {
    const board = boards.find((item) => item.id === currentBlock.boardId);
    const block = board.blocks.find((item) => item.id === currentBlock.id);
    if ($.toKey(currentBlock) !== $.toKey(block)) {
      onReloadBoard();
    }
    dispatch(onClose({}));
  };

  return (
    <Modal
      open={!!currentBlock}
      destroyOnHidden
      onCancel={handleClose}
      closable={true}
      footer={null}
      title={<ModalTitle />}
      style={{ minWidth: 960 }}
    >
      <ActionsContent
        wConig={currentBlock}
        dataLoading={dataLoading}
        saveLoading={saveLoading}
      />
    </Modal>
  );
};

export default ActionsModal;
