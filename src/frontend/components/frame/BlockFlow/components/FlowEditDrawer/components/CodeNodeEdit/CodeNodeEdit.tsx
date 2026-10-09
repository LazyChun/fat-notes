import React, { useContext, useEffect, useMemo } from "react";
import styles from "./CodeNodeEdit.less";
import { VarsInputs, BlockLine, VarsOutputs, ErrorHandle } from "../base";
import { useFlowNode, useI18n } from "hooks";
import { FlowNodeContext } from "contexts";
import { CodeEdit } from "./components";
import codeUtils from "@/utils/code";
import {
  isPlaceholderCode,
  resolveDefaultCode,
} from "@/locales/code/defaultCode";
import { useSafeState } from "ahooks";
import { When } from "react-if";

interface CodeNodeEditProps {}

// 代码节点配置
const CodeNodeEdit = () => {
  const { node, flowConf } = useContext(FlowNodeContext);
  const i18n = useI18n();
  const { preNodes, onUpdateNode } = useFlowNode<LogicFlow.CodeNode>();
  const [visible, setVisible] = useSafeState(false);
  const [inited, setInited] = useSafeState(false);
  // 强制转换
  const tNode = node as LogicFlow.CodeNode;
  const tipObjs = useMemo(() => {
    return (tNode.outParams || []).map((item) => {
      if (item.mockData) {
        return item.mockData;
      }
      return "";
    });
  }, [tNode.outParams]);
  // 更新code
  const handleUpdateCode = (code: string) => {
    onUpdateNode({ ...tNode, code });
  };
  // 更新codeType
  const handleUpdateCodeType = (codeType: string) => {
    const code = resolveDefaultCode(codeType, i18n.text);
    onUpdateNode({
      ...tNode,
      codeType,
      code,
      outParams: codeUtils.parseCodeOutParams(code, codeType),
      outParamsCode: code,
      outParamsCodeType: codeType,
    });
  };

  const isSameOutParams = (
    a: LogicFlow.OutParams = [],
    b: LogicFlow.OutParams = [],
  ) => {
    if (a === b) {
      return true;
    }
    if (a.length !== b.length) {
      return false;
    }
    const toKey = (p: LogicFlow.OutParam) =>
      [
        p.id,
        p.parentId || "",
        p.name || "",
        p.fieldKey || "",
        p.dataType || "",
        (p.path || []).join(","),
        p.mockData || "",
      ].join("|");
    for (let i = 0; i < a.length; i++) {
      if (toKey(a[i]) !== toKey(b[i])) {
        return false;
      }
    }
    return true;
  };

  useEffect(() => {
    const codeType = tNode?.codeType || "javascript";
    let code = tNode?.code || "";
    const outParams = tNode?.outParams || [];

    if (isPlaceholderCode(code)) {
      code = resolveDefaultCode(codeType, i18n.text);
      const nextOutParams = codeUtils.parseCodeOutParams(
        code,
        codeType,
        outParams,
      );
      onUpdateNode({
        ...tNode,
        code,
        codeType,
        outParams: nextOutParams.length > 0 ? nextOutParams : outParams,
        outParamsCode: code,
        outParamsCodeType: codeType,
      });
      if (nextOutParams.length > 0) {
        setInited(true);
      }
      return;
    }

    if (!inited && outParams.length > 0) {
      setInited(true);
    }

    const hasCodeMarker =
      typeof tNode.outParamsCode === "string" ||
      typeof tNode.outParamsCodeType === "string";

    if (!hasCodeMarker && outParams.length > 0) {
      onUpdateNode({
        ...tNode,
        outParamsCode: code,
        outParamsCodeType: codeType,
      });
      return;
    }

    const shouldSync =
      outParams.length === 0 ||
      tNode.outParamsCode !== code ||
      tNode.outParamsCodeType !== codeType;

    if (!shouldSync) {
      return;
    }

    const newOutParams: LogicFlow.OutParams = codeUtils.parseCodeOutParams(
      code,
      codeType,
      outParams,
    );

    if (!inited && (newOutParams.length > 0 || outParams.length > 0)) {
      setInited(true);
    }

    const nextNode: LogicFlow.CodeNode = {
      ...tNode,
      outParamsCode: code,
      outParamsCodeType: codeType,
      outParams: newOutParams.length > 0 ? newOutParams : outParams,
    };

    if (!isSameOutParams(tNode.outParams || [], nextNode.outParams || [])) {
      onUpdateNode({ ...nextNode });
    } else if (
      tNode.outParamsCode !== code ||
      tNode.outParamsCodeType !== codeType
    ) {
      onUpdateNode({ ...nextNode });
    }
  }, [tNode?.code, tNode?.codeType]);

  return (
    <div className={styles.container}>
      <VarsInputs defaultExpand={true} preNodes={preNodes} nodeInfo={tNode} />
      <BlockLine />
      <CodeEdit
        codeValue={tNode.code}
        codeType={tNode.codeType}
        onUpdateCode={handleUpdateCode}
        onUpdateCodeType={handleUpdateCodeType}
        node={tNode}
        visible={visible}
        setVisible={setVisible}
      />
      <BlockLine />
      <When condition={!visible && inited}>
        <VarsOutputs
          tipObjs={tipObjs}
          defaultExpand={true}
          nodeInfo={tNode}
          createOutParamsByInParams={false}
          showErrorOutput={
            tNode.errorHandling &&
            tNode.errorHandling?.exceptionHandling !== "break"
          }
        />
      </When>
      <BlockLine />
      <ErrorHandle />
    </div>
  );
};

export default CodeNodeEdit;
