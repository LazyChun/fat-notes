import React from "react";
import { Tooltip } from "antd";
import { Plus, SplitSquareHorizontal, TerminalSquare, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onCreateTerminal,
  onSplitTerminal,
  onCloseTerminal,
  TerminalSession,
} from "reducers/frame/terminalSlice";
import { useI18n } from "hooks";
import styles from "./TerminalActions.less";

interface TerminalActionsProps {}

const TerminalActions: React.FC<TerminalActionsProps> = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const sessions = useAppSelector((state) => state.terminal.sessions);
  const activeSessionId = useAppSelector(
    (state) => state.terminal.activeSessionId,
  );
  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const totalSessions = sessions.length;

  const handleCreate = () => {
    dispatch(onCreateTerminal({}));
  };

  const handleSplit = () => {
    if (!activeSessionId) return;
    dispatch(onSplitTerminal({ sessionId: activeSessionId }));
  };

  const handleClose = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    dispatch(onCloseTerminal(id));
  };

  return (
    <div className={styles.sideActions}>
      {totalSessions === 1 && activeSession ? (
        <div className={styles.singleSessionInfo}>
          <TerminalSquare size={12} className={styles.icon} />
          <span className={styles.name}>{activeSession.name}</span>
          <Tooltip title={i18n.text("common.terminal.split")}>
            <span className={styles.split} onClick={(e) => handleSplit()}>
              <SplitSquareHorizontal size={12} />
            </span>
          </Tooltip>
          <span
            className={styles.close}
            onClick={(e) => handleClose(e, activeSession.id)}
          >
            <X size={12} />
          </span>
        </div>
      ) : null}
      <Tooltip title={i18n.text("common.terminal.new")}>
        <span className={styles.actionBtn} onClick={handleCreate}>
          <Plus size={14} />
        </span>
      </Tooltip>
      {totalSessions > 1 ? (
        <Tooltip title={i18n.text("common.terminal.split")}>
          <span className={styles.actionBtn} onClick={handleSplit}>
            <SplitSquareHorizontal size={14} />
          </span>
        </Tooltip>
      ) : null}
    </div>
  );
};

export default TerminalActions;
