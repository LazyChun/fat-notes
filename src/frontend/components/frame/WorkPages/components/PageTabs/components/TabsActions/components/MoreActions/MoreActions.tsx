import React, { useState } from "react";
import { Icon } from "components";
import { IconType } from "enums";
import { Dropdown, message } from "antd";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import { pageScreenshot } from "utils";
import styles from "./MoreActions.less";
import classNames from "classnames";

interface MoreActionsProps {
  panel: WorkFrameState.SplitPanel;
}

// 更多按钮
const MoreActions = (props: MoreActionsProps) => {
  const { panel } = props;
  const i18n = useI18n();
  const [capturing, setCapturing] = useState(false);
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

  const screenshotLabel = i18n.text(
    capturing
      ? "workbench.tabs.more.screenshot.capturing"
      : "workbench.tabs.more.screenshot",
  );

  return (
    <Dropdown
      classNames={{ root: classNames(styles.overlay) }}
      menu={{
        items: [
          {
            key: "screenshot",
            type: "item",
            disabled: capturing,
            label: (
              <span
                className={styles.screenshotItem}
                onMouseDown={(event) => {
                  event.preventDefault();
                  void handleScreenshot();
                }}
              >
                {screenshotLabel}
              </span>
            ),
          },
          {
            key: "lock",
            type: "item",
            label: i18n.text("workbench.tabs.more.lockPage"),
          },
          { type: "divider" },
          {
            key: "closeAll",
            type: "item",
            label: i18n.text("workbench.tabs.more.closeAll"),
            extra: "Ctrl+K W",
          },
          {
            key: "closeSaved",
            type: "item",
            label: i18n.text("workbench.tabs.more.closeSaved"),
            extra: "Ctrl+K U",
          },
          { type: "divider" },
          {
            key: "maxGroup",
            type: "item",
            label: i18n.text("workbench.tabs.more.maxGroup"),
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
