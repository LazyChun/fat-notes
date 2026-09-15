import React from "react";
import styles from "./DataConfig.less";
import classNames from "classnames";
import { QueriesSelector } from "components";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onSetEditBlock } from "reducers/block/blockEditSlice";
import { useI18n } from "hooks";
import { Space, Tabs } from "antd";
import {
  BlockSelector,
  QueriesOptions,
  IOPointOptions,
} from "./components";
import { cloneDeep } from "lodash";

interface DataConfigProps {}

// 数据配置
const DataConfig = (props: DataConfigProps) => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const hanldeUpdateBlock = (params: Block.Item) => {
    let newBlock = cloneDeep(currentBlock);
    for (const key in params) {
      // 这里只能使用as keyof 显示指定索引类型的key类型
      const typeKey = key as keyof Block.Item;
      if (newBlock) {
        // @ts-ignore
        newBlock[typeKey] = params[typeKey];
      }
    }
    dispatch(onSetEditBlock(newBlock));
  };
  // 数据表查询模式下隐藏全局查询选项(interval/maxDataLimit 对 table 查询无意义)
  const queries = currentBlock?.reqParams?.queries || [];
  const queryItems = queries.filter((q) => q.type === "query");
  const showQueriesOptions =
    queryItems.length === 0 ||
    queryItems.some((q) => (q.queryMode || "metric") !== "table");
  return (
    <div className={classNames(styles.container)}>
      <Tabs
        defaultActiveKey={"query"}
        tabBarExtraContent={
          <Space size={16}>
            {showQueriesOptions && (
              <QueriesOptions
                item={currentBlock}
                onUpdateConfig={hanldeUpdateBlock}
              />
            )}
            <BlockSelector />
          </Space>
        }
        items={[
          {
            key: "query",
            tabKey: "query",
            label: i18n.text("block.query.title", {
              count: (currentBlock.reqParams?.queries?.length || 0) + "",
            }),
            children: (
              <QueriesSelector
                item={currentBlock}
                onUpdateConfig={hanldeUpdateBlock}
              />
            ),
          },
          {
            key: "io",
            tabKey: "io",
            label: i18n.text("block.req.io"),
            children: <IOPointOptions item={currentBlock} />,
          },
        ]}
      ></Tabs>
    </div>
  );
};

export default DataConfig;
