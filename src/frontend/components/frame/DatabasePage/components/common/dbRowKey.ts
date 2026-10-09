import { Key } from "react";

// 为表格行生成唯一 key
// 单主键直接使用主键值（删除、导出按 Number(key) 取 id），联合主键拼接各列值，
// 主键缺失或重复时退回行号，保证 key 唯一
export const withDbRowKeys = (
  rows: Db.DbRow[],
  columns: Db.DbColumn[],
): (Db.DbRow & { key: Key })[] => {
  const primaryNames = columns
    .filter((item) => item.primary)
    .map((item) => item.name);
  const keyNames = primaryNames.length ? primaryNames : ["id"];
  const usedKeys = new Set<Key>();

  return rows.map((row, index) => {
    const values = keyNames.map((name) => row[name]);
    let key: Key;
    if (values.some((value) => value == null)) {
      key = `row_${index}`;
    } else if (values.length === 1) {
      key = typeof values[0] === "number" ? values[0] : String(values[0]);
    } else {
      key = values.map(String).join("|");
    }
    if (usedKeys.has(key)) {
      key = `${key}_${index}`;
    }
    usedKeys.add(key);
    return { ...row, key };
  });
};
