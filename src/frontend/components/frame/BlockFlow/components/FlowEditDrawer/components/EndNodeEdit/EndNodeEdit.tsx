import React, { useContext, useEffect, useMemo, useRef } from "react";
import styles from "./EndNodeEdit.less";
import { useFlowNode, useI18n } from "hooks";
import { VarsInputs } from "../base";
import { FlowNodeContext, EndNodeExtraContext } from "contexts";
import { basic } from "utils";

interface EndNodeEditProps {}

// Agent 流程固定输出变量名
const AGENT_RESULT_VAR_NAME = "result";
const AGENT_RESULT_VAR_DATA_TYPE = "number";

// 开始节点配置
const EndNodeEdit = (props: EndNodeEditProps) => {
  const { preNodes, onUpdateNode, node } = useFlowNode<LogicFlow.Node>();
  const { flowConf } = useContext(FlowNodeContext);
  // 从 Context 读取插件提供的渲染函数。若未提供（非插件场景）则为 null，
  // EndNodeEdit 不渲染任何额外内容。这样宿主不耦合具体插件逻辑。
  const renderEndNodeExtra = useContext(EndNodeExtraContext);
  const i18n = useI18n();

  const isAgentFlow = flowConf?.flowRole === "agent";

  // 缓存 result 变量的 id：避免 node.inParams 为空时每次 render 生成新 id
  // 导致 useEffect 与 onUpdateNode 反复触发
  const resultVarIdRef = useRef<string | undefined>(undefined);

  // Agent 流程：end 节点固定输出 result (number)。
  // - 若用户已配置名为 result 的 inParam，保留其 id/value/varRef，
  //   仅强制 name/dataType 为固定值
  // - 若未配置，则使用缓存的 id（或新生成一个）创建一个名为 result 的 inParam
  // 这样保证 end 节点的输出格式固定，用户只能修改 result 的值引用
  const agentResultInParam = useMemo(() => {
    const existing = (node?.inParams || []).find(
      (p) => p.name === AGENT_RESULT_VAR_NAME,
    );
    if (existing) {
      resultVarIdRef.current = existing.id;
      return {
        ...existing,
        name: AGENT_RESULT_VAR_NAME,
        dataType: AGENT_RESULT_VAR_DATA_TYPE,
      };
    }
    // 使用缓存的 id，避免每次 render 生成新 id
    if (!resultVarIdRef.current) {
      resultVarIdRef.current = basic.uuid();
    }
    return {
      id: resultVarIdRef.current,
      name: AGENT_RESULT_VAR_NAME,
      dataType: AGENT_RESULT_VAR_DATA_TYPE,
    };
  }, [node?.inParams]);

  // 当切换到 Agent 流程或 inParams 被破坏时，自动修复为固定的 result inParam
  useEffect(() => {
    if (!isAgentFlow || !node) return;
    const expected = [agentResultInParam];
    const current = node.inParams || [];
    const needsFix =
      current.length !== 1 ||
      current[0].id !== agentResultInParam.id ||
      current[0].name !== AGENT_RESULT_VAR_NAME ||
      current[0].dataType !== AGENT_RESULT_VAR_DATA_TYPE;
    if (needsFix) {
      onUpdateNode({ ...node, inParams: expected });
    }
  }, [isAgentFlow, node, agentResultInParam, onUpdateNode]);

  // Agent 流程：end 节点的 inParams 固定为单个 result 变量
  const effectiveNode: LogicFlow.Node | undefined = isAgentFlow
    ? node
      ? { ...node, inParams: [agentResultInParam] }
      : node
    : node;

  return (
    <div className={styles.container}>
      <VarsInputs
        title={i18n.text("block.flow.node.end.outVars")}
        defaultExpand={true}
        preNodes={preNodes}
        nodeInfo={effectiveNode || ({} as LogicFlow.Node)}
        // Agent 流程：固定 result 变量，不可添加/删除/改名/改类型
        varAddable={!isAgentFlow}
        varDeletable={!isAgentFlow}
        nameEditable={!isAgentFlow}
        dataTypeEditable={!isAgentFlow}
      />
      {/* 调用插件（如 fat-monitor）通过 ThinkFlow 的 renderEndNodeExtra
          prop 提供的渲染函数。宿主只负责渲染返回的 ReactNode，不关心
          具体内容。传入当前 flow 让插件自行决定是否渲染（如判断
          flow.flowRole === "agent"）。 */}
      {renderEndNodeExtra && flowConf && renderEndNodeExtra({ flow: flowConf })}
    </div>
  );
};

export default EndNodeEdit;
