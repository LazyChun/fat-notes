import React, { useMemo } from "react";
import styles from "./NodesPanel.less";
import classNames from "classnames";
import { useSafeState } from "ahooks";
import { SearchNodesInput, NodesGroup, NodesEmpty } from "./components";
import { flow } from "utils";
import { usePluginRegistryVersion } from "hooks";
import { groupBy, keysIn } from "lodash";

interface FlowMeta {
  id: string;
  name?: string;
  description?: string;
  version?: string;
  boardId?: string;
  blockId?: string;
  blockType?: string;
  flowType?: string;
}

interface AddFlowNodeExtra {
  flowMeta: FlowMeta;
  flow: LogicFlow.Flow;
}

interface NodesPanelProps {
  triggerNode?: LogicFlow.Node;
  triggerDotId?: string;
  pos?: UI.Position;
  flowPos?: UI.Position;
  omitTypes?: string[];
  blockFlowId: string;
  // 分类排序
  categoriesSort?: string[];
  // 添加节点到流程图
  onAddNodeToFlow?: (
    type: string,
    mousePos: UI.Position,
    nodeId?: string,
    dotId?: string,
    extra?: AddFlowNodeExtra,
  ) => void;
}

// 节点类型panel
const NodesPanel = (props: NodesPanelProps) => {
  const {
    triggerNode,
    omitTypes,
    triggerDotId,
    onAddNodeToFlow,
    flowPos,
    categoriesSort,
  } = props;
  const [searchValue, setSearchValue] = useSafeState<string>();
  // 插件注册表版本：插件加载/卸载时节点面板自动刷新（插件贡献节点出现/消失）
  const pluginRegistryVersion = usePluginRegistryVersion();

  const nodeTypesGroup = useMemo(() => {
    const types = flow.getSysNodeTypes(omitTypes);
    return groupBy(types, (t) => t.category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [omitTypes, pluginRegistryVersion]);

  const categories = useMemo(() => {
    const originalCategories = keysIn(nodeTypesGroup);
    if (!categoriesSort?.length) return originalCategories;

    const sortIndexMap = new Map(
      categoriesSort.map((category, index) => [category, index]),
    );
    const originalIndexMap = new Map(
      originalCategories.map((category, index) => [category, index]),
    );

    return [...originalCategories].sort((a, b) => {
      const aSortIndex = sortIndexMap.get(a);
      const bSortIndex = sortIndexMap.get(b);

      const aInSort = aSortIndex !== undefined;
      const bInSort = bSortIndex !== undefined;

      if (aInSort && bInSort) return aSortIndex - bSortIndex;
      if (aInSort) return -1;
      if (bInSort) return 1;

      return (originalIndexMap.get(a) ?? 0) - (originalIndexMap.get(b) ?? 0);
    });
  }, [categoriesSort, nodeTypesGroup]);

  const handleAddNodeToFlow = (type: string) => {
    if (!flowPos) return;
    onAddNodeToFlow?.(type, flowPos, triggerNode?.id, triggerDotId);
  };

  return (
    <div className={classNames(styles.container)}>
      <SearchNodesInput
        searchValue={searchValue}
        onUpdateValue={(v) => setSearchValue(v)}
      />
      <NodesEmpty>
        {categories.map((category) => {
          const nodeTypes = nodeTypesGroup?.[category] || [];
          return (
            <NodesGroup
              key={category}
              category={category}
              searchValue={searchValue}
              nodeTypes={nodeTypes}
              onAddNodeToFlow={handleAddNodeToFlow}
            />
          );
        })}
      </NodesEmpty>
    </div>
  );
};

export default NodesPanel;
