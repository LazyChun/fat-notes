import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Button, Input, Select } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onFetchRunning,
  onFetchCompleted,
  onFetchScheduleRules,
  setActiveTab,
  ScheduleRule,
  RunRecord,
} from "reducers/run/runSlice";
import ScheduleRuleModal from "../WorkPages/components/PageTabs/components/TabsActions/components/RunAction/components/ScheduleRuleModal/ScheduleRuleModal";
import { RunningTab, CompletedTab, ScheduleRulesTab } from "./components";
import styles from "./RunPage.less";

const RunPage = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activeTab = useAppSelector((state) => state.run.activeTab);
  const [modalOpen, setModalOpen] = useState(false);
  const [editRule, setEditRule] = useState<ScheduleRule | null>(null);
  const [boardNameFilter, setBoardNameFilter] = useState("");
  const [completedStatusFilter, setCompletedStatusFilter] = useState<
    "" | "completed" | "failed"
  >("");

  // Schedule rule filters
  const [scheduleNameFilter, setScheduleNameFilter] = useState("");
  const [scheduleCronFilter, setScheduleCronFilter] = useState("");
  const [scheduleBoardFilter, setScheduleBoardFilter] = useState<string[]>([]);

  const runningList = useAppSelector((state) => state.run.runningList);
  const completedList = useAppSelector((state) => state.run.completedList);
  const scheduleRules = useAppSelector((state) => state.run.scheduleRules);
  const loading = useAppSelector((state) => state.run.loading);

  useEffect(() => {
    dispatch(onFetchRunning());
    dispatch(onFetchCompleted());
    dispatch(onFetchScheduleRules());
  }, [dispatch]);

  const filterByBoardName = (list: RunRecord[]) => {
    if (!boardNameFilter.trim()) return list;
    return list.filter((item) =>
      item.board_name
        .toLowerCase()
        .includes(boardNameFilter.trim().toLowerCase()),
    );
  };

  const filteredRunningList = useMemo(
    () => filterByBoardName(runningList),
    [runningList, boardNameFilter],
  );

  const filteredCompletedList = useMemo(() => {
    let list = filterByBoardName(completedList);
    if (completedStatusFilter) {
      list = list.filter((item) => item.status === completedStatusFilter);
    }
    return list;
  }, [completedList, boardNameFilter, completedStatusFilter]);

  // Compute unique board names from schedule rules for multi-select
  const scheduleBoardOptions = useMemo(() => {
    const names = [
      ...new Set(scheduleRules.map((r) => r.board_name).filter(Boolean)),
    ];
    return names.map((name) => ({ value: name, label: name }));
  }, [scheduleRules]);

  // Filter schedule rules
  const filteredScheduleRules = useMemo(() => {
    return scheduleRules.filter((rule) => {
      if (
        scheduleNameFilter &&
        !rule.name.toLowerCase().includes(scheduleNameFilter.toLowerCase())
      )
        return false;
      if (
        scheduleCronFilter &&
        !rule.cron_expr.toLowerCase().includes(scheduleCronFilter.toLowerCase())
      )
        return false;
      if (
        scheduleBoardFilter.length > 0 &&
        !scheduleBoardFilter.includes(rule.board_name)
      )
        return false;
      return true;
    });
  }, [
    scheduleRules,
    scheduleNameFilter,
    scheduleCronFilter,
    scheduleBoardFilter,
  ]);

  const handleEditRule = (rule: ScheduleRule) => {
    setEditRule(rule);
    setModalOpen(true);
  };

  // Navigate to schedule rules tab and filter by rule name
  const handleNavigateToScheduleRule = useCallback(
    (ruleId: string) => {
      const rule = scheduleRules.find((r) => r.id === ruleId);
      dispatch(setActiveTab("scheduleRules"));
      setScheduleCronFilter("");
      setScheduleBoardFilter([]);
      if (rule) {
        setScheduleNameFilter(rule.name);
      }
    },
    [scheduleRules, dispatch],
  );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        {activeTab === "scheduleRules" ? (
          <>
            <div className={styles.filterRow}>
              <Input
                size="small"
                placeholder={i18n.text("run.filter.scheduleName.placeholder")}
                allowClear
                value={scheduleNameFilter}
                onChange={(e) => setScheduleNameFilter(e.target.value)}
                className={styles.filterInput}
              />
              <Input
                size="small"
                placeholder={i18n.text("run.filter.scheduleCron.placeholder")}
                allowClear
                value={scheduleCronFilter}
                onChange={(e) => setScheduleCronFilter(e.target.value)}
                className={styles.filterInput}
              />
              <Select
                mode="multiple"
                size="small"
                placeholder={i18n.text("run.filter.board.placeholder")}
                allowClear
                value={scheduleBoardFilter}
                onChange={setScheduleBoardFilter}
                options={scheduleBoardOptions}
                className={styles.filterSelectMulti}
                maxTagCount={1}
              />
            </div>
            <Button
              type="primary"
              size="small"
              onClick={() => {
                setEditRule(null);
                setModalOpen(true);
              }}
            >
              {i18n.text("run.action.addSchedule")}
            </Button>
          </>
        ) : (
          (activeTab === "running" || activeTab === "completed") && (
            <div className={styles.filterRow}>
              <Input
                size="small"
                placeholder={i18n.text("run.filter.boardName.placeholder")}
                allowClear
                value={boardNameFilter}
                onChange={(e) => setBoardNameFilter(e.target.value)}
                className={styles.filterInput}
              />
              {activeTab === "completed" && (
                <Select
                  size="small"
                  placeholder={i18n.text("run.filter.status.all")}
                  allowClear
                  value={completedStatusFilter || undefined}
                  onChange={(val) =>
                    setCompletedStatusFilter(
                      (val || "") as "" | "completed" | "failed",
                    )
                  }
                  options={[
                    {
                      value: "completed",
                      label: i18n.text("run.status.completed"),
                    },
                    {
                      value: "failed",
                      label: i18n.text("run.status.failed"),
                    },
                  ]}
                  className={styles.filterSelect}
                />
              )}
            </div>
          )
        )}
      </div>
      <div className={styles.tableArea}>
        {activeTab === "running" && (
          <RunningTab
            dataSource={filteredRunningList}
            loading={loading}
            onNavigateToScheduleRule={handleNavigateToScheduleRule}
          />
        )}
        {activeTab === "completed" && (
          <CompletedTab
            dataSource={filteredCompletedList}
            onNavigateToScheduleRule={handleNavigateToScheduleRule}
          />
        )}
        {activeTab === "scheduleRules" && (
          <ScheduleRulesTab
            dataSource={filteredScheduleRules}
            onEditRule={handleEditRule}
          />
        )}
      </div>
      <ScheduleRuleModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditRule(null);
        }}
        boardId={editRule?.board_id || ""}
        boardName={editRule?.board_name || "[通用]"}
        editRule={editRule}
      />
    </div>
  );
};

export default RunPage;
