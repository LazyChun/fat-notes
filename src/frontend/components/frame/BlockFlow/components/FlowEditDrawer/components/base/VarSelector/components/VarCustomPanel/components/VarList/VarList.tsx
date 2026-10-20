import React, { useMemo, useEffect } from "react";
import styles from "./VarList.less";
import { Tree, Empty } from "antd";
import { DataNode } from "antd/lib/tree";
import { useSafeState } from "ahooks";
import { HighLightText, Icon } from "components";
import { IconType } from "enums";
import { matchPinyin } from "@/utils/pinyinMatch";

interface VarListProps {
  varList: LogicFlow.OutParam[];
  onSelectVar: (varRef: LogicFlow.VarRef) => void;
  searchValue?: string;
  nodeId?: string;
  varType?: string;
  isCategoryMatch?: boolean;
  selectedVarId?: string;
}

interface VarDataNode extends DataNode {
  data: LogicFlow.OutParam;
  children?: VarDataNode[];
}

const VarList = (props: VarListProps) => {
  const {
    varList = [],
    onSelectVar,
    searchValue,
    nodeId,
    varType,
    isCategoryMatch,
    selectedVarId,
  } = props;
  const [expandedKeys, setExpandedKeys] = useSafeState<string[]>([]);
  const [autoExpandParent, setAutoExpandParent] = useSafeState<boolean>(true);

  const { treeData, matchKeys } = useMemo(() => {
    // If the category itself matches, we treat it as if there's no search filter for items
    // so they are all displayed.
    // However, we still might want to highlight if they coincidentally match?
    // The requirement says: "if search by category... show variable list".
    // If I search "Page", I want to see all vars in Page.
    // If I search "var1", I want to see only "var1" in Page (or wherever).

    // So if isCategoryMatch is true, we effectively disable filtering but keep highlighting?
    // Or just disable filtering.

    const shouldFilter = searchValue && !isCategoryMatch;

    const map = new Map<string, any>();
    varList.forEach((item) => {
      map.set(item.id, { ...item, children: [] });
    });

    const roots: any[] = [];
    varList.forEach((item) => {
      if (item.parentId && map.has(item.parentId)) {
        map.get(item.parentId).children.push(map.get(item.id));
      } else {
        roots.push(map.get(item.id));
      }
    });

    const keysToExpand: string[] = [];

    const convertToDataNodes = (nodes: any[]): VarDataNode[] => {
      return nodes.map((node) => ({
        key: node.id,
        title: node.name || node.id,
        children: convertToDataNodes(node.children || []),
        data: node,
      }));
    };

    const processNode = (node: any): VarDataNode | null => {
      const title = node.name || node.id || "";
      const isMatch = searchValue ? matchPinyin(title, searchValue) : false;

      let childrenNodes: VarDataNode[] = [];
      if (node.children) {
        if (isMatch) {
          childrenNodes = convertToDataNodes(node.children);
        } else {
          childrenNodes = node.children
            .map(processNode)
            .filter((n: any) => n !== null) as VarDataNode[];
        }
      }

      if (shouldFilter && !isMatch && childrenNodes.length === 0) {
        return null;
      }

      if (childrenNodes.length > 0 || isMatch) {
        keysToExpand.push(node.id);
      }

      const displayTitle = (
        <HighLightText searchText={searchValue} highLightColor={"#f50"}>
          {title}
        </HighLightText>
      );

      return {
        key: node.id,
        title: displayTitle,
        children: childrenNodes,
        data: node,
      };
    };

    const data = roots
      .map(processNode)
      .filter((n) => n !== null) as VarDataNode[];
    return { treeData: data, matchKeys: keysToExpand };
  }, [varList, searchValue, isCategoryMatch]);

  useEffect(() => {
    if (searchValue) {
      setExpandedKeys(matchKeys);
      setAutoExpandParent(true);
    } else if (selectedVarId) {
      const item = varList.find((v) => v.id === selectedVarId);
      if (item && item.parentId) {
        setExpandedKeys((prev) => {
          if (!prev.includes(item.parentId!)) {
            return [...prev, item.parentId!];
          }
          return prev;
        });
        setAutoExpandParent(true);
      }
    } else {
      setExpandedKeys([]);
    }
  }, [matchKeys, searchValue, selectedVarId, varList]);

  const onExpand = (keys: any[]) => {
    setExpandedKeys(keys);
    setAutoExpandParent(false);
  };

  const onSelect = (keys: any[], info: any) => {
    if (keys.length > 0) {
      const { data } = info.node;
      onSelectVar({
        paramId: data.id,
        nodeId: nodeId,
        varType: varType || "flow",
      });
    }
  };

  return (
    <div className={styles.container}>
      {treeData.length > 0 ? (
        <Tree
          treeData={treeData}
          expandedKeys={expandedKeys}
          autoExpandParent={autoExpandParent}
          onExpand={onExpand}
          onSelect={onSelect}
          selectedKeys={selectedVarId ? [selectedVarId] : []}
          blockNode
          className={styles.tree}
          switcherIcon={(item) => {
            return item.expanded ? (
              <Icon size={16} type={IconType.CHEVRON_DOWN} />
            ) : (
              <Icon size={16} type={IconType.CHEVRON_RIGHT} />
            );
          }}
        />
      ) : (
        <div style={{ textAlign: "center", color: "#ccc", marginTop: 20 }}>
          <Empty />
        </div>
      )}
    </div>
  );
};

export default VarList;
