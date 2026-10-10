import React, { MouseEvent } from "react";
import styles from "./PreviewModeButton.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setPreviewMode } from "reducers/settings/settingsSlice";
import { onClose, onShowAdd } from "reducers/block/blockEditSlice";
import { onClearSceneActivePages } from "reducers/frame/sceneSlice";

// 切换正常模式 / 预览模式
const PreviewModeButton = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const previewMode = useAppSelector((state) => state.settings.previewMode);
  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const nextPreviewMode = !previewMode;
    if (nextPreviewMode) {
      dispatch(onShowAdd(false));
      dispatch(onClose({}));
      // 进入预览时场景组件从各自的初始页面开始展示
      dispatch(onClearSceneActivePages(undefined));
    }
    dispatch(setPreviewMode(nextPreviewMode));
  };
  return (
    <Tip
      placement="bottom"
      hideArrow
      text={i18n.text(
        previewMode
          ? "common.header.previewMode.toEdit"
          : "common.header.previewMode.toPreview",
      )}
    >
      <div onClick={handleClick} className={styles.container}>
        <Icon
          size={16}
          type={
            previewMode ? IconType.PREVIEW_MODE : IconType.PREVIEW_MODE_OFF
          }
        />
      </div>
    </Tip>
  );
};

export default PreviewModeButton;
