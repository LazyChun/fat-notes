import React from "react";
import styles from "./Query.less";
import {
  QueryHeader,
  FuncOperations,
  MetricSelector,
  ExpressionInput,
  QueryOptions,
  TableQueryConfig,
} from "./components";
import { QueryContext } from "./components/query";
import { If, Else, Then, When } from "react-if";
import { useSafeState } from "ahooks";
import classNames from "classnames";
import { cloneDeep } from "lodash";

export interface QueryProps {
  query: Block.Query;
  item: Block.Item;
  onUpdateConfig: (item: Block.Item) => void;
}

// 查询单项
const Query = (props: QueryProps) => {
  const { query, onUpdateConfig, item } = props;
  const [open, setOpen] = useSafeState(true);
  // 更新query
  const updateQuery = (queryParams?: Block.Query) => {
    if (query) {
      const newQuery = cloneDeep(query);
      if (queryParams) {
        for (const key in queryParams) {
          // @ts-ignore
          newQuery[key] = queryParams[key];
        }
      }
      onUpdateConfig({
        ...item,
        reqParams: {
          ...item.reqParams,
          queries: item.reqParams.queries.map((item) => {
            if (item.id === newQuery.id) {
              return newQuery;
            }
            return item;
          }),
        },
      });
    }
  };
  return (
    <QueryContext.Provider
      value={{ query, updateQuery, onUpdateConfig, item, open, setOpen }}
    >
      <div className={classNames(styles.container)}>
        <QueryHeader />
        <div className={classNames(styles.content, { [styles.open]: open })}>
          <If condition={query.type === "query"}>
            <Then>
              <If condition={(query.queryMode || "metric") === "table"}>
                <Then>
                  <TableQueryConfig />
                </Then>
                <Else>
                  <MetricSelector />
                  <When condition={query.dataConfig?.dsTableId}>
                    <FuncOperations />
                  </When>
                  <QueryOptions />
                </Else>
              </If>
            </Then>
            <Else>
              <ExpressionInput />
            </Else>
          </If>
        </div>
      </div>
    </QueryContext.Provider>
  );
};

export default Query;
