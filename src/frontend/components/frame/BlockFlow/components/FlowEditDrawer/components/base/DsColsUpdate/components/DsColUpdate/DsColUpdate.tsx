import React, { useMemo } from "react";
import styles from "./DsColUpdate.less";
import { EasyVarInput, Icon } from "components";
import { useI18n } from "hooks";
import { IconType } from "enums";
import { Space, Tag } from "antd";
import { When } from "react-if";

interface DsColUpdateProps {
  dsColUpdate: LogicFlow.DsColUpdate;
  vars: LogicFlow.VarItem[];
  dsCols: Db.DbsColumn[];
  dbCols: Db.DbColumn[];
  onColUpdate: (newCol: LogicFlow.DsColUpdate) => void;
  onDelete: (colId: string) => void;
}

const DsColUpdate = (props: DsColUpdateProps) => {
  const { dsColUpdate, vars, dsCols, dbCols, onColUpdate, onDelete } = props;
  const i18n = useI18n();
  const [name, dataType, isRequired] = useMemo(() => {
    const dsCol = dsCols.find((c) => c.id === dsColUpdate.dsColId);
    const dbCol = dbCols.find((c) => c.id === dsCol?.dbColumnId);
    return [dsCol?.name || "--", dbCol?.dataType, dbCol?.required];
  }, [dsCols, dsColUpdate.dsColId, dbCols]);
  // 更新列值
  const handleChangeValue = (e: React.ChangeEvent<HTMLInputElement>) => {
    onColUpdate({ ...dsColUpdate, value: e.target.value });
  };
  // 删除列
  const handleDelete = () => {
    if (!isRequired) {
      onDelete(dsColUpdate.id);
    }
  };
  return (
    <div className={styles.container}>
      <div className={styles.dsName}>
        <Space>
          {name}
          <When condition={!!dataType}>
            <Tag>{dataType}</Tag>
          </When>
        </Space>
      </div>
      <div className={styles.value}>
        <EasyVarInput
          placeholder={i18n.text("block.flow.node.ds.dsColUpdate.placeholder")}
          vars={vars}
          size="small"
          style={{ flex: 1 }}
          value={dsColUpdate.value}
          onChange={handleChangeValue}
        />
        <Icon
          button
          disabled={isRequired}
          size={16}
          type={IconType.REMOVE}
          onClick={handleDelete}
        />
      </div>
    </div>
  );
};

export default DsColUpdate;
