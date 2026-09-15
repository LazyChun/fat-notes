import React, { useMemo } from "react";
import styles from "./ExpressionVar.less";
import { Icon, SquareLabel, IconButton, Tip, VarInput } from "components";
import { IconType } from "enums";
import { Input, Select } from "antd";
import { useI18n, useFlowNode } from "hooks";
import { ExpandAltOutlined } from "@ant-design/icons";
import { Else, If, Then, When } from "react-if";
import { useSafeState } from "ahooks";
import expressionUtil from "../../../../../../../../../../../utils/expression";

interface ExpressionVarProps {
  eVar: LogicFlow.ExpressionVar;
  vars: LogicFlow.VarItem[];
  canDelete?: boolean;
  onUpdateVar: (eVar: LogicFlow.ExpressionVar) => void;
  onDelete: (id: string) => void;
}

const ExpressionVar = (props: ExpressionVarProps) => {
  const { eVar, vars, onDelete, onUpdateVar, canDelete = true } = props;
  const { node } = useFlowNode<LogicFlow.ExpressionNode>();
  const i18n = useI18n();
  const [showDescription, setShowDescription] = useSafeState(false);

  // usedInEquation - check if current variable indexName or name is used in any equation
  // relEquations - equations that reference this variable
  // Users can reference variables using either indexName ($1, $2) or $variableName
  const [usedInEquation, relEquations] = useMemo(() => {
    if (!node?.equations || node.equations.length === 0) {
      return [false, []];
    }
    const relEqs = node.equations.filter((eq) => {
      if (!eq.value) return false;
      const usedVars = expressionUtil.getExpressionVars(eq.value);
      // Check both indexName and name (if name exists)
      return (
        usedVars.includes(eVar.indexName) ||
        (eVar.name && usedVars.includes("$" + eVar.name))
      );
    });
    return [relEqs.length > 0, relEqs];
  }, [eVar.indexName, eVar.name, node?.equations]);

  // Handle name change
  const handleNameChange = (value: string) => {
    onUpdateVar({ ...eVar, name: value });
  };

  // Handle valueType change
  const handleValueTypeChange = (value: string) => {
    onUpdateVar({ ...eVar, valueType: value });
  };

  // Handle value change (for var type)
  const handleValueChange = (value: string) => {
    onUpdateVar({ ...eVar, value: value });
  };

  // Handle description change
  const handleDescriptionChange = (value: string) => {
    onUpdateVar({ ...eVar, description: value });
  };

  // Toggle description visibility
  const toggleDescription = () => {
    setShowDescription(!showDescription);
  };

  return (
    <div className={styles.container}>
      <div className={styles.top}>
        <div className={styles.indexLabel}>{eVar.indexName}</div>
        <Input
          className={styles.nameInput}
          size={"small"}
          value={eVar.name}
          onChange={(e) => handleNameChange(e.target.value)}
          placeholder={i18n.text(
            "block.flow.node.expression.name.placeholder",
          )}
        />
        <Select
          className={styles.typeSelect}
          size={"small"}
          style={{ minWidth: 130 }}
          value={eVar.valueType}
          onChange={handleValueTypeChange}
        >
          <Select.Option value={"var"}>
            {i18n.text("block.flow.node.expression.valueType.var")}
          </Select.Option>
          <Select.Option value={"equation"}>
            {i18n.text("block.flow.node.expression.valueType.equation")}
          </Select.Option>
        </Select>
        <Tip text={eVar.description} hideArrow={!eVar.description}>
          <IconButton size={16} type={"icon"} onClick={toggleDescription}>
            <ExpandAltOutlined />
          </IconButton>
        </Tip>
        <When condition={canDelete}>
          <Icon
            size={16}
            onClick={() => onDelete(eVar.id)}
            type={IconType.REMOVE}
            button
          />
        </When>
      </div>
      <When condition={showDescription}>
        <div className={styles.description}>
          <Input.TextArea
            value={eVar?.description}
            onChange={(e) => handleDescriptionChange(e.target.value)}
            placeholder={i18n.text(
              "block.flow.node.expression.var.description",
            )}
            autoSize={{ minRows: 2, maxRows: 4 }}
          />
        </div>
      </When>

      <div className={styles.content}>
        <When condition={eVar.valueType === "var"}>
          <VarInput
            vars={vars}
            value={eVar.value}
            onChange={(value) => handleValueChange(value)}
            placeholder={i18n.text("block.flow.node.expression.placeholder")}
          />
        </When>
        <When condition={eVar.valueType === "equation"}>
          <If condition={usedInEquation}>
            <Then>
              <div className={styles.equationUse}>
                <span className={styles.equationLabel}>
                  {i18n.text("block.flow.node.expression.equation.use")}
                </span>
                <div className={styles.equationList}>
                  {relEquations.map((item) => {
                    return (
                      <span key={item.id} className={styles.equationTag}>
                        {item.name}
                      </span>
                    );
                  })}
                </div>
              </div>
            </Then>
            <Else>
              <div className={styles.equationNoUse}>
                {i18n.text("block.flow.node.expression.equation.noUse")}
              </div>
            </Else>
          </If>
        </When>
      </div>
    </div>
  );
};

export default ExpressionVar;
