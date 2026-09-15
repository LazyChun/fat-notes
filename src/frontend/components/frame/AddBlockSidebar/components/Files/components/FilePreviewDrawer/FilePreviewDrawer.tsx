import React from "react";
import styles from "./FilePreviewDrawer.less";
import classNames from "classnames";
import { Drawer } from "antd";
import { useI18n } from "hooks";
import { FilePreviewBoard } from "./components";

interface FilePreviewDrawerProps {
  boardId: string;
  open: boolean;
  onClose: () => void;
}

const FilePreviewDrawer: React.FC<FilePreviewDrawerProps> = (props) => {
  const { boardId, open, onClose } = props;
  const i18n = useI18n();
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={i18n.text("block.add.file.preview.title")}
      placement={"left"}
      size={560}
      destroyOnHidden={true}
      styles={{
        header: { position: "relative", zIndex: 2 },
        body: { padding: 0, position: "relative", zIndex: 1, overflow: "auto" },
      }}
    >
      <div className={classNames(styles.container)}>
        {boardId ? (
          <FilePreviewBoard boardId={boardId} />
        ) : (
          <div className={classNames(styles.empty)}>
            {i18n.text("block.add.file.preview.empty")}
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default FilePreviewDrawer;
