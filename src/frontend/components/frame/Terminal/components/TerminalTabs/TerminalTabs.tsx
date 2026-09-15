/*
 * VSCode-style grouped terminal tab list. Each group represents a split
 * cluster: sessions sharing a groupId are rendered together with tree-like
 * connectors on the left, matching the layout in the design reference.
 */
import React from "react";
import classnames from "classnames";
import { X, TerminalSquare, SplitSquareHorizontal } from "lucide-react";
import { Tooltip } from "antd";
import { useAppDispatch } from "reducers/store";
import {
  onActivateTerminal,
  onCloseTerminal,
  onSplitTerminal,
  TerminalSession,
} from "reducers/frame/terminalSlice";
import { useI18n } from "hooks";
import styles from "./TerminalTabs.less";

interface TerminalGroup {
  groupId: string;
  sessions: TerminalSession[];
}

interface TerminalTabsProps {
  groups: TerminalGroup[];
  activeId: string;
}

// Returns the tree-connector glyph for a session within a split group.
const connectorFor = (index: number, total: number): string => {
  if (total <= 1) return "";
  if (index === 0) return "\u250C"; // ┌
  if (index === total - 1) return "\u2514"; // └
  return "\u251C"; // ├
};

const TerminalTabs: React.FC<TerminalTabsProps> = ({ groups, activeId }) => {
  const dispatch = useAppDispatch();
  const i18n = useI18n();

  const handleActivate = (id: string) => {
    if (id !== activeId) {
      dispatch(onActivateTerminal(id));
    }
  };

  const handleClose = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    dispatch(onCloseTerminal(id));
  };

  const handleSplit = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    dispatch(onSplitTerminal({ sessionId: id }));
  };

  return (
    <div className={styles.container}>
      {groups.map((group) => {
        const total = group.sessions.length;
        return (
          <div key={group.groupId} className={styles.group}>
            {group.sessions.map((session, idx) => {
              const active = session.id === activeId;
              const connector = connectorFor(idx, total);
              const isGroupHead = idx === 0;
              return (
                <div
                  key={session.id}
                  className={classnames(styles.tab, {
                    [styles.active]: active,
                    [styles.inGroup]: total > 1,
                  })}
                  onClick={() => handleActivate(session.id)}
                  title={session.cwd}
                >
                  {total > 1 ? (
                    <span className={styles.connector}>{connector}</span>
                  ) : null}
                  <TerminalSquare size={12} className={styles.icon} />
                  <span className={styles.name}>{session.name}</span>
                  {isGroupHead ? (
                    <Tooltip title={i18n.text("common.terminal.split")}>
                      <span
                        className={styles.split}
                        onClick={(e) => handleSplit(e, session.id)}
                      >
                        <SplitSquareHorizontal size={12} />
                      </span>
                    </Tooltip>
                  ) : null}
                  <span
                    className={styles.close}
                    onClick={(e) => handleClose(e, session.id)}
                  >
                    <X size={12} />
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};

export default TerminalTabs;
