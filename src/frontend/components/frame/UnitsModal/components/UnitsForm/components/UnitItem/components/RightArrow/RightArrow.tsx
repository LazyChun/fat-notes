import React from "react";
import styles from "./RightArrow.less";
import { Tip } from "components";
import { useI18n, useValidForm } from "hooks";
import { If, Else, Then, When } from "react-if";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { PlusCircleOutlined, MinusCircleOutlined } from "@ant-design/icons";
import { onAddUnit, onRemoveUnit } from "reducers/frame/unitSlice";

interface RightArrowProps {
  unit: UnitState.Unit;
  lineId: string;
  editUnits: boolean;
}

const RightArrow = (props: RightArrowProps) => {
  const { unit, lineId, editUnits } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { onRemoveAllValids } = useValidForm();
  const handleAdd = () => {
    dispatch(onAddUnit({ leftId: unit.id, category: unit.category }));
  };
  const handleRemove = async () => {
    await onRemoveAllValids();
    dispatch(
      onRemoveUnit({ unitId: unit.id, category: unit.category, lineId })
    );
  };

  return (
    <div className={styles.plaveValue}>
      <When condition={unit.type === "custom" && editUnits}>
        <div className={styles.remove} onClick={() => handleRemove()}>
          <MinusCircleOutlined />
        </div>
      </When>
      <div className={styles.rightArrow}>
        <div className={styles.line}></div>
        <div className={styles.arrow}></div>
      </div>
      <If condition={unit.type === "default" || !editUnits}>
        <Then>
          <Tip
            text={i18n.text("common.units.manage.unitPlaceover.hint", {
              placeValue: String(unit?.placeValue),
            })}
          >
            <div className={styles.value}>{unit.placeValue}</div>
          </Tip>
        </Then>
        <Else>
          <div className={styles.add} onClick={() => handleAdd()}>
            <PlusCircleOutlined />
          </div>
        </Else>
      </If>
    </div>
  );
};

export default RightArrow;
