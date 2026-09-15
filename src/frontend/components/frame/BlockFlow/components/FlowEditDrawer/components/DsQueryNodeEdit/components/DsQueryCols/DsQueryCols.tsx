import React, { useMemo } from "react";
import styles from "./DsQueryCols.less";
import { useI18n, useDbs, useFlowNode } from "hooks";
import { FlowCollapse } from "../../../base";
import { DsQueryCol, AddColBtn } from "./components";
import { basic } from "utils";
import { Empty } from "antd";
import { Else, If, Then } from "react-if";
import { isEmpty } from "lodash";

interface DsQueryColsProps {
  node: LogicFlow.DsQueryNode;
}

const DsQueryCols = (props: DsQueryColsProps) => {
  const { node } = props;
  const queryCols = node.queryCols || [];
  const i18n = useI18n();
  const { dsItems, getDbItemByDsItemId } = useDbs();
  const { onUpdateNode } = useFlowNode<LogicFlow.DsQueryNode>();
  const [dsCols, dbCols] = useMemo(() => {
    const dsItem = dsItems.find((item) => item.id === node.dsId);
    const dbItem = getDbItemByDsItemId(node.dsId);
    const dsTable = dsItem?.tables?.find((t) => t.id === node.dsTableId);
    const dbTable = dbItem?.tables?.find((t) => t.id === dsTable?.dbTableId);
    const dsCols = dsTable?.columns || [];
    const dbCols = dbTable?.columns || [];
    return [dsCols, dbCols];
  }, [node.dsId, node.dsTableId, dsItems]);

  // Add column
  const handleAddCol = (dsColId: string) => {
    const newQueryCol: LogicFlow.DsQueryCol = {
      id: basic.uuid(),
      dsColId,
    };
    const newQueryCols = [...queryCols, newQueryCol];
    onUpdateNode({ ...node, queryCols: newQueryCols });
  };

  // Delete column
  const handleDeleteCol = (colId: string) => {
    const newQueryCols = queryCols.filter((c) => c.id !== colId);
    onUpdateNode({ ...node, queryCols: newQueryCols });
  };

  // Filter available columns (not already in queryCols)
  const availableCols = useMemo(() => {
    const usedColIds = queryCols.map((c) => c.dsColId);
    return dsCols.filter((col) => !usedColIds.includes(col.id));
  }, [dsCols, queryCols]);
  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.dsQuery.queryCol")}
      suffix={
        availableCols.length > 0 ? (
          <AddColBtn dsCols={availableCols} onAddCol={handleAddCol} />
        ) : null
      }
    >
      <div className={styles.container}>
        <If condition={!isEmpty(queryCols)}>
          <Then>
            {queryCols.map((queryCol) => {
              return (
                <DsQueryCol
                  key={queryCol.id}
                  dbCols={dbCols}
                  dsCols={dsCols}
                  queryCol={queryCol}
                  onDelete={handleDeleteCol}
                />
              );
            })}
          </Then>
          <Else>
            <Empty
              description={i18n.text("block.flow.node.dsQuery.queryCol.empty")}
            />
          </Else>
        </If>
      </div>
    </FlowCollapse>
  );
};

export default DsQueryCols;
