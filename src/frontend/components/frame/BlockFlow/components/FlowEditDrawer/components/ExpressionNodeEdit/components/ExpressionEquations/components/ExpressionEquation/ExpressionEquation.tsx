import React, { useState, useRef, useEffect, useMemo } from "react";
import styles from "./ExpressionEquation.less";
import { VarInput, Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Input, message } from "antd";
import { When } from "react-if";

interface ExpressionEquationProps {
  vars: LogicFlow.VarItem[];
  equation: LogicFlow.ExpressionEquation;
  eVars: LogicFlow.ExpressionVar[];
  canDelete?: boolean;
  onUpdateEquation: (equation: LogicFlow.ExpressionEquation) => void;
  onDelete: (id: string) => void;
  isNameDuplicate: (name: string, currentId: string) => boolean;
}

const ExpressionEquation = (props: ExpressionEquationProps) => {
  const {
    vars,
    equation,
    onUpdateEquation,
    onDelete,
    canDelete = true,
    isNameDuplicate,
    eVars,
  } = props;
  const i18n = useI18n();

  // Editing state
  const [isEditing, setIsEditing] = useState(false);
  const [editingName, setEditingName] = useState(equation.name);
  const inputRef = useRef<any>(null);

  // Focus input when editing starts
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Update editingName when equation.name changes externally
  useEffect(() => {
    setEditingName(equation.name);
  }, [equation.name]);

  // Handle double click to start editing
  const handleDoubleClick = () => {
    setIsEditing(true);
  };

  // Handle name change confirmation
  const handleNameConfirm = () => {
    const trimmedName = editingName.trim();
    if (!trimmedName) {
      message.error(
        i18n.text("block.flow.node.expression.equations.nameEmpty")
      );
      setEditingName(equation.name);
      setIsEditing(false);
      return;
    }
    if (isNameDuplicate(trimmedName, equation.id)) {
      message.error(
        i18n.text("block.flow.node.expression.equations.nameDuplicate")
      );
      setEditingName(equation.name);
      setIsEditing(false);
      return;
    }
    onUpdateEquation({ ...equation, name: trimmedName });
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
      setEditingName(equation.name);
      setIsEditing(false);
    }
  };

  // Handle value change
  const handleValueChange = (value: string) => {
    onUpdateEquation({ ...equation, value: value });
  };

  // Build allVars including both indexName and name for each expression variable
  // Users can reference variables using either indexName ($1, $2) or $variableName
  const allVars = useMemo(() => {
    const eVarItems = eVars
      .filter((item) => item.valueType === "equation")
      .map((item) => {
        return { id: item.id, name: item.name };
      });
    return eVarItems.concat(vars);
  }, [vars, eVars]);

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
            <div className={styles.nameText}>{equation?.name}</div>
          )}
        </div>
        <When condition={canDelete}>
          <Icon
            type={IconType.REMOVE}
            button
            size={16}
            onClick={() => onDelete(equation.id)}
          />
        </When>
      </div>
      <VarInput
        placeholder={i18n.text(
          "block.flow.node.expression.equations.placeholder"
        )}
        vars={allVars}
        value={equation.value}
        onChange={(value) => handleValueChange(value)}
      />
    </div>
  );
};

export default React.memo(ExpressionEquation);
