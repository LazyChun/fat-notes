import React, { useEffect } from "react";
import { Input, Space, InputNumber } from "antd";
import { useI18n, useValidForm } from "hooks";
import styles from "./UnitItem.less";
import { When } from "react-if";
import { Tip, HighLightText, FatForm } from "components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { RightArrow, AddUnit } from "./components";
import { onUpdateUnit } from "reducers/frame/unitSlice";
import { isNil, head } from "lodash";

interface UnitItemProps {
  unit: UnitState.Unit;
  lineIndex: number;
  lineId: string;
  unitIndex: number;
  isLastOne: boolean;
  isFirstOne: boolean;
  editUnits: boolean;
}

const UnitItem = (props: UnitItemProps) => {
  const {
    unit,
    isFirstOne,
    isLastOne,
    unitIndex,
    lineIndex,
    lineId,
    editUnits,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const searchValue = useAppSelector((state) => state.unit.searchValue);
  // 更新值
  const handleUpdate = (key: string, value: string | number) => {
    dispatch(
      onUpdateUnit({
        category: unit.category,
        unitId: unit.id,
        key,
        value,
        lineId: lineId,
      })
    );
  };
  const { vErrors, onAsyncValid } = useValidForm({
    valids: [
      {
        validKey: `[${lineIndex}].units[${unitIndex}].name`,
        rules: [
          {
            required: true,
            message: i18n.text("common.units.manage.unitName.empty.error"),
          },
        ],
      },
      {
        validKey: `[${lineIndex}].units[${unitIndex}].placeValue`,
        rules: [
          {
            validator: (_, value) => {
              if (isNil(value) && !isLastOne) {
                return Promise.reject(
                  i18n.text("common.units.manage.unitPlaceValue.empty.error")
                );
              }
              return Promise.resolve();
            },
          },
        ],
      },
    ],
  });

  const error = head(
    vErrors(
      `[${lineIndex}].units[${unitIndex}].name`,
      `[${lineIndex}].units[${unitIndex}].placeValue`
    )
  );

  const errors = error ? [error] : undefined;

  useEffect(() => {
    onAsyncValid([`[${lineIndex}].units[${unitIndex}].name`]);
  }, [unitIndex, lineIndex, unit.id]);

  return unit.type === "custom" && editUnits ? (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <FatForm.Item validateFirst style={{ marginBottom: 0 }} errors={errors}>
        <Space.Compact className={styles.container}>
          <Input
            className={styles.name}
            placeholder={i18n.text("common.units.manage.unitName")}
            onChange={(e) => handleUpdate("name", e.target.value)}
            value={unit.name}
            onBlur={() => {
              onAsyncValid([`[${lineIndex}].units[${unitIndex}].name`]);
            }}
          />

          <InputNumber
            className={styles.placeover}
            value={unit.placeValue}
            onChange={(v) => handleUpdate("placeValue", v)}
            placeholder={i18n.text("common.units.manage.unitPlaceover")}
            onBlur={() => {
              onAsyncValid([`[${lineIndex}].units[${unitIndex}].placeValue`]);
            }}
          />

          <When condition={!isLastOne}>
            <RightArrow unit={unit} lineId={lineId} editUnits={editUnits} />
          </When>
          <When condition={isLastOne}>
            <AddUnit unit={unit} lineId={lineId} />
          </When>
        </Space.Compact>
      </FatForm.Item>
      <When condition={searchValue}>
        <HighLightText highLightColor={"#1677ff"} searchText={searchValue}>
          {unit.name}
        </HighLightText>
      </When>
    </div>
  ) : (
    <Space size={0} className={styles.defaultUnit}>
      <Tip
        text={i18n.text(unit.description)}
        noTipWhen={unit.type === "custom"}
      >
        <div>
          <HighLightText
            highLightColor={"#1677ff"}
            searchText={searchValue || ""}
          >
            {unit.name}
          </HighLightText>
        </div>
      </Tip>
      <When condition={!isLastOne}>
        <RightArrow unit={unit} editUnits={editUnits} lineId={lineId} />
      </When>
    </Space>
  );
};

export default UnitItem;
