import React, { MouseEvent } from "react";
import styles from "./EventLinkLinesButton.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { saveShowEventLinkLines } from "reducers/settings/settingsSlice";

// 显示或隐藏事件连线
const EventLinkLinesButton = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const showed = useAppSelector(
    (state) => state.settings.showEventLinkLines !== false,
  );
  const handleClick = (e: MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    dispatch(saveShowEventLinkLines(!showed));
  };
  return (
    <Tip
      placement="bottom"
      hideArrow
      text={i18n.text(
        showed
          ? "common.header.eventLinkLines.hide"
          : "common.header.eventLinkLines.show",
      )}
    >
      <div onClick={handleClick} className={styles.container}>
        <Icon
          size={16}
          type={
            showed ? IconType.EVENT_LINK_LINES : IconType.EVENT_LINK_LINES_OFF
          }
        />
      </div>
    </Tip>
  );
};

export default EventLinkLinesButton;
