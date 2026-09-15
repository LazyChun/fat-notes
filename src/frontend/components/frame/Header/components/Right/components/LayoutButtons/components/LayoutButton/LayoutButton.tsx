import React, { useRef } from "react";
import styles from "./LayoutButton.less";
import classnames from "classnames";
import { Icon } from "components";
import { IconType } from "enums";
import { Dropdown, Divider } from "antd";
import {
  LayoutLabel,
  LayoutStatus,
  LayoutGroupTitle,
  LayoutMenuHeader,
} from "./components";
import {
  onLayoutShow,
  onChangeLayoutLeft,
  onChangePanelLayout,
  onSaveLayout,
} from "reducers/frame/frameSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useClickAway } from "ahooks";

import { useSafeState } from "ahooks";

interface LayoutButtonProps {}

// 布局按钮
const LayoutButton = (props: LayoutButtonProps) => {
  const dispatch = useAppDispatch();
  const frame = useAppSelector((state) => state.frame);
  const {
    layoutLeft,
    layoutShowActivityBar,
    layoutShowPrimarySidebar,
    layoutShowSecondarySidebar,
    layoutShowPanelSidebar,
    layoutShowStatusBar,
    layoutPanel,
  } = frame;
  const handleLayoutShow = (key: string, value: boolean) => {
    dispatch(onLayoutShow({ key, value }));
    dispatch(onSaveLayout());
  };
  const handleChangeLayoutLeft = (left: boolean) => {
    dispatch(onChangeLayoutLeft(left));
    dispatch(onSaveLayout());
  };
  const handleChangePanelLayout = (layoutPanel: FrameState.LayoutPanel) => {
    dispatch(onChangePanelLayout(layoutPanel));
    dispatch(onSaveLayout());
  };
  const [opened, setOpen] = useSafeState(false);
  const ref = useRef();
  useClickAway(() => {
    if (opened !== false) {
      setOpen(false);
    }
  }, ref.current);
  return (
    <div ref={ref}>
      <Dropdown
        getPopupContainer={(node) => node.parentElement}
        open={opened}
        classNames={{ root: classnames(styles.overlayClass) }}
        placement={"bottomRight"}
        styles={{ root: { top: 35 } }}
        popupRender={(menu) => {
          return (
            <div className="dropdown-content">
              <LayoutMenuHeader onClose={() => setOpen(false)} />
              {menu}
              <Divider style={{ margin: 0 }} />
            </div>
          );
        }}
        menu={{
          items: [
            {
              key: "activityBar",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={
                    layoutLeft
                      ? IconType.LAYOUT_ACTIVITY_BAR_LEFT
                      : IconType.LAYOUT_ACTIVITY_BAR_RIGHT
                  }
                  text={"common.header.layout.activityBar"}
                  showed={layoutShowActivityBar}
                />
              ),
              onClick: () => {
                handleLayoutShow("activityBar", !layoutShowActivityBar);
              },
              extra: <LayoutStatus showed={layoutShowActivityBar} />,
            },
            {
              key: "primarySidebar",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={
                    layoutLeft
                      ? IconType.LAYOUT_SIDEBAR_LEFT
                      : IconType.LAYOUT_SIDEBAR_RIGHT
                  }
                  text={"common.header.layout.primarySidebar"}
                  showed={layoutShowPrimarySidebar}
                />
              ),
              extra: <LayoutStatus showed={layoutShowPrimarySidebar} />,
              onClick: () => {
                handleLayoutShow("primarySidebar", !layoutShowPrimarySidebar);
              },
            },
            {
              key: "secondarySidebar",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={
                    layoutLeft
                      ? IconType.LAYOUT_SIDEBAR_RIGHT
                      : IconType.LAYOUT_SIDEBAR_LEFT
                  }
                  text={"common.header.layout.secondSidebar"}
                  showed={layoutShowSecondarySidebar}
                />
              ),
              extra: <LayoutStatus showed={layoutShowSecondarySidebar} />,
              onClick: () => {
                handleLayoutShow(
                  "secondarySidebar",
                  !layoutShowSecondarySidebar,
                );
              },
            },
            {
              key: "panel",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={IconType.LAYOUT_PANEL}
                  showed={layoutShowPanelSidebar}
                  text={"common.header.layout.panel"}
                />
              ),
              extra: <LayoutStatus showed={layoutShowPanelSidebar} />,
              onClick: () => {
                handleLayoutShow("panel", !layoutShowPanelSidebar);
              },
            },
            {
              key: "statusBar",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={IconType.LAYOUT_STATUS_BAR}
                  text={"common.header.layout.statusBar"}
                  showed={layoutShowStatusBar}
                />
              ),
              extra: <LayoutStatus showed={layoutShowStatusBar} />,
              onClick: () => {
                handleLayoutShow("statusBar", !layoutShowStatusBar);
              },
            },
            { type: "divider" },
            {
              key: "layoutLeft",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={IconType.LAYOUT_SIDEBAR_LEFT}
                  text={"common.header.layout.layoutLeft"}
                  showed={layoutLeft}
                />
              ),
              extra: (
                <LayoutGroupTitle
                  title={"common.header.layout.primarySidebar.position"}
                />
              ),
              onClick: () => {
                handleChangeLayoutLeft(true);
              },
            },
            {
              key: "layoutRight",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={IconType.LAYOUT_SIDEBAR_RIGHT}
                  text={"common.header.layout.layoutRight"}
                  showed={!layoutLeft}
                />
              ),
              onClick: () => {
                handleChangeLayoutLeft(false);
              },
            },
            { type: "divider" },
            {
              key: "panelLeft",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={IconType.LAYOUT_PANEL_LEFT}
                  text={"common.header.layout.layoutLeft"}
                  showed={layoutPanel === "left"}
                />
              ),
              extra: (
                <LayoutGroupTitle
                  title={"common.header.layout.panel.alignment"}
                />
              ),
              onClick: () => {
                handleChangePanelLayout("left");
              },
            },
            {
              key: "panelRight",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={IconType.LAYOUT_PANEL_RIGHT}
                  text={"common.header.layout.layoutRight"}
                  showed={layoutPanel === "right"}
                />
              ),
              onClick: () => {
                handleChangePanelLayout("right");
              },
            },
            {
              key: "panelCenter",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={IconType.LAYOUT_PANEL_CENTER}
                  text={"common.header.layout.layoutCenter"}
                  showed={layoutPanel === "center"}
                />
              ),
              onClick: () => {
                handleChangePanelLayout("center");
              },
            },
            {
              key: "panelJustify",
              type: "item",
              label: (
                <LayoutLabel
                  iconType={IconType.LAYOUT_PANEL_JUSTIFY}
                  text={"common.header.layout.layoutJustify"}
                  showed={layoutPanel === "justify"}
                />
              ),
              onClick: () => {
                handleChangePanelLayout("justify");
              },
            },
            { type: "divider" },
            {
              key: "fullScreen",
              type: "item",
              onClick: () => {
                setOpen(false);
              },
              label: (
                <LayoutLabel
                  iconType={IconType.SCREEN_FULL}
                  text={"common.header.layout.fullScreen"}
                />
              ),
            },
          ],
        }}
      >
        <div
          onClick={() => setOpen(!opened)}
          className={classnames(styles.container)}
        >
          <Icon size={16} type={IconType.LAYOUT} />
        </div>
      </Dropdown>
    </div>
  );
};

export default LayoutButton;
