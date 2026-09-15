import React from "react";
import styles from "./LayoutButtons.less";
import classnames from "classnames";
import { LayoutButton, LayoutDisplayButton } from "./components";
import { IconType } from "enums";
import { onLayoutShow } from "reducers/frame/frameSlice";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { If, Then, Else } from "react-if";

// 布局按钮
const LayoutButtons = () => {
  const frameState = useAppSelector((state) => state.frame);
  const dispatch = useAppDispatch();
  const handleShowLayout = (key: string, value: boolean) => {
    dispatch(onLayoutShow({ key, value }));
  };

  return (
    <div
      onDoubleClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      className={classnames(styles.container)}
    >
      <If condition={frameState.layoutLeft}>
        <Then>
          <LayoutDisplayButton
            showIconType={IconType.LAYOUT_SIDEBAR_LEFT}
            hideIconType={IconType.LAYOUT_SIDEBAR_LEFT_OFF}
            showed={frameState.layoutShowPrimarySidebar}
            onShow={(show) => handleShowLayout("primarySidebar", show)}
          />
          <LayoutDisplayButton
            showIconType={IconType.LAYOUT_PANEL}
            hideIconType={IconType.LAYOUT_PANEL_OFF}
            showed={frameState.layoutShowPanelSidebar}
            onShow={(show) => handleShowLayout("panel", show)}
          />
          <LayoutDisplayButton
            showIconType={IconType.LAYOUT_SIDEBAR_RIGHT}
            hideIconType={IconType.LAYOUT_SIDEBAR_RIGHT_OFF}
            showed={frameState.layoutShowSecondarySidebar}
            onShow={(show) => handleShowLayout("secondarySidebar", show)}
          />
        </Then>
        <Else>
          <LayoutDisplayButton
            showIconType={IconType.LAYOUT_SIDEBAR_LEFT}
            hideIconType={IconType.LAYOUT_SIDEBAR_LEFT_OFF}
            showed={frameState.layoutShowSecondarySidebar}
            onShow={(show) => handleShowLayout("secondarySidebar", show)}
          />
          <LayoutDisplayButton
            showIconType={IconType.LAYOUT_PANEL}
            hideIconType={IconType.LAYOUT_PANEL_OFF}
            showed={frameState.layoutShowPanelSidebar}
            onShow={(show) => handleShowLayout("panel", show)}
          />
          <LayoutDisplayButton
            showIconType={IconType.LAYOUT_SIDEBAR_RIGHT}
            hideIconType={IconType.LAYOUT_SIDEBAR_RIGHT_OFF}
            showed={frameState.layoutShowPrimarySidebar}
            onShow={(show) => handleShowLayout("primarySidebar", show)}
          />
        </Else>
      </If>

      <LayoutButton />
    </div>
  );
};

export default LayoutButtons;
