import React, { useMemo, useEffect, useRef, useContext } from "react";
import styles from "./VarCustomPanel.less";
import { Input } from "antd";
import { useSafeState } from "ahooks";
import { VarList, VarTypeList } from "./components";
import { useI18n } from "hooks";
import { Icon } from "components";
import { IconType } from "enums";
import { FlowNodeContext, BlockContext } from "contexts";
import { useAppSelector } from "reducers/store";
import { ALARM_VAR_TYPE, getAlarmVars } from "../../../alarmVars";
import { matchPinyin } from "@/utils/pinyinMatch";
import { block } from "utils";

interface VarCustomPanelProps {
  onSelectVar: (varRef: LogicFlow.VarRef) => void;
  preNodes: LogicFlow.Node[];
  varRef?: LogicFlow.VarRef;
}

const VarCustomPanel = (props: VarCustomPanelProps) => {
  const { onSelectVar, preNodes = [], varRef } = props;
  const [searchValue, setSearchValue] = useSafeState<string>();
  const [selectedTypeId, setSelectedTypeId] = useSafeState<string>();
  const i18n = useI18n();
  const lastVarRefNodeIdRef = useRef<string>();
  const { item: currentBlock, boardId } = useContext(BlockContext);
  const { flowConf } = useContext(FlowNodeContext);
  const boards = useAppSelector((state) => state.board.boards);

  // 仅告警流程（fat-monitor 触发行为标记 flow.varContext === "alarm"）
  // 才提供“告警变量”分类
  const isAlarmFlow = flowConf?.varContext === ALARM_VAR_TYPE;

  const { typeList, varsMap } = useMemo(() => {
    const types: any[] = [];
    const vMap = new Map<string, LogicFlow.OutParam[]>();

    // Page
    types.push({
      id: "page",
      name: i18n.text("common.var.type.page"),
      type: "page",
      icon: <Icon size={14} type={IconType.WINDOW} />,
    });
    vMap.set("page", []);

    // System
    types.push({
      id: "flow",
      name: i18n.text("common.var.type.system"),
      type: "system",
      icon: <Icon size={14} type={IconType.SETTINGS_GEAR} />,
    });
    vMap.set("flow", []);

    // 联动变量。其他卡片连到当前 Flow 时填写的变量名
    const linkageVars: LogicFlow.OutParam[] = [];
    if (currentBlock && boardId) {
      const currentBoard = boards?.find((b) => b.id === boardId);
      const seen = new Set<string>();
      (currentBoard?.blocks || []).forEach((w) => {
        w.lines?.forEach((line) => {
          const link = (w.linkLines || []).find(
            (item) => item.id === line.linkLineId,
          );
          const targetId = link?.toId || line.in?.blockId;
          if (targetId !== currentBlock.id) return;
          const storedName = String(line.in?.dimension || "").trim();
          const name = block.isCustomFlowRelateVarName(storedName)
            ? storedName
            : block.suggestFlowRelateVarName(line.out?.dimension);
          if (!name || seen.has(name)) return;
          seen.add(name);
          linkageVars.push({
            id: name,
            name,
            dataType: "string",
          });
        });
      });
    }
    types.push({
      id: "linkage",
      name: i18n.text("common.var.type.linkage"),
      type: "linkage",
      icon: <Icon size={14} type={IconType.CIRCUIT_BOARD} />,
    });
    vMap.set("linkage", linkageVars);

    // Alarm（仅告警流程）
    if (isAlarmFlow) {
      types.push({
        id: ALARM_VAR_TYPE,
        name: i18n.text("common.var.type.alarm"),
        type: ALARM_VAR_TYPE,
        icon: <Icon size={14} type={IconType.BELL} />,
      });
      vMap.set(ALARM_VAR_TYPE, getAlarmVars(i18n));
    }

    // PreNodes
    preNodes.forEach((pNode) => {
      const varTypeOverride = (
        pNode as LogicFlow.Node & { __varTypeOverride?: string }
      ).__varTypeOverride;
      types.push({
        id: pNode.id,
        name: pNode.name,
        type: varTypeOverride || "flow",
        icon: <Icon size={14} type={IconType.SETTINGS_GEAR} />,
      });
      let vars = pNode.outParams || [];
      // 对于开始节点，输入变量即为输出变量
      if (pNode.type === "start") {
        vars = pNode.inParams || [];
      }
      vMap.set(pNode.id, vars);
    });

    return { typeList: types, varsMap: vMap };
  }, [preNodes, i18n.locale, currentBlock, boards, boardId, isAlarmFlow]);

  const filteredTypeList = useMemo(() => {
    if (!searchValue) return typeList;
    return typeList.filter((item) => {
      // Match type name
      if (matchPinyin(item.name, searchValue)) return true;
      // Match variables
      const vars = varsMap.get(item.id) || [];
      return vars.some((v) => matchPinyin(v.name || v.id, searchValue));
    });
  }, [typeList, varsMap, searchValue]);

  useEffect(() => {
    if (!varRef?.nodeId) return;
    if (lastVarRefNodeIdRef.current === varRef.nodeId) return;
    if (!typeList.find((t) => t.id === varRef.nodeId)) return;
    lastVarRefNodeIdRef.current = varRef.nodeId;
    setSelectedTypeId(varRef.nodeId);
  }, [setSelectedTypeId, typeList, varRef?.nodeId]);

  useEffect(() => {
    if (filteredTypeList.length > 0) {
      if (searchValue) {
        setSelectedTypeId(filteredTypeList[0].id);
        return;
      }

      const isSelectedValid = selectedTypeId
        ? filteredTypeList.some((t) => t.id === selectedTypeId)
        : false;
      if (isSelectedValid) return;

      const preferredId =
        varRef?.nodeId && filteredTypeList.some((t) => t.id === varRef.nodeId)
          ? varRef.nodeId
          : filteredTypeList[0].id;
      setSelectedTypeId(preferredId);
    } else {
      setSelectedTypeId(undefined);
    }
  }, [
    filteredTypeList,
    searchValue,
    selectedTypeId,
    setSelectedTypeId,
    varRef?.nodeId,
  ]);

  const selectedType = typeList.find((t) => t.id === selectedTypeId);
  const currentVars = selectedTypeId ? varsMap.get(selectedTypeId) : [];
  const isCategoryMatch =
    selectedType && searchValue
      ? matchPinyin(selectedType.name, searchValue)
      : false;

  return (
    <div className={styles.container}>
      <Input
        className={styles.search}
        value={searchValue}
        placeholder={i18n.text(
          "block.flow.node.config.varRef.search.placeholder",
        )}
        size={"small"}
        suffix={<Icon size={14} type={IconType.SEARCH} />}
        onChange={(e) => setSearchValue(e.target.value)}
      />
      <div className={styles.content}>
        <VarTypeList
          typeList={filteredTypeList}
          selectedTypeId={selectedTypeId}
          onSelect={setSelectedTypeId}
          searchValue={searchValue}
        />
        <VarList
          onSelectVar={onSelectVar}
          varList={currentVars}
          searchValue={searchValue}
          nodeId={selectedTypeId}
          varType={selectedType?.type}
          isCategoryMatch={isCategoryMatch}
          selectedVarId={
            varRef && varRef.nodeId === selectedTypeId
              ? varRef.paramId
              : undefined
          }
        />
      </div>
    </div>
  );
};

export default VarCustomPanel;
