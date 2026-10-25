/*
 * @Author: lazychun
 * @Date: 2026-09-14 22:57:56
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 23:39:58
 */
import { BlockType } from "enums";
import { cloneDeep, get, omit } from "lodash";
import { ReactNode } from "react";
import { tree, block } from "utils";
import { matchPinyin } from "./pinyinMatch";
import { getBlockType } from "@/pluginSdk/registry";
import { getCodeBlockOutKeys } from "./codeReturn";
import { TERMINAL_OUT_KEYS } from "./terminalCommand";

// 将事件转换为tree结构
const actionsToTreeNode = (actions: Block.Action[]) => {
  const aList = cloneDeep(actions);
  const actionNodes: BlockAction.ActionTreeNode[] = tree.listToTree(aList);
  return actionNodes;
};

// 将actionTreeNode转换为actions
const treeNodeToActions = (actionNodes: BlockAction.ActionTreeNode[]) => {
  const actionList: Block.Action[] = tree.treeToList(actionNodes);
  return actionList.map((item) => {
    return omit(item, "children");
  });
};

// 转换为数结构的action
const toTreeData = (
  nodes: BlockAction.ActionTreeNode[],
  searchValue: string,
  renderTitle: (node: BlockAction.ActionTreeNode) => ReactNode,
) => {
  const titleNodes = tree.traverseTree<BlockAction.ActionTreeNode>(
    nodes,
    (node: BlockAction.ActionTreeNode) => {
      node.title = renderTitle(node);
    },
  );
  return tree.filterTreeNode<BlockAction.ActionTreeNode>(titleNodes, (node) => {
    const actionName = get(node, "name") || "";
    return matchPinyin(String(actionName), searchValue || "");
  });
};

const getActionIdsByBlockType = (type: string) => {
  let ids: string[] = [];
  // 有联动的卡片。折线图对应 fat-notes 的趋势图。通用过滤器走过滤事件，不走联动
  if (
    [
      BlockType.line,
      BlockType.button,
      BlockType.input,
      BlockType.select,
      BlockType.mulitSelect,
      BlockType.radio,
      BlockType.checkbox,
      BlockType.switch,
      BlockType.slider,
      BlockType.rate,
      BlockType.code,
      BlockType.terminal,
      BlockType.clock,
    ].find((item) => item.valueOf() === type) ||
    block.isFlowBlock(type)
  ) {
    ids.push("relate");
  }
  // 有下钻的卡片
  if ([BlockType.line].find((item) => item.valueOf() === type)) {
    ids.push("drill");
  }
  // 有更新的卡片
  if ([BlockType.line].find((item) => item.valueOf() === type)) {
    ids.push("update");
  }
  // 有过滤的卡片。通用过滤器把过滤项送到其他卡片；时间过滤器只把时间送给选中的卡片；折线图保留原有过滤事件。变量不走事件，仪表盘里直接写 $变量名
  if (
    [BlockType.line, BlockType.filter, BlockType.timeFilter].find(
      (item) => item.valueOf() === type,
    )
  ) {
    ids.push("filter");
  }
  // 有删除数据的卡片
  if ([BlockType.table].find((item) => item.valueOf() === type)) {
    ids.push("delete");
  }
  if (
    [BlockType.line, BlockType.button, BlockType.clock].find(
      (item) => item.valueOf() === type,
    )
  ) {
    ids.push("linkTo");
  }
  // 有切换场景页面的卡片 点击行/数据点/按钮后切换到场景的其他页面
  if (
    [
      BlockType.table,
      BlockType.button,
      BlockType.line,
      BlockType.pie,
      BlockType.radar,
      BlockType.candlestick,
      BlockType.clock,
    ].find((item) => item.valueOf() === type)
  ) {
    ids.push("switchScene");
  }
  return ids;
};

// 事件编辑器里这张卡片可选的事件类型。内置类型在前，插件注册的接在后面，顺序和下拉一致。
const getSupportedActionIds = (type?: string) => {
  if (!type) {
    return [];
  }
  const builtin = getActionIdsByBlockType(type);
  const registered = getBlockType(type)?.actionIds || [];
  return Array.from(new Set([...builtin, ...registered]));
};

// 卡片能不能配置事件。内置类型看事件类型列表，插件卡片看注册的 actionIds。
// 功能卡片等没有可配置事件的类型，卡片菜单不显示「事件」
const supportsActions = (type?: string) => {
  return getSupportedActionIds(type).length > 0;
};

// 判断有没有子事件能使用
const hasChildrenEnable = (actionId: string, actions: Block.Action[]) => {
  const children = actions.filter((a) => a.parentId === actionId) || [];
  if (children.find((c) => c.enable)) {
    return true;
  }
  for (const c in children) {
    if (hasChildrenEnable(c, actions)) {
      return true;
    }
  }
  return false;
};

// 获取触发类卡片联动输出维度
const getTriggerBlockOutDimensions = (
  blockType: string,
  blockItem?: Pick<Block.Item, "options">,
): string[] => {
  if (blockType === BlockType.code) {
    return getCodeBlockOutKeys(blockItem);
  }
  if (blockType === BlockType.terminal) {
    return [...TERMINAL_OUT_KEYS];
  }
  if (blockType === BlockType.filter) {
    const fields = blockItem?.options?.filter?.fields || [];
    return fields.map((field) => field.id).concat(["triggerDate"]);
  }
  if (blockType === BlockType.timeFilter) {
    return ["triggerDate"];
  }
  if (blockType === BlockType.clock) {
    return ["triggerDate", "tickIndex", "payload", "schedule"];
  }
  if (blockType === BlockType.variable) {
    const items = blockItem?.options?.variable?.items || [];
    return items.map((item) => item.id).concat(["triggerDate"]);
  }
  if (block.isTriggerBlock(blockType)) {
    const dims: string[] = [];
    if (blockType === BlockType.button) {
      // 按钮文本
      dims.push("text");
      // 按钮变量名
      dims.push("varName");
    } else if (blockType === BlockType.input) {
      // 输入值
      dims.push("value");
      // 输入框变量名
      dims.push("varName");
    } else if (blockType === BlockType.select) {
      // 选中值
      dims.push("value");
      // 选择框变量名
      dims.push("varName");
    } else if (blockType === BlockType.mulitSelect) {
      // 选中值
      dims.push("values");
      // 多选框变量名
      dims.push("varName");
    } else if (blockType === BlockType.radio) {
      // 选中值
      dims.push("value");
      // 单选变量名
      dims.push("varName");
    } else if (blockType === BlockType.checkbox) {
      // 选中值
      dims.push("values");
      // 多选变量名
      dims.push("varName");
    } else if (blockType === BlockType.switch) {
      // 选中状态
      dims.push("value");
      // 开关变量名
      dims.push("varName");
    } else if (blockType === BlockType.slider) {
      // 当前值
      dims.push("value");
      // 滑动条变量名
      dims.push("varName");
    } else if (blockType === BlockType.rate) {
      // 评分值
      dims.push("value");
      // 评分变量名
      dims.push("varName");
    }
    // 触发时间
    dims.push("triggerDate");
    return dims;
  }
  return [];
};

export default {
  actionsToTreeNode,
  treeNodeToActions,
  toTreeData,
  getActionIdsByBlockType,
  getSupportedActionIds,
  supportsActions,
  hasChildrenEnable,
  getTriggerBlockOutDimensions,
};
