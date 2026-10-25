import React from "react";
import { createPortal } from "react-dom";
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
import { pasteClipboardAsBlocks } from "@/components/frame/PrimarySideBar/components/FilesManage/pasteClipboardAsBlocks";

interface FileRightMenuProps {
  boardId: string;
  boardName: string;
  variant: "file" | "paste";
  point: { x: number; y: number };
  anchor?: { x: number; y: number };
  onClose: () => void;
}

// 文件右键菜单。锚点必须有尺寸：rc-trigger 会把 0 尺寸的 fixed 元素当成不可见，弹层就不会出现。
const FileRightMenu = (props: FileRightMenuProps) => {
  const { boardId, boardName, variant, point, anchor, onClose } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const handleClone = (id: string) => {
    dispatch(onCloneFile({ id }));
  };
  const handleDelete = async (id: string, name: string) => {
    const deleteConfirm = await $.confirm(
      i18n.text("file.manage.delete"),
      i18n.text("file.manage.menu.delete.confirmText", { fileName: name }),
    );
    if (deleteConfirm) {
      dispatch(onDeleteFile({ id }));
    }
  };
  const handleRename = (id: string) => {
    dispatch(onRenamePending(id));
  };
  const handleCreate = (id: string, isParent: boolean) => {
    if (isParent) {
      dispatch(onNewPending({ parentId: id }));
    } else {
      dispatch(onNewPending({ currentId: id }));
    }
  };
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
  const menuItems: UI.RightMenuItem[] = [];
  if (variant === "paste") {
    menuItems.push({
      id: "pasteClipboard",
      title: i18n.text("common.paste"),
      onClick: () => {
        void pasteClipboardAsBlocks(boardId, anchor);
      },
    });
  }
  if (variant === "file") {
    menuItems.push(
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
    );
  }
  if (!menuItems.length) {
    return null;
  }
  return createPortal(
    <RightMenu
      open
      trigger={["click"]}
      getPopupContainer={() => document.body}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      items={menuItems}
    >
      <div
        style={{
          position: "fixed",
          left: point.x,
          top: point.y,
          width: 1,
          height: 1,
          display: "block",
          pointerEvents: "none",
        }}
      />
    </RightMenu>,
    document.body,
  );
};

export default FileRightMenu;
