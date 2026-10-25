import React, { useRef } from "react";
import styles from "./FileItem.less";
import classNames from "classnames";
import { FileInput, FileRightMenu } from "./components";
import { useAppSelector } from "reducers/store";
import { peekClipboardPasteable } from "@/components/frame/PrimarySideBar/components/FilesManage/pasteClipboardAsBlocks";

interface FileItemProps {
  fileInfo: Book.Catalog;
  onPreview: (key: string) => void;
  onOpen: (key: string) => void;
}

// 文件单项
const FileItem = (props: FileItemProps) => {
  const { fileInfo, onPreview, onOpen } = props;
  const renamingCatalog = useAppSelector((state) => state.book.renamingCatalog);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  return (
    <FileRightMenu boardId={fileInfo.id} boardName={fileInfo.name}>
      <div
        onClick={(e) => {
          if (fileInfo.id === "new" || renamingCatalog === fileInfo.id) {
            e.stopPropagation();
            e.preventDefault();
            return;
          }
          if (clickTimerRef.current) {
            clearTimeout(clickTimerRef.current);
          }
          clickTimerRef.current = setTimeout(() => {
            onPreview(fileInfo.id);
          }, 200);
          e.stopPropagation();
          e.preventDefault();
        }}
        onDoubleClick={(e) => {
          if (fileInfo.id === "new" || renamingCatalog === fileInfo.id) {
            e.stopPropagation();
            e.preventDefault();
            return;
          }
          if (clickTimerRef.current) {
            clearTimeout(clickTimerRef.current);
            clickTimerRef.current = null;
          }
          onOpen(fileInfo.id);
          e.stopPropagation();
          e.preventDefault();
        }}
        className={classNames(styles.container)}
        onMouseDown={(event) => {
          if (event.button === 2) {
            void peekClipboardPasteable();
          }
        }}
      >
        {fileInfo.id === "new" || renamingCatalog === fileInfo.id ? (
          <FileInput />
        ) : (
          <div title={fileInfo.name} className={classNames(styles.title)}>
            {fileInfo.name}
          </div>
        )}
      </div>
    </FileRightMenu>
  );
};

export default FileItem;
