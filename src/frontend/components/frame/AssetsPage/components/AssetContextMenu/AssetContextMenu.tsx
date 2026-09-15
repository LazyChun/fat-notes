import React, { useEffect, useRef } from "react";
import { RightMenu } from "components";
import { useI18n } from "hooks";

interface AssetContextMenuProps {
  children: React.ReactNode;
  onEditProperties?: () => void;
  onRename: () => void;
  onCopy: () => void;
  onCut: () => void;
  onDelete: () => void;
}

const AssetContextMenu: React.FC<AssetContextMenuProps> = (props) => {
  const { children, onEditProperties, onRename, onCopy, onCut, onDelete } =
    props;
  const i18n = useI18n();

  // Fix stale closure caused by RightMenu's aggressive useMemo cache on items
  const onEditPropertiesRef = useRef(onEditProperties);
  const onRenameRef = useRef(onRename);
  const onCopyRef = useRef(onCopy);
  const onCutRef = useRef(onCut);
  const onDeleteRef = useRef(onDelete);

  useEffect(() => {
    onEditPropertiesRef.current = onEditProperties;
    onRenameRef.current = onRename;
    onCopyRef.current = onCopy;
    onCutRef.current = onCut;
    onDeleteRef.current = onDelete;
  }, [onEditProperties, onRename, onCopy, onCut, onDelete]);

  return (
    <RightMenu
      items={[
        {
          id: "editAsset",
          title: i18n.text("common.editProperties"),
          bottomLine: true,
          onClick: () => onEditPropertiesRef.current?.(),
        },
        {
          id: "renameAsset",
          title: i18n.text("common.rename"),
          onClick: () => onRenameRef.current(),
        },
        {
          id: "copyAsset",
          title: i18n.text("common.copy"),
          onClick: () => onCopyRef.current(),
        },
        {
          id: "cutAsset",
          title: i18n.text("common.cut"),
          bottomLine: true,
          onClick: () => onCutRef.current(),
        },
        {
          id: "deleteAsset",
          title: i18n.text("common.delete"),

          onClick: () => onDeleteRef.current(),
        },
      ]}
    >
      {children}
    </RightMenu>
  );
};

export default AssetContextMenu;
