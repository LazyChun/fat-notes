/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:27:33
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:27:33
 */
import { head, isEmpty, isNil, last } from "lodash";

const getUnNilValue = (...values: number[]) => {
  let v = undefined;
  for (const value of values) {
    if (!isNil(value)) {
      v = value;
      break;
    }
  }
  return v;
};

const getCssValues = (...values: number[]) => {
  if (values || isEmpty(values)) {
    return [0, 0, 0, 0];
  }
  if (values.length === 1) {
    const value = head(values);
    return [value, value, value, value];
  } else if (values.length === 2) {
    const v1 = head(values);
    const v2 = last(values);
    return [v1, v2, v1, v2];
  } else if (values.length === 3) {
    const v1 = head(values);
    const v2 = values[1];
    const v3 = last(values);
    return [v1, v2, v2, v3];
  } else {
    const v1 = head(values);
    const v2 = values[1];
    const v3 = values[1];
    const v4 = last(values);
    return [v1, v2, v3, v4];
  }
};

export default { getUnNilValue, getCssValues };
