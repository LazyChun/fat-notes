import React, { useMemo } from "react";
import styles from "./NodesGroup.less";
import { useI18n } from "hooks";
import { HighLightText } from "components";
import { isEmpty } from "lodash";
import { NodeTypeItem } from "./components";
import classNames from "classnames";

interface NodesGroupProps {
  searchValue?: string;
  category: string;
  nodeTypes: Block.FlowTypeItem[];
  // 添加节点到流程图
  onAddNodeToFlow?: (type: string) => void;
}

const NodesGroup = (props: NodesGroupProps) => {
  const { category, searchValue, nodeTypes, onAddNodeToFlow } = props;
  const i18n = useI18n();
  const [matched, categoryName, fTypes] = useMemo(() => {
    let matched = true;
    const categoryName = i18n.text("block.flow.node.category." + category);
    const filterTypes = nodeTypes.filter((t) => {
      const typeName = i18n.text(`block.flow.node.${t.type}.defaultName`);
      return (
        typeName.toLowerCase().indexOf(
          String(searchValue || "")
            .trim()
            .toLowerCase()
        ) >= 0
      );
    });
    const categoryMatched =
      categoryName.toLowerCase().indexOf(
        String(searchValue || "")
          .trim()
          .toLowerCase()
      ) >= 0;

    if (isEmpty(filterTypes) && categoryMatched) {
      return [matched, categoryName, nodeTypes];
    }
    if (isEmpty(filterTypes) && !categoryMatched) {
      matched = false;
    }
    return [matched, categoryName, filterTypes];
  }, [searchValue, nodeTypes, i18n.locale]);
  return matched ? (
    <div className={classNames(styles.container, "nodes_group")}>
      <div className={styles.title}>
        <HighLightText searchText={searchValue}>{categoryName}</HighLightText>
      </div>
      <div className={styles.content}>
        {fTypes.map((item) => {
          return (
            <NodeTypeItem
              key={item.id}
              searchValue={searchValue}
              nodeType={item}
              onAddNodeToFlow={(type) => onAddNodeToFlow(type)}
            />
          );
        })}
      </div>
    </div>
  ) : null;
};

export default NodesGroup;
