import React, { ReactNode, useRef } from "react";
import styles from "./ResizableSidebar.less";
import classNames from "classnames";
import { ViewPort, Layer, RightResizable, LeftResizable } from "react-spaces";
import { Switch, Case, Default } from "react-if";
import { useSafeState } from "ahooks";

interface ResizableSidebarProps {
  show?: boolean;
  // 展示位置
  placement?: "left" | "right";
  // 默认宽度
  size?: number;
  // 最大宽度
  maximumSize?: number;
  // 最小宽度
  minimumSize?: number;
  // 子元素
  children: ReactNode;
  id?: string;
}

// 可变宽度的Sidebar
const ResizableSidebar = (props: ResizableSidebarProps) => {
  const {
    show,
    placement = "right",
    size = 334,
    maximumSize = 792,
    minimumSize = 220,
    children,
    id = "propertySidebar",
  } = props;
  const dragRef = useRef<HTMLDivElement>(null);
  // 是否正在resizing中
  const [resizing, setResizing] = useSafeState(false);

  console.log("resizing=====>>>>AGGGG", resizing);

  return (
    <div className={classNames(styles.outWrapper)} ref={dragRef}>
      <ViewPort>
        <div
          id={id}
          className={classNames(styles.container, {
            [styles.right]: placement === "right",
            [styles.left]: placement === "left",
            [styles.resizing]: resizing,
            [styles.visible]: show,
          })}
        >
          <Layer zIndex={2}>
            <Switch>
              <Case condition={placement === "left"}>
                <LeftResizable
                  size={size}
                  handleSize={4}
                  onResizeStart={() => setResizing(true)}
                  onResizeEnd={() => setResizing(false)}
                  maximumSize={maximumSize}
                  minimumSize={minimumSize}
                >
                  <div
                    className={classNames(styles.wrap, {
                      [styles.leftWrap]: placement === "left",
                    })}
                  >
                    {children}
                  </div>
                </LeftResizable>
              </Case>
              <Default>
                <RightResizable
                  size={size}
                  handleSize={4}
                  className={classNames({ [styles.resizing]: resizing })}
                  onResizeStart={() => setResizing(true)}
                  onResizeEnd={() => setResizing(false)}
                  maximumSize={maximumSize}
                  minimumSize={minimumSize}
                >
                  <div
                    className={classNames(styles.wrap, {
                      [styles.rightWrap]: placement === "right",
                    })}
                  >
                    {children}
                  </div>
                </RightResizable>
              </Default>
            </Switch>
          </Layer>
        </div>
      </ViewPort>
    </div>
  );
};

export default ResizableSidebar;
