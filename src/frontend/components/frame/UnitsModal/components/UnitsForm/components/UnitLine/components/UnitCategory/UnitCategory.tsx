import React, { useMemo } from "react";
import { head } from "lodash";
import { useI18n } from "hooks";
import styles from "./UnitCategory.less";
import classNames from "classnames";
import { When } from "react-if";
import { FormOutlined } from "@ant-design/icons";
import { Tip } from "components";
import { useSafeState } from "ahooks";
import { UnitCategoryInput } from "./components";

interface UnitCategoryProps {
  unitLine: UnitState.UnitLine;
  lineIndex: number;
  editUnits: boolean;
}

const UnitCategory = (props: UnitCategoryProps) => {
  const { unitLine, lineIndex, editUnits } = props;
  const i18n = useI18n();
  const unitType = head(unitLine.units)?.type;
  // 编辑状态
  const [editMode, setEditMode] = useSafeState(false);
  // 分类名称
  const categoryName = useMemo(() => {
    if (unitType === "default") {
      return i18n.text("unit.category." + unitLine?.category);
    }
    return unitLine.category;
  }, [unitType, i18n.locale]);

  const bgColor = useMemo(() => {
    if (unitType === "default") {
      return "#d1e8ff";
    }
    return "orange";
  }, [unitType]);

  const handleEndEdit = () => {
    setEditMode(false);
  };

  return editMode ? (
    <UnitCategoryInput
      categoryName={categoryName}
      lineIndex={lineIndex}
      onEndEdit={handleEndEdit}
      lineId={unitLine.id}
    />
  ) : (
    <div className={styles.container}>
      <Tip text={i18n.text("unit.category.hint")}>
        <div
          className={classNames(styles.content, {
            [styles.custom]: unitType === "custom",
          })}
          style={{ background: bgColor }}
        >
          {categoryName}
          <When condition={unitType === "custom" && editUnits}>
            <div onClick={() => setEditMode(true)} className={styles.editBtn}>
              <FormOutlined />
            </div>
          </When>
        </div>
      </Tip>
    </div>
  );
};

export default UnitCategory;
