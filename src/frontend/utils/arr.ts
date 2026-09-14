/*
 * @Author: lazychun
 * @Date: 2026-09-14 21:31:35
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 21:31:35
 */
import { get } from "lodash";
import { Key } from "react";

// 将部分元素排在前面
const sortInFront = <T>(
  arr: T[],
  frontIds: Key[],
  idKey: "id" | "_value_" | string = "id",
) => {
  if (idKey === "_value_") {
    const front = arr.filter((v) => frontIds.find((id) => id === v));
    const back = arr.filter((v) => !frontIds.find((id) => id === v));
    return front.concat(back);
  }
  const front = arr.filter((item) =>
    frontIds.find((id) => id === get(item, idKey)),
  );
  const back = arr.filter((item) => {
    const id = get(item, idKey);
    return !frontIds.includes(id);
  });
  return front.concat(back);
};

export default { sortInFront };
