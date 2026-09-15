import React from "react";
import { UnitItem } from "../";
import styles from "./UnitLine.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { When } from "react-if";
import { head } from "lodash";
import { useI18n, useValidForm } from "hooks";
import { useAppDispatch } from "reducers/store";
import { onRemoveUnitLine } from "reducers/frame/unitSlice";
import { UnitCategory } from "./components";

interface UnitLineProps {
  line: UnitState.UnitLine;
  lineIndex: number;
  editUnits: boolean;
}

const UnitLine = (props: UnitLineProps) => {
  const { line, lineIndex, editUnits } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { onRemoveAllValids } = useValidForm();
  const headUnit = head(line.units);
  const handleDelete = async () => {
    await onRemoveAllValids();
    dispatch(onRemoveUnitLine({ category: line.category }));
  };
  return (
    <div className={styles.container}>
      <UnitCategory
        unitLine={line}
        editUnits={editUnits}
        lineIndex={lineIndex}
      />
      {line.units?.map((item, index) => {
        return (
          <UnitItem
            key={item.id}
            unit={item}
            editUnits={editUnits}
            unitIndex={index}
            lineId={line.id}
            lineIndex={lineIndex}
            isFirstOne={index === 0}
            isLastOne={index === line.units.length - 1}
          />
        );
      })}
      <When condition={headUnit?.type === "custom" && editUnits}>
        <div className={styles.remove}>
          <Tip text={i18n.text("common.units.manage.unitLineDeleteHint")}>
            <Icon
              onClick={() => handleDelete()}
              button
              size={16}
              type={IconType.TRASH}
            />
          </Tip>
        </div>
      </When>
    </div>
  );
};

export default UnitLine;
