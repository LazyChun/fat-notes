import React from "react";
import { Button } from "antd";
import { useI18n } from "hooks";
import { PlusOutlined } from "@ant-design/icons";
import { basic, block } from "utils";
import { last } from "lodash";

interface AddQueryProps {
  item: Block.Item;
  onUpdateConfig: (item: Block.Item) => void;
}

const AddQuery = (props: AddQueryProps) => {
  const { item, onUpdateConfig } = props;
  const i18n = useI18n();
  const queries = item.reqParams?.queries || [];
  const lastQuery = last(queries.filter((q) => q.type === "query"));
  const handleAddQuery = () => {
    const newQuery: Block.Query = {
      id: basic.uuid(),
      queryMode: "metric",
      refId: block.getQueryOrderName(queries),
      type: "query",
      show: true,
      dbSource: lastQuery?.dbSource || "",
      dataConfig: {
        dsTableId: "",
        filters: [],
        funcs: [],
        queryType: "range",
      },
    };
    const newQueries = queries.concat(newQuery);
    onUpdateConfig({
      ...item,
      reqParams: { ...item.reqParams, queries: newQueries },
    });
  };
  return (
    <Button icon={<PlusOutlined />} onClick={() => handleAddQuery()}>
      {i18n.text("block.query.add")}
    </Button>
  );
};

export default AddQuery;
