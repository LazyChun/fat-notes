import React from "react";
import classNames from "classnames";
import styles from "./ColActions.less";
import { Tip } from "components";
import { useI18n } from "hooks";
import { PlusOutlined, EditOutlined } from "@ant-design/icons";
import { ColsSettings } from "./components";

interface ColActionsProps {
  onAdd?: () => void;
  dsTable: Db.DbsTable;
  dsInfo: Db.DbSourceItem;
}

const ColActions = (props: ColActionsProps) => {
  const { onAdd, dsInfo, dsTable } = props;
  const i18n = useI18n();
  return dsTable.privateDbTable ? (
    <div onClick={() => onAdd?.()} className={classNames(styles.container)}>
      <Tip text={i18n.text("block.dbSource.addCol")}>
        <PlusOutlined size={12} className={styles.icon} />
      </Tip>
    </div>
  ) : (
    <div onClick={() => onAdd?.()} className={classNames(styles.container)}>
      <ColsSettings dsInfo={dsInfo} dsTable={dsTable}>
        <Tip text={i18n.text("block.dbSource.editCols")}>
          <EditOutlined size={12} className={styles.icon} />
        </Tip>
      </ColsSettings>
    </div>
  );
};

export default ColActions;
