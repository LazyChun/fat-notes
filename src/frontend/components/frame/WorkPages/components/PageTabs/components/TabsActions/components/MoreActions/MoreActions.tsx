import React, { useState } from "react";
import { Icon } from "components";
import { IconType } from "enums";
import { Dropdown, message } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onCloseTabs } from "reducers/frame/workSlice";
import { pageScreenshot } from "utils";
import styles from "./MoreActions.less";

interface MoreActionsProps {
  panel: WorkFrameState.SplitPanel;
}

// 更多按钮
const MoreActions = (props: MoreActionsProps) => {
  const { panel } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [capturing, setCapturing] = useState(false);
  const dirtyBoardIds = useAppSelector((state) => state.board.dirtyBoardIds);
  const pageName = useAppSelector((state) => {
    const tab = panel.tabs.find((item) => item.id === panel.activeTabId);
    if (!tab?.boardId) return "";
    return (
      state.book.pageInfos.find((info) => info.id === tab.boardId)?.name || ""
    );
  });

  // 截取当前选中文件页面的全量内容，并按 PNG 保存
  const handleScreenshot = async () => {
    if (capturing) return;
    setCapturing(true);
    const closeLoading = message.loading(
      i18n.text("workbench.tabs.more.screenshot.capturing"),
      0,
    );
    try {
      const blob = await pageScreenshot.captureFilePage(panel.id);
      await pageScreenshot.savePng(blob, pageScreenshot.toPngFileName(pageName));
    } catch (error) {
      const empty = error instanceof Error && error.message === "empty";
      $.error(
        i18n.text(
          empty
            ? "workbench.tabs.more.screenshot.empty"
            : "workbench.tabs.more.screenshot.failed",
        ),
      );
    } finally {
      closeLoading();
      setCapturing(false);
    }
  };

  const handleCloseAll = () => {
    dispatch(
      onCloseTabs({
        panelId: panel.id,
        tabIds: panel.tabs.map((item) => item.id),
      }),
    );
  };

  const handleCloseSaved = () => {
    const savedTabIds = panel.tabs
      .filter((item) => !dirtyBoardIds.includes(item.boardId))
      .map((item) => item.id);
    if (!savedTabIds.length) return;
    dispatch(onCloseTabs({ panelId: panel.id, tabIds: savedTabIds }));
  };

  return (
    <Dropdown
      classNames={{ root: styles.overlay }}
      menu={{
        items: [
          {
            key: "screenshot",
            type: "item",
            disabled: capturing,
            label: i18n.text(
              capturing
                ? "workbench.tabs.more.screenshot.capturing"
                : "workbench.tabs.more.screenshot",
            ),
            onClick: () => {
              void handleScreenshot();
            },
          },
          { type: "divider" },
          {
            key: "closeAll",
            type: "item",
            label: i18n.text("workbench.tabs.more.closeAll"),
            extra: "Ctrl+K W",
            onClick: handleCloseAll,
          },
          {
            key: "closeSaved",
            type: "item",
            label: i18n.text("workbench.tabs.more.closeSaved"),
            extra: "Ctrl+K U",
            disabled: !panel.tabs.some(
              (item) => !dirtyBoardIds.includes(item.boardId),
            ),
            onClick: handleCloseSaved,
          },
        ],
      }}
    >
      <div>
        <Icon size={16} button type={IconType.ELLIPSIS} />
      </div>
    </Dropdown>
  );
};

export default MoreActions;
