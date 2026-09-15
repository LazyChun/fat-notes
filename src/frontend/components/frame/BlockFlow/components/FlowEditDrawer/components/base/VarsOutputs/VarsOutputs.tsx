import React, { Key, ReactNode, useEffect, useMemo } from "react";
import styles from "./VarsOutputs.less";
import { ErrorOutput, FlowCollapse } from "../";
import { useFlowNode, useI18n } from "hooks";
import { When, If, Else, Then } from "react-if";
import { Tip, Icon } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";
import { head, isEmpty, uniq } from "lodash";
import { VarOutput } from "./components";
import { Tree } from "antd";
import classNames from "classnames";
import { basic, text } from "utils";
import { useSafeState } from "ahooks";
import { IconType } from "enums";

interface VarsOutputsProps {
  hint?: string;
  // 默认开启方式
  defaultExpand?: boolean;
  // 是否可以添加子变量
  varChildAddable?: boolean;
  // 是否可编辑
  editable?: boolean;
  // 是否展示标题
  showTitle?: boolean;
  nodeInfo: LogicFlow.Node;
  // 空提示
  emptyTxt?: string;
  // 展示错误
  showErrorOutput?: boolean;
  tipObjs?: string[];
  // 根据inParams生成变量
  createOutParamsByInParams?: boolean;
  suffix?: ReactNode;
  // 展示fieldKey
  showFieldKey?: boolean;
}

// 输出变量
const VarsOutputs = (props: VarsOutputsProps) => {
  const {
    hint,
    defaultExpand,
    varChildAddable,
    showTitle = true,
    nodeInfo,
    emptyTxt,
    createOutParamsByInParams = true,
    tipObjs = [],
    showErrorOutput,
    suffix,
    editable = true,
    showFieldKey = true,
  } = props;
  const i18n = useI18n();
  const outParams = nodeInfo?.outParams || [];
  const { onUpdateNode } = useFlowNode();
  const [expandKeys, setExpandKeys] = useSafeState<Key[]>(
    outParams
      .filter((p) => outParams.find((item) => item.parentId === p.id))
      .map((item) => item.id)
  );
  // 更新参数
  const handleUpdateOutParam = (outParam: LogicFlow.OutParam) => {
    const newOutParams = nodeInfo.outParams.map((item) => {
      if (item.id === outParam.id) {
        return outParam;
      }
      return item;
    });
    onUpdateNode({ ...nodeInfo, outParams: [...newOutParams] });
  };
  // 添加子参数
  const handleAddParam = (parentParamId: string, parentPath: string[]) => {
    const outId = basic.uuid();
    const newParam: LogicFlow.OutParam = {
      id: outId,
      parentId: parentParamId,
      dataType: "string",
      path: parentPath.concat(outId),
    };
    setExpandKeys(uniq([...expandKeys, parentParamId]));
    onUpdateNode({ ...nodeInfo, outParams: [...outParams, newParam] });
  };
  // 删除参数
  const handleDeleteParam = (paramId: string) => {
    const idsToDelete = new Set([paramId]);
    let currentIds = [paramId];

    while (currentIds.length > 0) {
      const nextIds: string[] = [];
      const children = outParams.filter(
        (p) => p.parentId && currentIds.includes(p.parentId)
      );
      children.forEach((child) => {
        if (!idsToDelete.has(child.id)) {
          idsToDelete.add(child.id);
          nextIds.push(child.id);
        }
      });
      currentIds = nextIds;
    }

    const newOutParams = outParams.filter((item) => !idsToDelete.has(item.id));
    onUpdateNode({ ...nodeInfo, outParams: newOutParams });
  };
  const [treeData, hasChildren] = useMemo(() => {
    const map: Record<string, any> = {};
    const roots: any[] = [];
    const tipMap: Record<string, string> = {};
    outParams
      .filter((item) => !item.parentId)
      .forEach((item, index) => {
        tipMap[item.id] = tipObjs.find((_, i) => i === index);
      });
    // 初始化节点
    outParams.forEach((item) => {
      const topId = head(item.path);
      const tipObjStr = tipMap[topId];
      const tipObj = text.toJson(tipObjStr);
      map[item.id] = {
        key: item.id,
        title: (
          <VarOutput
            onUpdateParam={handleUpdateOutParam}
            param={item}
            outParams={outParams}
            tipObj={tipObj}
            editable={editable}
            onAdd={handleAddParam}
            onDelete={handleDeleteParam}
            varChildAddable={varChildAddable}
            showFieldKey={showFieldKey}
          />
        ),
        children: [],
        ...item,
      };
    });

    // 构建树
    outParams.forEach((item) => {
      const node = map[item.id];
      if (item.parentId && map[item.parentId]) {
        map[item.parentId].children.push(node);
      } else {
        roots.push(node);
      }
    });
    const hasChildren = !!roots.find((r) => !isEmpty(r.children));
    return [roots, hasChildren];
  }, [outParams, varChildAddable, tipObjs, editable, showFieldKey]);

  useEffect(() => {
    if (
      createOutParamsByInParams &&
      outParams.filter((p) => !p.parentId).length !== tipObjs.length
    ) {
      onUpdateNode({
        ...nodeInfo,
        // 如果没有输出变量，初始化生成一个
        outParams: tipObjs.map(() => {
          const outId = basic.uuid();
          return {
            id: outId,
            dataType: "object",
            path: [outId],
          };
        }),
      });
    }
  }, [tipObjs.length]);

  return (
    <FlowCollapse
      defaultExpand={defaultExpand}
      title={
        <div style={{ fontSize: 14 }} className={styles.title}>
          {i18n.text("block.flow.node.config.output.title")}
          <When condition={hint}>
            <Tip text={hint}>
              <InfoCircleOutlined />
            </Tip>
          </When>
        </div>
      }
      suffix={suffix}
      clazzName={styles.container}
    >
      <If condition={!isEmpty(nodeInfo?.outParams) || showErrorOutput}>
        <Then>
          <div className={styles.content}>
            <When condition={showTitle}>
              <div
                className={classNames(styles.title, {
                  [styles.noChildren]: !hasChildren,
                })}
              >
                <div style={{ flex: 1 }}>
                  {i18n.text("block.flow.node.config.varName")}
                </div>
                <When condition={showFieldKey}>
                  <div style={{ width: 80 }}>
                    {i18n.text("block.flow.node.config.varValueType")}
                  </div>
                </When>
                <div style={{ width: 62 }}>
                  {i18n.text("block.flow.node.config.varType")}
                </div>
                <When condition={editable}>
                  <div style={{ width: 68 }}></div>
                </When>
              </div>
            </When>
            <Tree
              className={classNames(styles.outParams, {
                [styles.noChildren]: !hasChildren,
              })}
              showLine
              showIcon={false}
              switcherIcon={(item) => {
                return item.expanded ? (
                  <Icon size={16} type={IconType.CHEVRON_DOWN} />
                ) : (
                  <Icon size={16} type={IconType.CHEVRON_RIGHT} />
                );
              }}
              defaultExpandAll={true}
              expandedKeys={expandKeys}
              onExpand={setExpandKeys}
              blockNode
              selectable={false}
              treeData={treeData}
            />
            <When condition={showErrorOutput}>
              <ErrorOutput />
            </When>
          </div>
        </Then>
        <Else>
          <div className={styles.empty}>
            {emptyTxt || i18n.text("block.flow.node.vars.empty.hint")}
          </div>
        </Else>
      </If>
    </FlowCollapse>
  );
};

export default VarsOutputs;
