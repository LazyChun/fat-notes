import React, { useEffect, useMemo } from "react";
import styles from "./DsColsUpdate.less";
import { FlowCollapse } from "../";
import { useI18n, useDbs, useFlowNode } from "hooks";
import { DsColUpdate, AddDsColBtn } from "./components";
import { If, Else, Then } from "react-if";
import { isEmpty } from "lodash";
import { Empty } from "antd";
import { basic } from "utils";

interface UpdateNode extends LogicFlow.DsBasicNode {
  colsUpdate: LogicFlow.DsColUpdate[];
}

interface DsColsUpdateProps {
  node: UpdateNode;
  vars: LogicFlow.VarItem[];
}

const DsColsUpdate = (props: DsColsUpdateProps) => {
  const { node, vars } = props;
  const i18n = useI18n();
  const { dsItems, dbItems } = useDbs();
  const { onUpdateNode } = useFlowNode<UpdateNode>();
  const [dsCols, dbCols] = useMemo(() => {
    const dsItem = dsItems.find((item) => item.id === node.dsId);
    const dbItem = dbItems.find((item) => item.id === dsItem?.dbId);
    const dsTable = dsItem?.tables?.find((t) => t.id === node.dsTableId);
    const dbTable = dbItem?.tables?.find((t) => t.id === dsTable?.dbTableId);
    const dbCols = dbTable?.columns || [];
    const dsCols =
      dsTable?.columns?.filter((col) => col.name?.toLowerCase() !== "id") || [];
    return [dsCols, dbCols];
  }, [node, dsItems]);
  // 更新updateCol
  const handleUpdateCol = (newCol: LogicFlow.DsColUpdate) => {
    const newColsUpdate = (node.colsUpdate || []).map((item) => {
      if (item.id === newCol.id) {
        return newCol;
      }
      return item;
    });
    onUpdateNode({ ...node, colsUpdate: newColsUpdate });
  };
  // 删除updateCol
  const handleDeleteCol = (colId: string) => {
    const newColsUpdate = (node.colsUpdate || []).filter(
      (item) => item.id !== colId
    );
    onUpdateNode({ ...node, colsUpdate: newColsUpdate });
  };
  // 添加新的updateCol
  const handleAddCol = (newCol: LogicFlow.DsColUpdate) => {
    const newColsUpdate = [...(node.colsUpdate || []), newCol];
    onUpdateNode({ ...node, colsUpdate: newColsUpdate });
  };
  // 获取已使用的列ID
  const usedColIds = useMemo(() => {
    return (node.colsUpdate || []).map((item) => item.dsColId);
  }, [node.colsUpdate]);

  useEffect(() => {
    if (isEmpty(node.colsUpdate)) {
      const requiredCols = dsCols.filter((col) => {
        const dbCol = dbCols.find((c) => c.id === col.dbColumnId);
        return dbCol && dbCol.required;
      });
      onUpdateNode({
        ...node,
        colsUpdate: requiredCols.map((col) => {
          return { id: basic.uuid(), dsColId: col.id };
        }),
      });
    }
  }, [dsCols, node.colsUpdate, dbCols]);

  return (
    <FlowCollapse
      title={i18n.text("block.flow.node.ds.selectCols")}
      suffix={
        <AddDsColBtn
          dsCols={dsCols}
          dbCols={dbCols}
          usedColIds={usedColIds}
          onAddCol={handleAddCol}
        />
      }
    >
      <If condition={!isEmpty(node.colsUpdate)}>
        <Then>
          <div className={styles.container}>
            <div className={styles.header}>
              <div className={styles.varName}>
                {i18n.text("block.flow.node.config.varName")}
              </div>
              <div className={styles.varValue}>
                {i18n.text("block.flow.node.config.varValue")}
              </div>
            </div>
            <div className={styles.colList}>
              {node.colsUpdate?.map((item) => {
                return (
                  <DsColUpdate
                    key={item.id}
                    dsCols={dsCols}
                    dbCols={dbCols}
                    vars={vars}
                    dsColUpdate={item}
                    onColUpdate={handleUpdateCol}
                    onDelete={handleDeleteCol}
                  />
                );
              })}
            </div>
          </div>
        </Then>
        <Else>
          <Empty
            description={i18n.text("block.flow.node.ds.selectCols.empty")}
          />
        </Else>
      </If>
    </FlowCollapse>
  );
};

export default DsColsUpdate;
