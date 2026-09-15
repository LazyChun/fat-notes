import React, { useContext, useMemo } from "react";
import styles from "./TextContent.less";
import { VarInput } from "components";
import { useFlowNode, useI18n } from "hooks";
import { Select } from "antd";
import { FlowNodeContext } from "contexts";

interface TextContentProps {
  vars: LogicFlow.VarItem[];
  outType: string;
  inParams: LogicFlow.InParams;
}

const TextContent = (props: TextContentProps) => {
  const { vars, outType, inParams } = props;
  const i18n = useI18n();
  const { node } = useContext(FlowNodeContext);
  const tNode = node as LogicFlow.OutNode;
  const { onUpdateNode } = useFlowNode<LogicFlow.OutNode>();

  // img/file类型时只能选择文件类型的变量
  const onlyVars = useMemo(() => {
    return ["img", "file"].includes(outType);
  }, [outType]);

  // 筛选文件类型的输入参数
  const fileTypeParams = useMemo(() => {
    return inParams.filter(
      (item) =>
        item.name && item.dataType?.toLowerCase().includes("file")
    );
  }, [inParams]);

  // 更新文本内容
  const handleUpdateTextContent = (value: string) => {
    onUpdateNode({
      ...tNode,
      textContent: value,
    });
  };

  // 选择变量
  const handleSelectVar = (value: string) => {
    onUpdateNode({
      ...tNode,
      textContent: value,
    });
  };

  return (
    <div className={styles.container}>
      <div className={styles.label}>
        {i18n.text("block.flow.node.config.text.output.out.conent.label")}
      </div>
      {onlyVars ? (
        <Select
          value={tNode.textContent}
          onChange={handleSelectVar}
          placeholder={i18n.text(
            "block.flow.node.config.text.output.out.conent.placholder2"
          )}
          size="small"
          style={{ width: "100%" }}
          allowClear
        >
          {fileTypeParams.map((item) => (
            <Select.Option key={item.id} value={`$${item.name}`}>
              ${item.name}
            </Select.Option>
          ))}
        </Select>
      ) : (
        <VarInput
          vars={vars}
          value={tNode.textContent || ""}
          onChange={handleUpdateTextContent}
          placeholder={i18n.text(
            "block.flow.node.config.text.output.out.conent.placholder"
          )}
        />
      )}
    </div>
  );
};

export default TextContent;
