/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:11:13
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-15 02:11:38
 */
import { useAppSelector } from "reducers/store";
import { unit, num } from "utils";
import { useI18n } from "hooks";

interface UseUnitProps extends Unit.ConvertOptions {}

const useUnit = (props?: UseUnitProps) => {
  const {
    enUnit: eUnit,
    precision: decimals,
    valueConversion: numConversion,
    autoCarryOverOfUnits: autoCarry,
    unitSplit: uSplit,
  } = props || {};
  const units = useAppSelector((state) => state.unit.units);
  const i18n = useI18n();

  // 通过id获取单位
  const getUnit = (unitId: string) => {
    return units.find((u) => u.id === unitId);
  };

  // 单位转换
  const convertUnit = (value: number, unitId: string) => {
    return unit.convert(value, unitId, units);
  };

  // 获取单位换算后的文本
  const convertUnitStr = (
    value: number,
    unitId: string,
    options?: Unit.ConvertOptions,
  ) => {
    const enUnit = options?.enUnit || eUnit;
    const precision = options?.precision || decimals;
    const valueConversion = options?.valueConversion || numConversion;
    const autoCarryOverOfUnits = options?.autoCarryOverOfUnits || autoCarry;
    const unitSplit =
      options?.unitSplit === ""
        ? options?.unitSplit
        : options?.unitSplit || uSplit;
    const item = autoCarryOverOfUnits
      ? convertUnit(value, unitId)
      : { value, unitId };
    const cUnit = getUnit(item.unitId);

    let unitStr = cUnit?.name || "";
    if (cUnit?.type === "default") {
      if (enUnit) {
        unitStr = cUnit.id + "";
      } else {
        unitStr = i18n.text(cUnit.name);
      }
    }
    if (unitStr && unitSplit) {
      unitStr = unitSplit + unitStr;
    }
    return num.formatDisplayNumber(
      item.value,
      unitStr,
      precision,
      !valueConversion,
    );
  };
  return { convertUnit, convertUnitStr, getUnit };
};

export default useUnit;
