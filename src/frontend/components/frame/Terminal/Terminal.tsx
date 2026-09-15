/*
 * Terminal panel container, rendered inside the bottom Panel area.
 * VSCode-style layout: the active terminal group occupies the main area
 * (multiple split sessions rendered side-by-side via antd Splitter), while
 * a resizable tab list sits on the right-hand side.
 */
import React, { useMemo } from "react";
import classnames from "classnames";
import { Splitter } from "antd";
import { useAppSelector } from "reducers/store";
import { TerminalSession } from "reducers/frame/terminalSlice";
import { TerminalTabs, TerminalInstance, TerminalActions } from "./components";
import styles from "./Terminal.less";

interface TerminalGroup {
  groupId: string;
  sessions: TerminalSession[];
}

// Group sessions by groupId while preserving insertion order.
const groupSessions = (sessions: TerminalSession[]): TerminalGroup[] => {
  const map = new Map<string, TerminalGroup>();
  sessions.forEach((s) => {
    const existing = map.get(s.groupId);
    if (existing) {
      existing.sessions.push(s);
    } else {
      map.set(s.groupId, { groupId: s.groupId, sessions: [s] });
    }
  });
  return Array.from(map.values());
};

const TerminalComponent: React.FC = () => {
  const sessions = useAppSelector((state) => state.terminal.sessions);
  const activeSessionId = useAppSelector(
    (state) => state.terminal.activeSessionId,
  );

  const groups = useMemo(() => groupSessions(sessions), [sessions]);
  const activeGroup = useMemo(
    () =>
      groups.find((g) => g.sessions.some((s) => s.id === activeSessionId)) ||
      groups[0],
    [groups, activeSessionId],
  );
  const totalSessions = sessions.length;

  if (sessions.length === 0) {
    return null;
  }

  const renderInstances = () => {
    if (!activeGroup) return null;
    const list = activeGroup.sessions;
    if (list.length <= 1) {
      const only = list[0];
      return only ? <TerminalInstance key={only.id} session={only} /> : null;
    }
    // Multiple split sessions: render each in its own resizable panel.
    return (
      <Splitter className={styles.splitter}>
        {list.map((session) => (
          <Splitter.Panel key={session.id} min={120}>
            <div className={styles.instance}>
              <TerminalInstance session={session} />
            </div>
          </Splitter.Panel>
        ))}
      </Splitter>
    );
  };

  return (
    <div className={classnames(styles.container)}>
      {totalSessions > 1 ? (
        <Splitter className={styles.body}>
          <Splitter.Panel min={200}>
            <div className={styles.main}>{renderInstances()}</div>
          </Splitter.Panel>
          <Splitter.Panel defaultSize={200} min={140} max="50%">
            <div className={styles.sideBar}>
              <div className={styles.sideList}>
                <TerminalTabs groups={groups} activeId={activeSessionId} />
              </div>
            </div>
          </Splitter.Panel>
        </Splitter>
      ) : (
        <div className={styles.main}>{renderInstances()}</div>
      )}
    </div>
  );
};

const Terminal = TerminalComponent as React.FC & {
  Actions: typeof TerminalActions;
};
Terminal.Actions = TerminalActions;

export default Terminal;
