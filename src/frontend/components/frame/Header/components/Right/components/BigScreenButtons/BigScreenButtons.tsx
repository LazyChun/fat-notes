import React, { useRef } from "react";
import classNames from "classnames";
import { Dropdown, message } from "antd";
import { useClickAway, useSafeState } from "ahooks";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  enterBigScreenCarousel,
  enterBigScreenPreview,
} from "reducers/settings/settingsSlice";
import { selectActiveBoardId } from "@/components/frame/BigScreen/activeBoard";
import styles from "./BigScreenButtons.less";

// 右上角大屏预览
const BigScreenPreviewButton = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activeBoardId = useAppSelector(selectActiveBoardId);
  return (
    <Tip
      placement="bottom"
      hideArrow
      text={i18n.text("settings.basic.bigScreen.preview.button")}
    >
      <div
        className={styles.container}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (!activeBoardId) {
            message.warning(
              i18n.text("settings.basic.bigScreen.preview.empty"),
            );
            return;
          }
          dispatch(enterBigScreenPreview());
        }}
      >
        <Icon size={16} type={IconType.BIG_SCREEN} />
      </div>
    </Tip>
  );
};

// 右上角大屏轮播：先列出已配置的轮播，选中后进入全屏播放
const BigScreenCarouselButton = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const carousels = useAppSelector(
    (state) => state.settings.bigScreen.carousels,
  );
  const pageInfos = useAppSelector((state) => state.book.pageInfos);
  const [opened, setOpen] = useSafeState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickAway(() => {
    if (opened) {
      setOpen(false);
    }
  }, ref);

  const known = new Set(
    pageInfos.map((item) => item.id).filter((id) => id && id !== "new"),
  );

  return (
    <div ref={ref}>
      <Dropdown
        open={opened}
        trigger={["click"]}
        placement="bottomRight"
        getPopupContainer={(node) => node.parentElement || document.body}
        menu={{
          items: carousels.length
            ? carousels.map((item) => ({
                key: item.id,
                label: (
                  <div>
                    <div className={styles.menuName}>{item.name}</div>
                    <div className={styles.menuMeta}>
                      {i18n.text("settings.basic.bigScreen.carousel.summary", {
                        count: item.fileIds.length,
                        seconds: item.interval,
                      })}
                    </div>
                  </div>
                ),
              }))
            : [
                {
                  key: "empty",
                  disabled: true,
                  label: i18n.text(
                    "settings.basic.bigScreen.carousel.menu.empty",
                  ),
                },
              ],
          onClick: ({ key }) => {
            const item = carousels.find((carousel) => carousel.id === key);
            setOpen(false);
            if (!item) {
              return;
            }
            const playable = item.fileIds.filter((id) => known.has(id));
            if (!playable.length) {
              message.warning(
                i18n.text("settings.basic.bigScreen.carousel.play.empty"),
              );
              return;
            }
            dispatch(enterBigScreenCarousel(item.id));
          },
        }}
      >
        <div
          className={classNames(styles.container)}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setOpen(!opened);
          }}
        >
          <Tip
            placement="bottom"
            hideArrow
            noTipWhen={opened}
            text={i18n.text("settings.basic.bigScreen.carousel.button")}
          >
            <span>
              <Icon size={16} type={IconType.BIG_SCREEN_CAROUSEL} />
            </span>
          </Tip>
        </div>
      </Dropdown>
    </div>
  );
};

// 按基础设置里的开关显示大屏入口
const BigScreenButtons = () => {
  const previewEnabled = useAppSelector(
    (state) => state.settings.bigScreen.previewEnabled,
  );
  const carouselEnabled = useAppSelector(
    (state) => state.settings.bigScreen.carouselEnabled,
  );
  if (!previewEnabled && !carouselEnabled) {
    return null;
  }
  return (
    <>
      {previewEnabled ? <BigScreenPreviewButton /> : null}
      {carouselEnabled ? <BigScreenCarouselButton /> : null}
    </>
  );
};

export default BigScreenButtons;
