import React, { useMemo } from "react";
import styles from "./DsQueryCol.less";
import { Icon } from "components";
import { IconType } from "enums";
import { Space, Tag } from "antd";
import { When } from "react-if";

interface DsQueryColProps {
  dsCols: Db.DbsColumn[];
  dbCols: Db.DbColumn[];
  queryCol: LogicFlow.DsQueryCol;
  onDelete: (id: string) => void;
}

const DsQueryCol = (props: DsQueryColProps) => {
  const { dsCols, queryCol, dbCols, onDelete } = props;
  const [col, dbCol] = useMemo(() => {
    const dsCol = dsCols?.find((c) => c.id === queryCol.dsColId);
    const dbCol = dbCols?.find((c) => c.id === dsCol?.dbColumnId);
    return [dsCol, dbCol];
  }, [dsCols, queryCol, dbCols]);
  return (
    <div className={styles.container}>
      <Space>
        <div className={styles.name}>{col?.name || "--"}</div>
        <When condition={!!dbCol}>
          <Tag>{dbCol?.dataType}</Tag>
        </When>
      </Space>
      <Icon
        size={16}
        type={IconType.REMOVE}
        button
        onClick={() => onDelete(queryCol.id)}
      />
    </div>
  );
};

export default DsQueryCol;
