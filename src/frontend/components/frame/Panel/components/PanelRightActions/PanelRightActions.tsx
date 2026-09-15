import React, { useMemo } from "react";
import { Tooltip } from "antd";
import {
  FullscreenOutlined,
  FullscreenExitOutlined,
  CloseOutlined,
} from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onLayoutShow, onPanelMaximize } from "reducers/frame/frameSlice";
import { useI18n } from "hooks";
import { Terminal, Output } from "components";
import styles from "./PanelRightActions.less";
import { Switch, Case, When } from "react-if";

interface PanelRightActionsProps {
  activeId: string;
  panelType: string;
  hasTerminal: boolean;
}

const PanelRightActions: React.FC<PanelRightActionsProps> = (props) => {
  const { activeId, panelType, hasTerminal } = props;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const panelMaximized = useAppSelector((state) => state.frame.panelMaximized);
  const showSplitLine = useMemo(() => {
    if (panelType === "terminal") {
      return hasTerminal;
    }
    if (panelType === "output") {
      return true;
    }
    return false;
  }, [panelType, hasTerminal]);
  const handleToggleMaximize = () => {
    dispatch(onPanelMaximize(!panelMaximized));
  };

  const handleClose = () => {
    // Close Panel (hide), also exit maximized state
    if (panelMaximized) {
      dispatch(onPanelMaximize(false));
    }
    dispatch(onLayoutShow({ key: "panel", value: false }));
  };

  return (
    <div className={styles.container}>
      <Switch>
        <Case condition={panelType === "terminal"}>
          <Terminal.Actions />
        </Case>
        <Case condition={panelType === "output"}>
          <Output.Actions />
        </Case>
      </Switch>
      <When condition={showSplitLine}>
        <div className={styles.splitLine}></div>
      </When>

      <Tooltip
        title={
          panelMaximized
            ? i18n.text("panel.action.restore")
            : i18n.text("panel.action.maximize")
        }
      >
        <button className={styles.actionBtn} onClick={handleToggleMaximize}>
          {panelMaximized ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
        </button>
      </Tooltip>
      <Tooltip title={i18n.text("panel.action.close")}>
        <button className={styles.actionBtn} onClick={handleClose}>
          <CloseOutlined />
        </button>
      </Tooltip>
    </div>
  );
};
export default PanelRightActions;
