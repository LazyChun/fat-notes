import React, { useMemo } from "react";
import { BlockFrame } from "../";
import styles from "./Table.less";
import classNames from "classnames";
import { BlockActions, ChartEmpty, EllipsisText } from "components";
import { basic, chart } from "utils";
import { useQuery, useUnit, useI18n, useBlockAction } from "hooks";
import AutoSizer from "react-virtualized-auto-sizer";
import { useSize } from "ahooks";
import { Table, TableColumnType } from "antd";

interface FTableProps {
  item: Block.Item;
  inConfig?: boolean;
}

interface _FTableProps extends FTableProps {
  height: number;
}

const _FTable = (props: _FTableProps) => {
  const { item, inConfig, height } = props;
  const table = item.options?.table;
  const { convertUnitStr } = useUnit({ unitSplit: "" });
  const { actionState, onShowActions } = useBlockAction({});
  const { loading, mergeFrames, empty } = useQuery({
    bConfig: item,
    loadImmediately: true,
  });
  const { rows, cols } = useMemo(() => {
    return chart.toTableRows(mergeFrames, item);
  }, [mergeFrames, item]);

  const tableCols: TableColumnType<Draw.TableRow>[] = useMemo(() => {
    return cols.map((col) => {
      const width = col.colType === "time" ? 160 : undefined;
      return {
        key: col.id,
        title: <EllipsisText>{col.name}</EllipsisText>,
        dataIndex: col.id,
        width,
        render: (value) => {
          if (col.colType === "metric") {
            const displayValue = convertUnitStr(value, col.unit, {
              enUnit: col.enUnit,
              valueConversion: col.valueConversion,
              precision: col.precision,
              autoCarryOverOfUnits: col.autoCarryOverOfUnits,
            });
            return displayValue;
          }
          return value;
        },
      };
    });
  }, [cols, table]);

  const tableId = useMemo(() => {
    return "table_" + basic.uuid();
  }, []);

  const contentSize = useSize(document.getElementById(tableId));

  const scrollY = useMemo(() => {
    const contentScrollHeight = contentSize?.height || 0;
    const availableHeight = height - 40 - 40;
    if (contentScrollHeight > availableHeight && !empty) {
      return availableHeight;
    }
    return undefined;
  }, [height, contentSize, empty]);

  const handleClickRow = (
    record: Draw.TableRow,
    _index: number,
    e: React.MouseEvent
  ) => {
    if (!inConfig) {
      e.stopPropagation();
      e.preventDefault();
      const dimCols = cols.filter((item) => item.colType === "dimension");
      const dims = dimCols.map((dCol) => {
        return { ...dCol.dimensionInfo, value: String(record[dCol.id]) };
      });
      onShowActions({
        posX: e.pageX,
        posY: e.pageY,
        serieId: record["key"],
        mValue: -1,
        dValue: "",
        xValue: 0,
        mUnit: "",
        dimensions: dims,
      });
    }
  };

  return (
    <ChartEmpty empty={empty} loading={loading}>
      <Table<Draw.TableRow>
        id={tableId}
        size={"small"}
        className={styles.tableContent}
        columns={tableCols}
        onRow={(record, index) => {
          return { onClick: (e) => handleClickRow(record, index, e) };
        }}
        dataSource={rows}
        scroll={{
          y: scrollY,
          x: "max-content",
        }}
      />
    </ChartEmpty>
  );
};

// 列表组件
const FTable = (props: FTableProps) => {
  const { item, inConfig } = props;
  const chartId = useMemo(() => {
    return "table_" + basic.uuid();
  }, []);
  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockActions bConfig={item} inConfig={inConfig} chartId={chartId}>
          <AutoSizer
            disableWidth={false}
            disableHeight={false}
            className={classNames(styles.autoSizer)}
          >
            {({ height }) => {
              return <_FTable {...props} height={height} />;
            }}
          </AutoSizer>
        </BlockActions>
      </div>
    </BlockFrame>
  );
};

export default FTable;
