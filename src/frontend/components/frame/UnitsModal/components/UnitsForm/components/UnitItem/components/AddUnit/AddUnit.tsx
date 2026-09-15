import React from "react";
import styles from "./AddUnit.less";
import { Tip, IconButton } from "components";
import { useI18n } from "hooks";
import { PlusCircleOutlined } from "@ant-design/icons";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onAddUnit } from "reducers/frame/unitSlice";

interface AddUnitProps {
  unit: UnitState.Unit;
  lineId: string;
}

const AddUnit = (props: AddUnitProps) => {
  const { unit, lineId } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const handleAdd = () => {
    dispatch(onAddUnit({ leftId: unit.id, category: unit.category, lineId }));
  };
  return (
    <div className={styles.addButton}>
      <Tip text={i18n.text("common.units.manage.unitAdd")}>
        <IconButton onClick={() => handleAdd()} size={24} type={"icon"}>
          <PlusCircleOutlined size={20} />
        </IconButton>
      </Tip>
    </div>
  );
};

export default AddUnit;
