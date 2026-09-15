import React, { ReactNode } from "react";
import styles from "./VarTypeList.less";
import classNames from "classnames";
import { HighLightText } from "components";

interface TypeItem {
  id: string;
  name: string;
  icon: ReactNode;
  type: string;
}

interface VarTypeListProps {
  typeList: TypeItem[];
  selectedTypeId?: string;
  onSelect: (id: string) => void;
  searchValue?: string;
}

const VarTypeList = (props: VarTypeListProps) => {
  const { typeList, selectedTypeId, onSelect, searchValue } = props;

  return (
    <div className={styles.container}>
      {typeList.map((item) => (
        <div
          key={item.id}
          className={classNames(styles.item, {
            [styles.selected]: item.id === selectedTypeId,
          })}
          onClick={() => onSelect(item.id)}
          title={item.name}
        >
          <div className={styles.icon}>{item.icon}</div>
          <div className={styles.name}>
            <HighLightText searchText={searchValue}>{item.name}</HighLightText>
          </div>
        </div>
      ))}
    </div>
  );
};

export default VarTypeList;
