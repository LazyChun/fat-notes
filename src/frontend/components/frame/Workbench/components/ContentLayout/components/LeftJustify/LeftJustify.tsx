import React, { ReactNode } from "react";
import { Splitter } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { isArray } from "lodash";
import {
  onResizePrimarySidebar,
  onResizeSecondarySidebar,
  onResizePanel,
} from "reducers/frame/frameSlice";
import { useAppLayout, useWorkbench } from "hooks";

interface LeftJusitifyProps {
  children: ReactNode;
  // 刷新key
  refreshKey: number;
}

const LeftJusitify = (props: LeftJusitifyProps) => {
  const { children, refreshKey } = props;
  const [primarySideBar, workPages, panel, secondarySideBar] = isArray(children)
    ? children
    : [children];
  const {
    layoutShowPanelSidebar,
    layoutShowSecondarySidebar,
    layoutShowWorkPages,
  } = useWorkbench();
  const frameState = useAppSelector((state) => state.frame);
  const { primarySidebarSize, secondarySidebarSize, panelSize } = frameState;
  const { layoutShowPrimarySidebar } = useAppLayout();

  const dispatch = useAppDispatch();

  const handleResizePrimarySidebar = (size?: number) => {
    dispatch(onResizePrimarySidebar(size));
  };

  const handleResizeSecondarySidebar = (size?: number) => {
    dispatch(onResizeSecondarySidebar(size));
  };

  const handleResizePanel = (size?: number) => {
    dispatch(onResizePanel(size));
  };
  return (
    <Splitter
      key={refreshKey}
      orientation="vertical"
      onResize={(values) => {
        if (layoutShowPanelSidebar) {
          const [_, size] = values;
          handleResizePanel(size);
        }
      }}
    >
      {layoutShowWorkPages ? (
        <Splitter.Panel>
          <Splitter
            onResize={(values) => {
              if (layoutShowPrimarySidebar && layoutShowSecondarySidebar) {
                const [pSize, _, sSize] = values;
                handleResizePrimarySidebar(pSize);
                handleResizeSecondarySidebar(sSize);
              } else if (layoutShowPrimarySidebar) {
                const [pSize, _] = values;
                handleResizePrimarySidebar(pSize);
              } else if (layoutShowSecondarySidebar) {
                const [_, sSize] = values;
                handleResizeSecondarySidebar(sSize);
              }
            }}
          >
            {layoutShowPrimarySidebar ? (
              <Splitter.Panel min={160} size={primarySidebarSize}>
                {primarySideBar}
              </Splitter.Panel>
            ) : null}
            <Splitter.Panel min={200}>{workPages}</Splitter.Panel>
            {layoutShowSecondarySidebar ? (
              <Splitter.Panel min={200} size={secondarySidebarSize}>
                {secondarySideBar}
              </Splitter.Panel>
            ) : null}
          </Splitter>
        </Splitter.Panel>
      ) : null}
      {layoutShowPanelSidebar ? (
        <Splitter.Panel size={layoutShowWorkPages ? panelSize : undefined}>
          {panel}
        </Splitter.Panel>
      ) : null}
    </Splitter>
  );
};

export default LeftJusitify;
