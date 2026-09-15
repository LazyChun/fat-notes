import React, { useCallback } from "react";
import styles from "./VarGroups.less";
import { VarGroup, AddGroupButton } from "./componets";
import { FlowCollapse } from "../../../base";
import { useI18n } from "hooks";
import { basic } from "utils";
import { Select } from "antd";

interface VarGroupsProps {
  groups: LogicFlow.VarGroup[];
  vars: LogicFlow.VarItem[];
  node: LogicFlow.VarGroupsNode;
  onUpdateNode: (node: LogicFlow.VarGroupsNode) => void;
}

const VarGroups = (props: VarGroupsProps) => {
  const { groups, vars, node, onUpdateNode } = props;
  const i18n = useI18n();

  // Update a single group
  const handleUpdateGroup = useCallback(
    (updatedGroup: LogicFlow.VarGroup) => {
      const newGroups = groups.map((g) =>
        g.id === updatedGroup.id ? updatedGroup : g,
      );
      onUpdateNode({ ...node, groups: newGroups });
    },
    [groups, node, onUpdateNode],
  );

  // Delete a group
  const handleDeleteGroup = useCallback(
    (groupId: string) => {
      const newGroups = groups.filter((g) => g.id !== groupId);
      onUpdateNode({ ...node, groups: newGroups });
    },
    [groups, node, onUpdateNode],
  );

  // Add a new group with auto-generated name
  const handleAddGroup = useCallback(() => {
    // Generate next group name based on existing groups
    const existingNames = groups.map((g) => g.name.toLowerCase());
    let index = 1;
    let newName = `Group${index}`;
    while (existingNames.includes(newName.toLowerCase())) {
      index++;
      newName = `Group${index}`;
    }
    const newGroup: LogicFlow.VarGroup = {
      id: basic.uuid(),
      name: newName,
      inParamIds: [],
    };
    onUpdateNode({ ...node, groups: [...groups, newGroup] });
  }, [groups, node, onUpdateNode]);

  // Check if group name is duplicate
  const isNameDuplicate = useCallback(
    (name: string, currentGroupId: string) => {
      return groups.some(
        (g) =>
          g.id !== currentGroupId &&
          g.name.toLowerCase() === name.toLowerCase(),
      );
    },
    [groups],
  );

  const handleAggregationTypeChange = useCallback(
    (aggregationType: LogicFlow.VarGroupsNode["aggregationType"]) => {
      onUpdateNode({ ...node, aggregationType });
    },
    [node, onUpdateNode],
  );

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.config.varGroups.groupTitle")}
    >
      <div className={styles.container}>
        <Select<LogicFlow.VarGroupsNode["aggregationType"]>
          size={"small"}
          value={node.aggregationType || "firstNotNullValue"}
          style={{ width: "100%" }}
          onChange={handleAggregationTypeChange}
          options={[
            {
              label: i18n.text(
                "block.flow.node.config.varGroups.groupTitle.aggType.firstNotNullValue",
              ),
              value: "firstNotNullValue",
            },
            {
              label: i18n.text(
                "block.flow.node.config.varGroups.groupTitle.aggType.max",
              ),
              value: "max",
            },
            {
              label: i18n.text(
                "block.flow.node.config.varGroups.groupTitle.aggType.min",
              ),
              value: "min",
            },
          ]}
        />
        {groups.map((g) => {
          return (
            <VarGroup
              key={g.id}
              vars={vars}
              group={g}
              deletable={groups.length && groups.length > 1}
              onUpdateGroup={handleUpdateGroup}
              onDeleteGroup={handleDeleteGroup}
              isNameDuplicate={isNameDuplicate}
            />
          );
        })}
        <AddGroupButton onAdd={handleAddGroup} />
      </div>
    </FlowCollapse>
  );
};

export default VarGroups;
