import React, { useMemo } from "react";
import { FatForm, VarInput, Icon, EasyVarInput, Tip } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Button, Space } from "antd";
import {
  PlusOutlined,
  DeleteOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";

const LaunchArgs = () => {
  const i18n = useI18n();
  const { node, onUpdateNode } = useFlowNode<LogicFlow.ScLaunchCloseExeNode>();

  const vars = useMemo(() => {
    return node.inParams.map((p) => ({
      id: p.id,
      name: p.name,
      dataType: p.dataType,
    }));
  }, [node.inParams]);

  const args = node.args || [];

  const handleAdd = () => {
    const newArgs = [...args, ""];
    onUpdateNode({ id: node.id, args: newArgs });
  };

  const handleChange = (index: number, val: string) => {
    const newArgs = [...args];
    newArgs[index] = val;
    onUpdateNode({ id: node.id, args: newArgs });
  };

  const handleDelete = (index: number) => {
    const newArgs = args.filter((_, i) => i !== index);
    onUpdateNode({ id: node.id, args: newArgs });
  };

  return (
    <FatForm.Item
      label={
        <Space>
          {i18n.text("block.flow.node.config.scLaunchCloseExe.args")}
          <Tip
            text={i18n.text(
              "block.flow.node.config.scLaunchCloseExe.args.hint",
            )}
          >
            <InfoCircleOutlined />
          </Tip>
        </Space>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {args.map((arg, index) => (
          <div key={index} style={{ display: "flex", gap: 8 }}>
            <EasyVarInput
              value={arg}
              size="small"
              onChange={(e) => handleChange(index, e.target.value)}
              vars={vars}
            />
            <Button
              type="text"
              size="small"
              icon={<DeleteOutlined />}
              onClick={() => handleDelete(index)}
              danger
            />
          </div>
        ))}
        <Button type="dashed" onClick={handleAdd} block icon={<PlusOutlined />}>
          {i18n.text("common.add")}
        </Button>
      </div>
    </FatForm.Item>
  );
};

export default LaunchArgs;
