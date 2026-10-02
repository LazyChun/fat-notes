/*
 * 折线图-序列样式（个性化查询样式）配置
 * options.line.queryGraphs: LineQueryGraph[]（与查询项按 queryId 一一对应）
 * 面板挂载/查询增删时自动同步对应关系
 */
import React, { useEffect } from "react";
import classNames from "classnames";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import styles from "./QueryGraphs.less";
import { QueryGraph } from "./components";

// 序列样式配置
const QueryGraphs = () => {
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);
  const queries = currentBlock?.reqParams?.queries || [];
  const lineConf = currentBlock?.options?.line;
  const queryGraphs = lineConf?.queryGraphs || [];
  // 查询增删时同步 queryGraphs 对应关系
  const queriesKey = queries.map((q) => q.id).join(",");
  useEffect(() => {
    const newQueryGraphs = queries.map((query) => {
      const existedGraph = queryGraphs.find((g) => g.queryId === query.id);
      return existedGraph || { queryId: query.id };
    });
    const isSame =
      queryGraphs.length === newQueryGraphs.length &&
      newQueryGraphs.every((g, idx) => g.queryId === queryGraphs[idx]?.queryId);
    if (!isSame) {
      dispatch(
        onUpdateEditBlock({
          path: "options.line.queryGraphs",
          value: newQueryGraphs,
        }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queriesKey]);
  // 更新单查询样式
  const handleUpdate = (queryId: string, key: string, value: unknown) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.line.queryGraphs",
        value: queryGraphs.map((g) =>
          g.queryId === queryId ? { ...g, [key]: value } : g,
        ),
      }),
    );
  };
  return (
    <div className={classNames(styles.container)}>
      {queries.map((query) => {
        const queryGraph =
          queryGraphs.find((g) => g.queryId === query.id) || {
            queryId: query.id,
          };
        return (
          <QueryGraph
            key={query.id}
            queryName={query.refId}
            queryGraph={queryGraph}
            defaultGraphType={lineConf?.graphType || "line"}
            onUpdate={(key, value) => handleUpdate(query.id, key, value)}
          />
        );
      })}
    </div>
  );
};

export default QueryGraphs;
