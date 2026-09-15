import React, { useState, useRef, useEffect, useMemo } from "react";
import styles from "./VarGroup.less";
import { Select, Input, message } from "antd";
import { useI18n } from "hooks";
import { Icon } from "components";
import { IconType } from "enums";
import { When } from "react-if";

interface VarGroupProps {
  group: LogicFlow.VarGroup;
  vars: LogicFlow.VarItem[];
  deletable?: boolean;
  onUpdateGroup: (group: LogicFlow.VarGroup) => void;
  onDeleteGroup: (groupId: string) => void;
  isNameDuplicate: (name: string, currentGroupId: string) => boolean;
}

const VarGroup = (props: VarGroupProps) => {
  const {
    vars,
    group,
    onUpdateGroup,
    onDeleteGroup,
    isNameDuplicate,
    deletable,
  } = props;
  const i18n = useI18n();
  const [isEditing, setIsEditing] = useState(false);
  const [editingName, setEditingName] = useState(group.name);
  const inputRef = useRef<any>(null);

  // Focus input when editing starts
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Update editingName when group.name changes externally
  useEffect(() => {
    setEditingName(group.name);
  }, [group.name]);

  // Handle double click to start editing
  const handleDoubleClick = () => {
    setIsEditing(true);
  };

  // Handle name change confirmation
  const handleNameConfirm = () => {
    const trimmedName = editingName.trim();
    if (!trimmedName) {
      message.error(i18n.text("block.flow.node.config.varGroups.nameEmpty"));
      setEditingName(group.name);
      setIsEditing(false);
      return;
    }
    if (isNameDuplicate(trimmedName, group.id)) {
      message.error(
        i18n.text("block.flow.node.config.varGroups.nameDuplicate")
      );
      setEditingName(group.name);
      setIsEditing(false);
      return;
    }
    onUpdateGroup({ ...group, name: trimmedName });
    setIsEditing(false);
  };

  // Handle blur event
  const handleBlur = () => {
    handleNameConfirm();
  };

  // Handle Enter key
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleNameConfirm();
    } else if (e.key === "Escape") {
      setEditingName(group.name);
      setIsEditing(false);
    }
  };

  // Variable options for Select
  const varOptions = useMemo(() => {
    return vars.map((v) => ({
      label: v.name,
      value: v.id,
    }));
  }, [vars]);

  // Handle variable selection change
  const handleVarChange = (selectedIds: string[]) => {
    onUpdateGroup({ ...group, inParamIds: selectedIds });
  };

  // Handle delete group
  const handleDelete = () => {
    onDeleteGroup(group.id);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.name} onDoubleClick={handleDoubleClick}>
          {isEditing ? (
            <Input
              ref={inputRef}
              size="small"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              className={styles.nameInput}
            />
          ) : (
            <span className={styles.nameText}>{group.name}</span>
          )}
        </div>
        <When condition={deletable}>
          <Icon
            button
            size={16}
            onClick={() => handleDelete()}
            type={IconType.TRASH}
          />
        </When>
      </div>
      <div className={styles.varsSelect}>
        <Select
          mode="multiple"
          size="small"
          style={{ width: "100%" }}
          placeholder={i18n.text(
            "block.flow.node.config.varGroups.selectVars"
          )}
          value={group.inParamIds}
          onChange={handleVarChange}
          options={varOptions}
        />
      </div>
    </div>
  );
};

export default VarGroup;
