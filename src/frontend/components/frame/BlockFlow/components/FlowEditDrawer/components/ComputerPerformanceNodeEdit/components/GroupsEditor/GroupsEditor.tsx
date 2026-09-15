import React, { useMemo } from "react";
import styles from "../../ComputerPerformanceNodeEdit.less";
import { Button, Select, Space } from "antd";
import { useFlowNode, useI18n } from "hooks";
import { basic } from "utils";
import { Icon } from "components";
import { IconType } from "enums";

type Group = NonNullable<LogicFlow.ComputerPerformanceNode["groups"]>[number];

const GroupsEditor = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } =
    useFlowNode<LogicFlow.ComputerPerformanceNode>();

  const groups = node.groups || [];

  const groupKeyOptions = useMemo(() => {
    const opts: Array<{ value: string; label: string }> = [
      {
        value: "processId",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.groupKey.processId",
        ),
      },
      {
        value: "processName",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.groupKey.processName",
        ),
      },
      {
        value: "diskMount",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.groupKey.diskMount",
        ),
      },
      {
        value: "nicName",
        label: i18n.text(
          "block.flow.node.config.computerPerformance.groupKey.nicName",
        ),
      },
    ];
    return opts;
  }, [i18n.locale]);

  const onAddGroup = () => {
    const next = [...groups];
    next.push({ id: basic.uuid(), groupKey: "processId" });
    onUpdateNode({ id: node.id, groups: next });
  };

  const onRemoveGroup = (groupId: string) => {
    const next = groups.filter((g) => g.id !== groupId);
    onUpdateNode({ id: node.id, groups: next });
  };

  const onUpdateGroup = (groupId: string, groupKey: string) => {
    const next = groups.map((g) => (g.id === groupId ? { ...g, groupKey } : g));
    onUpdateNode({ id: node.id, groups: next });
  };

  return (
    <>
      <div className={styles.sectionHeader}>
        <span>
          {i18n.text(
            "block.flow.node.config.computerPerformance.groups.title",
          )}
        </span>
        <Icon
          size={20}
          onClick={() => onAddGroup()}
          type={IconType.ADD}
          button
        />
      </div>

      {groups.length === 0 ? (
        <div className={styles.empty}>
          {i18n.text(
            "block.flow.node.config.computerPerformance.groups.empty",
          )}
        </div>
      ) : null}

      {groups.map((g) => (
        <div key={g.id} className={styles.row}>
          <Space size={8} wrap={true}>
            <Select
              size="small"
              style={{ width: 300 }}
              value={g.groupKey}
              onSelect={(v: string) => onUpdateGroup(g.id, v)}
              options={groupKeyOptions}
            />
            <Icon
              size={20}
              onClick={() => onRemoveGroup(g.id)}
              type={IconType.REMOVE}
              button
            />
          </Space>
        </div>
      ))}
    </>
  );
};

export default GroupsEditor;
