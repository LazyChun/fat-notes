import React, { useEffect } from "react";
import { QueryDimensionAlias } from "../";
import styles from "./QueryDimensionAliases.less";
import { DisplayBox, DisplayHighLight } from "../../../../../../Common";
import { useI18n, useFuncs } from "hooks";
import { isEmpty } from "lodash";
import classNames from "classnames";

interface QueryDimensionAliasesProps {
  dimensionAliases?: Block.DimensionAlias[];
  onGetDimensionName: (dimensionId: string) => string;
  onUpdateQueryFormat: (
    key: string,
    value: string | boolean | number | Block.DimensionAlias[]
  ) => void;
  query: Block.Query;
}

const QueryDimensionAliases = (props: QueryDimensionAliasesProps) => {
  const { query, dimensionAliases, onGetDimensionName, onUpdateQueryFormat } =
    props;
  const i18n = useI18n();
  const { dimensions } = useFuncs({ query });
  // 更新维度别名
  const handleUpdateDimensionAlias = (
    dimensionId: string,
    aliasName: string
  ) => {
    const newDimensionAliases = dimensionAliases?.map((alias) => {
      if (alias.dimensionId === dimensionId) {
        return { ...alias, alias: aliasName };
      }
      return alias;
    });
    onUpdateQueryFormat("dimensionAliases", newDimensionAliases);
  };

  useEffect(() => {
    if (query?.type !== "query") {
      return;
    }
    const dimensionIds = (dimensions || [])
      .map((d) => d.dsColumnId)
      .join(",");
    // undefined 与 [] 视为一致，避免每次打开抽屉都触发冗余 dispatch
    const aliasIds = (dimensionAliases || [])
      .map((a) => a.dimensionId)
      .join(",");
    if (dimensionIds === aliasIds) {
      return;
    }
    const newDimensionAliases: Block.DimensionAlias[] = [];
    (dimensions || []).forEach((item) => {
      const existedAlias = dimensionAliases?.find(
        (i) => i.dimensionId === item.dsColumnId
      );
      if (existedAlias) {
        newDimensionAliases.push(existedAlias);
      } else {
        newDimensionAliases.push({ dimensionId: item.dsColumnId });
      }
    });
    onUpdateQueryFormat("dimensionAliases", newDimensionAliases);
  }, [
    $.toKey(
      (dimensions || []).map((d) => d.dsColumnId),
      (dimensionAliases || []).map((a) => a.dimensionId)
    ),
  ]);

  if (isEmpty(dimensionAliases)) {
    return null;
  }
  return (
    <DisplayBox className={styles.container}>
      <DisplayHighLight>
        {i18n.text("block.query.dimensionAliases")}
      </DisplayHighLight>
      <div className={classNames(styles.content)}>
        {dimensionAliases?.map((item) => {
          return (
            <QueryDimensionAlias
              key={item.dimensionId}
              dimensionAlias={item}
              onUpdateAlias={handleUpdateDimensionAlias}
              onGetDimensionName={onGetDimensionName}
            />
          );
        })}
      </div>
    </DisplayBox>
  );
};

export default QueryDimensionAliases;
