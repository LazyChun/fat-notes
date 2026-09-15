import React, { useRef, useState, useEffect } from "react";
import styles from "./AssetListItem.less";
import classnames from "classnames";
import dayjs from "dayjs";
import { byte } from "utils";
import { AssetThumbnail, AssetContextMenu } from "../";
import { useI18n } from "hooks";
import { message, Input, Popover, Form, Button } from "antd";
import type { InputRef } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { TagsSelector, FatForm, Icon, Tip } from "components";
import { IconType } from "enums";
import {
  deleteAsset,
  renameAsset,
  copyAsset,
  cutAsset,
  moveAsset,
  updateAsset,
  setClipboardAsset,
} from "reducers/asset/assetSlice";

interface AssetListItemProps {
  guid: string;
  filePath: string;
  fileType: string;
  fileName: string;
  fileSize: number;
  createdAt: number;
  description?: string;
  tags?: string[];
  keyword?: string;
  onRefresh?: () => void;
  onNavigate?: (path: string) => void;
  asset: Asset.Item;
  autoShowDetail?: boolean;
  isActive?: boolean;
  onHoverAsset?: (asset: Asset.Item | null, rect?: DOMRect) => void;
  onAssetInfoClick?: (asset: Asset.Item, rect: DOMRect) => void;
}

const renderHighlightedText = (text: string, highlight?: string) => {
  if (!highlight) return text;
  const parts = text.split(new RegExp(`(${highlight})`, "gi"));
  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === highlight.toLowerCase() ? (
          <span key={index} className={styles.highlight}>
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
};

const AssetListItem: React.FC<AssetListItemProps> = (props) => {
  const {
    guid,
    filePath,
    fileType,
    fileName,
    fileSize,
    createdAt,
    description,
    tags,
    keyword,
    onRefresh,
    onNavigate,
    asset,
    autoShowDetail = true,
    isActive = false,
    onHoverAsset,
    onAssetInfoClick,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const clipboardAsset = useAppSelector((state) => state.asset.clipboardAsset);
  const [currentName, setCurrentName] = useState(fileName);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renamingValue, setRenamingValue] = useState(fileName);
  const [isEditingProps, setIsEditingProps] = useState(false);
  const [propsForm] = Form.useForm();
  const inputRef = useRef<InputRef>(null);
  const isSubmittingRenameRef = useRef(false);

  const isCopied =
    clipboardAsset?.guid === guid && clipboardAsset.type === "copy";
  const isCut = clipboardAsset?.guid === guid && clipboardAsset.type === "cut";

  useEffect(() => {
    setCurrentName(fileName);
    setRenamingValue(fileName);
  }, [fileName]);

  useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus();
      const dotIndex = currentName.lastIndexOf(".");
      if (dotIndex > 0) {
        inputRef.current.setSelectionRange(0, dotIndex);
      } else {
        inputRef.current.select();
      }
    }
  }, [isRenaming, currentName]);

  const handleRename = () => {
    setRenamingValue(currentName);
    setIsRenaming(true);
  };

  const handleEditProperties = () => {
    propsForm.setFieldsValue({ description, tags });
    setIsEditingProps(true);
  };

  const handleSaveProperties = async () => {
    try {
      const values = await propsForm.validateFields();
      const res = await updateAsset(guid, values);
      if (res.isOk) {
        message.success(
          i18n.text("common.save.success") || "Saved successfully",
        );
        setIsEditingProps(false);
        onRefresh?.();
      } else {
        message.error(
          res.message || i18n.text("common.save.failed") || "Failed to save",
        );
      }
    } catch (e) {
      // validation failed
    }
  };

  const handleRenameConfirm = async () => {
    if (isSubmittingRenameRef.current) {
      return;
    }

    const trimmed = renamingValue.trim();
    if (!trimmed) {
      message.warning(i18n.text("common.asset.rename.empty"));
      return;
    }
    if (trimmed === currentName) {
      setIsRenaming(false);
      return;
    }

    isSubmittingRenameRef.current = true;
    try {
      const res = await renameAsset(guid, trimmed);
      if (res.isOk) {
        message.success(i18n.text("common.asset.rename.success"));
        setCurrentName(trimmed);
        setRenamingValue(trimmed);
        setIsRenaming(false);
        onRefresh?.();
      } else {
        message.error(res.message || i18n.text("common.asset.rename.failed"));
      }
    } finally {
      isSubmittingRenameRef.current = false;
    }
  };

  const handleRenameCancel = () => {
    setIsRenaming(false);
    setRenamingValue(currentName);
  };

  const handleRenameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void handleRenameConfirm();
    } else if (e.key === "Escape") {
      handleRenameCancel();
    }
  };

  const handleCopy = async () => {
    const res = await copyAsset(guid);
    if (res.isOk) {
      dispatch(setClipboardAsset({ guid, type: "copy" }));
      message.success(i18n.text("common.copy.success"));
    } else {
      message.error(res.message || i18n.text("common.copy.failed"));
    }
  };

  const handleCut = async () => {
    const res = await cutAsset(guid);
    if (res.isOk) {
      dispatch(setClipboardAsset({ guid, type: "cut" }));
      message.success(i18n.text("common.cut.success"));
    } else {
      message.error(res.message || i18n.text("common.cut.failed"));
    }
  };

  const handleDelete = async () => {
    const confirmed = await $.confirm(
      i18n.text("common.confirm.delete"),
      i18n.text("common.asset.delete.confirm", { fileName: currentName }),
    );
    if (!confirmed) return;
    const res = await deleteAsset(guid);
    if (res.isOk) {
      message.success(i18n.text("common.asset.delete.success"));
      onRefresh?.();
    } else {
      message.error(res.message || i18n.text("common.asset.delete.failed"));
    }
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    if (fileType === "folder") {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData("application/fat-asset-guid", guid);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (fileType === "folder") {
      if (
        Array.from(e.dataTransfer.types).includes("application/fat-asset-guid")
      ) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    if (fileType === "folder") {
      const sourceGuid = e.dataTransfer.getData("application/fat-asset-guid");
      if (sourceGuid && sourceGuid !== guid) {
        e.preventDefault();
        e.stopPropagation();
        try {
          const res = await moveAsset(sourceGuid, filePath);
          if (res.isOk) {
            message.success(
              i18n.text("common.move.success") || "Moved successfully",
            );
            onRefresh?.();
          } else {
            message.error(
              res.message || i18n.text("common.move.failed") || "Move failed",
            );
          }
        } catch (error) {
          console.error(error);
        }
      }
    }
  };

  const handleInfoClick = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const target = e.currentTarget as HTMLElement;
    const row = target.closest<HTMLElement>(`.${styles.listRow}`);
    const rect = (row || target).getBoundingClientRect();
    onAssetInfoClick?.(asset, rect);
  };

  const itemContent = (
    <div
      className={classnames(styles.listRow, {
        [styles.copied]: isCopied,
        [styles.cut]: isCut,
        [styles.active]: isActive,
      })}
      draggable={fileType !== "folder"}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onContextMenu={(e) => e.stopPropagation()}
      onClick={() => {
        if (fileType === "folder") {
          onNavigate?.(filePath);
        }
      }}
      onMouseEnter={(e) => {
        if (!autoShowDetail) return;
        onHoverAsset?.(asset, e.currentTarget.getBoundingClientRect());
      }}
      onMouseLeave={() => {
        if (!autoShowDetail) return;
        onHoverAsset?.(null);
      }}
    >
      <div className={styles.colName}>
        <div className={styles.miniThumbnail}>
          <AssetThumbnail filePath={filePath} fileType={fileType} size={28} />
          {!autoShowDetail && (
            <Tip
              title={i18n.text("common.asset.detail.view")}
              type="tooltip"
              placement="right"
            >
              <Icon
                type={IconType.INFO}
                size={14}
                button
                className={styles.detailToggle}
                onClick={handleInfoClick}
              />
            </Tip>
          )}
        </div>
        {isRenaming ? (
          <Input
            ref={inputRef}
            className={styles.renameInput}
            value={renamingValue}
            onChange={(e) => setRenamingValue(e.target.value)}
            onBlur={() => void handleRenameConfirm()}
            onKeyDown={handleRenameKeyDown}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span className={styles.nameText}>
            {renderHighlightedText(currentName, keyword)}
          </span>
        )}
      </div>
      <div className={styles.colSize}>
        {fileType === "folder"
          ? "-"
          : byte?.formatBytes
            ? byte.formatBytes(fileSize)
            : fileSize}
      </div>
      <div className={styles.colType}>{fileType}</div>
      <div className={styles.colDate}>
        {createdAt > 0
          ? dayjs(createdAt * 1000).format("YYYY-MM-DD HH:mm")
          : "-"}
      </div>
    </div>
  );

  const popoverContent = (
    <div style={{ width: 300 }} onClick={(e) => e.stopPropagation()}>
      <FatForm form={propsForm} layout="vertical">
        <FatForm.Item
          name="description"
          label={i18n.text("common.description")}
        >
          <Input.TextArea
            rows={3}
            placeholder={i18n.text("common.description.placeholder")}
          />
        </FatForm.Item>
        <FatForm.Item name="tags" label={i18n.text("common.tags")}>
          <TagsSelector />
        </FatForm.Item>
        <div style={{ textAlign: "right", marginTop: 16 }}>
          <Button
            onClick={() => setIsEditingProps(false)}
            style={{ marginRight: 8 }}
          >
            {i18n.text("common.cancel")}
          </Button>
          <Button type="primary" onClick={handleSaveProperties}>
            {i18n.text("common.save")}
          </Button>
        </div>
      </FatForm>
    </div>
  );

  return (
    <AssetContextMenu
      onEditProperties={handleEditProperties}
      onRename={handleRename}
      onCopy={handleCopy}
      onCut={handleCut}
      onDelete={handleDelete}
    >
      <Popover
        content={popoverContent}
        title={i18n.text("common.editProperties")}
        trigger="click"
        open={isEditingProps}
        onOpenChange={(open) => {
          if (!open) setIsEditingProps(false);
        }}
        placement="bottomLeft"
      >
        {itemContent}
      </Popover>
    </AssetContextMenu>
  );
};

export default AssetListItem;
