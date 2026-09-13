/*
 * @Author: lazychun
 * @Date: 2026-09-13 22:58:40
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-13 22:58:40
 */
import { groupBy } from "lodash";
import { basic } from "utils";

const createUnitLines = (units: UnitState.Unit[]) => {
  const linesGroups = groupBy(units, "category");
  const unitLines: UnitState.UnitLine[] = [];
  for (const groupKey in linesGroups) {
    const line = linesGroups[groupKey];
    const newUnitLine = { units: line, category: groupKey, id: basic.uuid() };
    unitLines.push(newUnitLine);
  }
  return unitLines;
};

// Auto unit carry
interface ConvertResult {
  value: number;
  unitId: string;
}

const convert = (
  value: number,
  unitId: string,
  units: UnitState.Unit[],
): ConvertResult => {
  // Look up the current unit
  const currentUnit = units.find((unit) => unit.id === unitId);
  if (!currentUnit) return { value, unitId };

  if (currentUnit.category === "percent") {
    return { value: value * currentUnit.placeValue, unitId };
  }

  let resultValue = value;
  let resultUnitId = unitId;

  // Auto-carry when a place value and a next unit exist
  if (
    currentUnit.placeValue &&
    currentUnit.nextUnitId &&
    currentUnit.nextUnitId !== ""
  ) {
    // Convert when the current value reaches the place value
    if (Math.abs(resultValue) >= currentUnit.placeValue) {
      // Find the next unit
      const nextUnit = units.find((unit) => unit.id === currentUnit.nextUnitId);
      if (nextUnit) {
        // Value after carrying
        const nextValue = resultValue / currentUnit.placeValue;

        // Recurse to carry further if needed
        // until the highest unit is reached
        return convert(nextValue, nextUnit.id, units);
      }
    }
  }

  return { value: resultValue, unitId: resultUnitId };
};

export default { createUnitLines, convert };
