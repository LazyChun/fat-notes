import React from "react";
import styles from "./TableCols.less";
import { useI18n } from "hooks";
import { DisplayCollapse, DisplayHighLight } from "../../../Common";
import { AddCustomCol, TableCol } from "./components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { basic } from "utils";

// 列设置
const TableCols = () => {
  const i18n = useI18n();
  const tableCols = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.table?.tableCols
  );
  const dispatch = useAppDispatch();
  const handleUpdateCol = (
    colId: string,
    key: string,
    value: string | number
  ) => {
    const newCols = tableCols.map((item) => {
      if (item.id === colId) {
        return { ...item, [key]: value };
      }
      return item;
    });
    dispatch(
      onUpdateEditBlock({ key: "options.table.tableCols", value: newCols })
    );
  };

  // 添加TableCol
  const handleAdd = () => {
    const newCol: BlockOptions.TableCol = {
      id: basic.uuid(),
      colName: "",
      type: "custom",
      align: "left",
      displayType: "btnButton",
      displayValues: [],
      sortable: true,
    };
    const newCols = [...tableCols, newCol];
    dispatch(
      onUpdateEditBlock({ key: "options.table.tableCols", value: newCols })
    );
  };

  return (
    <DisplayCollapse
      title={i18n.text("block.table.display.cols.title")}
      defaultExpand={false}
    >
      <div className={styles.container}>
        {tableCols?.map((col) => {
          return (
            <TableCol
              key={col.id}
              col={col}
              onUpdateCol={(key, value) => handleUpdateCol(col.id, key, value)}
            />
          );
        })}
        <AddCustomCol onAddCol={handleAdd} />
      </div>
    </DisplayCollapse>
  );
};

export default TableCols;
