import React from "react";
import styles from "./TableCol.less";
import classNames from "classnames";
import { FatForm } from "components";
import {
  ColDisplayType,
  ColTitle,
  ColWidth,
  ColDisplayValues,
} from "./components";
import { useSafeState } from "ahooks";
import { When } from "react-if";

interface TableColProps {
  col: BlockOptions.TableCol;
  onUpdateCol: (key: string, value: string | number) => void;
}

// 列表设置
const TableCol = (props: TableColProps) => {
  const { col, onUpdateCol } = props;
  const [expand, setExpand] = useSafeState(false);
  return (
    <div className={classNames(styles.container)}>
      <ColTitle onExpand={setExpand} expand={expand} col={col} />
      <When condition={expand}>
        <FatForm>
          <ColWidth col={col} onUpdateCol={onUpdateCol} />
          <ColDisplayType col={col} onUpdateCol={onUpdateCol} />
          <ColDisplayValues col={col} onUpdateCol={onUpdateCol} />
        </FatForm>
      </When>
    </div>
  );
};

export default TableCol;
