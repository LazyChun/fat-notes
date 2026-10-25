import React, { useRef, useState } from "react";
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
import {
  getPasteableCache,
  pasteClipboardAsBlocks,
  peekClipboardPasteable,
} from "@/components/frame/PrimarySideBar/components/FilesManage/pasteClipboardAsBlocks";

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
  const openSeqRef = useRef(0);
  const [canPaste, setCanPaste] = useState(false);
  const handleOpenChange = (next: boolean) => {
    if (!next) {
      openSeqRef.current += 1;
      setCanPaste(false);
      return;
    }
    const seq = openSeqRef.current + 1;
    openSeqRef.current = seq;
    if (!boardId || boardId === "new") {
      setCanPaste(false);
      return;
    }
    const cached = getPasteableCache();
    if (cached !== null) {
      setCanPaste(cached);
      return;
    }
    void peekClipboardPasteable().then((pasteable) => {
      if (openSeqRef.current !== seq) return;
      setCanPaste(pasteable);
    });
  };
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
  const menuItems: UI.RightMenuItem[] = [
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
      bottomLine: !canPaste,
      onClick: () => {
        handleCreate(boardId, true);
      },
    },
  ];
  if (canPaste) {
    menuItems.push({
      id: "pasteClipboard",
      title: i18n.text("common.paste"),
      bottomLine: true,
      onClick: () => {
        void pasteClipboardAsBlocks(boardId);
      },
    });
  }
  menuItems.push(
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
  );
  return (
    <RightMenu onOpenChange={handleOpenChange} items={menuItems}>
      {children}
    </RightMenu>
  );
};

export default FileRightMenu;
