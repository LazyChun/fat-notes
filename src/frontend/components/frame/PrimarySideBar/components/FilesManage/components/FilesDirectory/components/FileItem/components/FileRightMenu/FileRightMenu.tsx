import React from "react";
import { RightMenu } from "components";
import { useI18n } from "hooks";
import {
  onCloneFile,
  onDeleteFile,
  onRenamePending,
  onNewPending,
} from "reducers/book/bookSlice";
import { useAppDispatch } from "reducers/store";
import {
  CHAT_INPUT_ADD_REF_EVENT,
  type ChatRef,
} from "@/components/frame/FatAgentChat/types";

interface FileRightMenuProps {
  boardId: string;
  boardName: string;
  children: React.ReactNode;
}

const FileRightMenu = (props: FileRightMenuProps) => {
  const { boardId, boardName, children } = props;
  // 国际化
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 克隆文件
  const handleClone = (id: string) => {
    dispatch(onCloneFile({ id }));
  };
  // 删除文件
  const handleDelete = async (id: string, name: string) => {
    const deleteConfirm = await $.confirm(
      i18n.text("file.manage.delete"),
      i18n.text("file.manage.menu.delete.confirmText", { fileName: name }),
    );
    if (deleteConfirm) {
      dispatch(onDeleteFile({ id }));
    }
  };
  // 重命名文件
  const handleRename = (id: string) => {
    dispatch(onRenamePending(id));
  };
  // 创建文件
  const handleCreate = (id: string, isParent: boolean) => {
    if (isParent) {
      dispatch(onNewPending({ parentId: id }));
    } else {
      dispatch(onNewPending({ currentId: id }));
    }
  };
  // Add this file as a reference chip to the AI chat input
  const handleAddToChat = () => {
    const ref: ChatRef = {
      id: `bookFile:${boardId}`,
      type: "bookFile",
      label: boardName || boardId,
      bookId: boardId,
    };
    window.dispatchEvent(
      new CustomEvent(CHAT_INPUT_ADD_REF_EVENT, { detail: ref }),
    );
  };
  return (
    <RightMenu
      items={[
        {
          id: "newFile",
          title: i18n.text("file.manage.menu.newFile"),
          onClick: () => {
            handleCreate(boardId, false);
          },
        },
        {
          id: "newFileAsChild",
          title: i18n.text("file.manage.menu.newFileAsChild"),
          bottomLine: true,
          onClick: () => {
            handleCreate(boardId, true);
          },
        },
        {
          id: "cloneFile",
          title: i18n.text("common.clone"),
          shortcutKey: "Ctrl+C",
          onClick: () => {
            handleClone(boardId);
          },
        },
        {
          id: "renameFile",
          title: i18n.text("common.rename"),
          shortcutKey: "Shift+F6",
          bottomLine: true,
          onClick: () => {
            handleRename(boardId);
          },
        },
        {
          id: "addToChat",
          title: i18n.text("chat.context.addToChat"),
          bottomLine: true,
          onClick: handleAddToChat,
        },
        {
          id: "deleteFile",
          title: i18n.text("common.delete"),
          shortcutKey: "Delete",
          onClick: () => handleDelete(boardId, boardName),
        },
      ]}
    >
      {children}
    </RightMenu>
  );
};

export default FileRightMenu;
