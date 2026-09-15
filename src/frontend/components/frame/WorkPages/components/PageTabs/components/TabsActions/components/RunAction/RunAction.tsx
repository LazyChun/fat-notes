import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { Dropdown } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onCheckBoardFlowWidgets,
  onStopRun,
  onFetchRunning,
  onFetchScheduleRules,
  onStartRun,
  onDeleteScheduleRule,
  ScheduleRule,
} from "reducers/run/runSlice";
import { onBoardRun } from "reducers/flow/flowSlice";

import ScheduleRuleModal from "./components/ScheduleRuleModal/ScheduleRuleModal";
import ScheduleRuleMenuItem from "./components/ScheduleRuleMenuItem/ScheduleRuleMenuItem";
import styles from "./RunAction.less";
import { useSafeState } from "ahooks";

// RunAction - shows run icon when board has flow blocks
const RunAction = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();

  const [modalOpen, setModalOpen] = useState(false);
  const [editRule, setEditRule] = useState<ScheduleRule | null>(null);
  const [showRun, setShowRun] = useSafeState(false);
  // Get active board id from workFrame state
  const activePanelId = useAppSelector(
    (state) => state.workFrame.activePanelId,
  );
  const splitPanels = useAppSelector((state) => state.workFrame.splitPanels);
  const boards = useAppSelector((state) => state.board.boards);
  const boardHasFlow = useAppSelector((state) => state.run.boardHasFlow);
  const scheduleRules = useAppSelector((state) => state.run.scheduleRules);
  const runningList = useAppSelector((state) => state.run.runningList);
  const boardFlowRunningCount = useAppSelector(
    (state) => state.flow.boardFlowRunningCount,
  );

  // Find active board id
  const activeBoardId = useMemo(() => {
    const panel = splitPanels.find((p) => p.id === activePanelId);
    if (!panel) return "";
    const activeTab = panel.tabs.find((t) => t.id === panel.activeTabId);
    return activeTab?.boardId || "";
  }, [splitPanels, activePanelId]);

  // Find active board name
  const activeBoardName = useMemo(() => {
    if (!activeBoardId) return "";
    const board = boards.find((b) => b.id === activeBoardId);
    return board?.name || "";
  }, [boards, activeBoardId]);

  // Check if active board has flow blocks
  useEffect(() => {
    if (activeBoardId) {
      dispatch(onCheckBoardFlowWidgets({ boardId: activeBoardId }));
    }
  }, [activeBoardId, dispatch]);

  // Load schedule rules
  useEffect(() => {
    dispatch(onFetchScheduleRules());
    dispatch(onFetchRunning());
  }, [dispatch]);

  // Check if active board has running task
  const activeBoardRunningTask = useMemo(() => {
    if (!activeBoardId) return null;
    return runningList.find((r) => r.board_id === activeBoardId);
  }, [runningList, activeBoardId]);

  // Poll running status while there is an active running task
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (activeBoardRunningTask) {
      pollIntervalRef.current = setInterval(() => {
        dispatch(onFetchRunning());
      }, 2000);
    } else {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    }
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [activeBoardRunningTask, dispatch]);

  // When all frontend flow components finish executing, stop the run record
  const prevFlowRunningCountRef = useRef(0);
  useEffect(() => {
    if (
      prevFlowRunningCountRef.current > 0 &&
      boardFlowRunningCount === 0 &&
      activeBoardRunningTask
    ) {
      dispatch(onStopRun({ runId: activeBoardRunningTask.id }));
    }
    prevFlowRunningCountRef.current = boardFlowRunningCount;
  }, [boardFlowRunningCount, activeBoardRunningTask, dispatch]);

  // Handle run now
  const handleRunNow = useCallback(() => {
    if (activeBoardId) {
      // 入库运行记录
      dispatch(
        onStartRun({
          boardId: activeBoardId,
          boardName: activeBoardName,
          runType: "manual",
        }),
      );
      // 触发各 Flow 卡片的前端可视化运行
      dispatch(onBoardRun());
    }
  }, [activeBoardId, activeBoardName, dispatch]);

  // Handle add schedule
  const handleAddSchedule = useCallback(() => {
    setEditRule(null);
    setModalOpen(true);
  }, []);

  // Handle edit schedule
  const handleEditSchedule = useCallback((rule: ScheduleRule) => {
    setEditRule(rule);
    setModalOpen(true);
  }, []);

  // Handle delete schedule
  const handleDeleteSchedule = useCallback(
    (rule: ScheduleRule) => {
      dispatch(onDeleteScheduleRule({ id: rule.id }));
    },
    [dispatch],
  );

  // Handle stop run
  const handleStopRun = useCallback(() => {
    if (activeBoardRunningTask) {
      dispatch(onStopRun({ runId: activeBoardRunningTask.id }));
    }
  }, [activeBoardRunningTask, dispatch]);

  // Build dropdown menu items
  const menuItems = useMemo(() => {
    const items: any[] = [];

    if (activeBoardRunningTask) {
      // If running, show stop option
      items.push({
        key: "stopRun",
        label: i18n.text("run.action.stopRun"),
      });
    } else {
      // If not running, show run now option
      items.push({
        key: "runNow",
        label: i18n.text("run.action.runNow"),
      });
    }

    items.push({ type: "divider" });

    // Schedule rules sub-section (include universal rules with empty board_id)
    const boardRules = scheduleRules.filter(
      (r) => r.board_id === activeBoardId || !r.board_id,
    );

    if (boardRules.length > 0) {
      items.push({
        key: "scheduleHeader",
        label: i18n.text("run.action.scheduledRun"),
        type: "group",
        children: boardRules.map((rule) => ({
          key: `schedule_${rule.id}`,
          label: (
            <ScheduleRuleMenuItem
              rule={rule}
              onEdit={handleEditSchedule}
              onDelete={handleDeleteSchedule}
            />
          ),
        })),
      });
      items.push({ type: "divider" });
    }

    items.push({
      key: "addSchedule",
      icon: <Icon type={IconType.ADD} size={16} />,
      label: i18n.text("run.action.addSchedule"),
    });

    return items;
  }, [i18n, scheduleRules, activeBoardId, activeBoardRunningTask]);

  const handleMenuClick = useCallback(
    (info: { key: string }) => {
      if (info.key === "runNow") {
        handleRunNow();
      } else if (info.key === "stopRun") {
        handleStopRun();
      } else if (info.key === "addSchedule") {
        handleAddSchedule();
      } else if (info.key.startsWith("schedule_")) {
        // Trigger run when clicking on a schedule rule
        const ruleId = info.key.replace("schedule_", "");
        const rule = scheduleRules.find((r) => r.id === ruleId);
        if (rule && activeBoardId) {
          dispatch(
            onStartRun({
              boardId: activeBoardId,
              boardName: activeBoardName,
              runType: "scheduled",
              scheduleRuleId: rule.id,
              scheduleRuleName: rule.name,
            }),
          );
        }
      }
    },
    [
      handleRunNow,
      handleStopRun,
      handleAddSchedule,
      scheduleRules,
      activeBoardId,
      activeBoardName,
      dispatch,
    ],
  );

  const menu = useMemo(
    () => ({
      items: menuItems,
      onClick: handleMenuClick,
    }),
    [menuItems, handleMenuClick],
  );

  // Don't render if no flow blocks
  if (!boardHasFlow || !activeBoardId) {
    return null;
  }

  return (
    <>
      <div className={styles["run-action"]}>
        <Tip
          placement="bottom"
          type={"tooltip"}
          text={
            activeBoardRunningTask
              ? i18n.text("run.action.stop")
              : i18n.text("run.title")
          }
        >
          <Icon
            size={16}
            button
            type={activeBoardRunningTask ? IconType.STOP : IconType.RUN}
            onClick={activeBoardRunningTask ? handleStopRun : handleRunNow}
          />
        </Tip>

        <Dropdown
          open={showRun}
          onOpenChange={setShowRun}
          menu={menu}
          trigger={["click"]}
        >
          <span>
            <Tip
              type={"tooltip"}
              noTipWhen={showRun}
              placement="bottom"
              text={i18n.text("run.action.more")}
            >
              <Icon
                size={12}
                button
                noStopPropagation
                type={IconType.CHEVRON_DOWN}
              />
            </Tip>
          </span>
        </Dropdown>
      </div>
      <ScheduleRuleModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditRule(null);
        }}
        boardId={activeBoardId}
        boardName={activeBoardName}
        editRule={editRule}
      />
    </>
  );
};

export default RunAction;
