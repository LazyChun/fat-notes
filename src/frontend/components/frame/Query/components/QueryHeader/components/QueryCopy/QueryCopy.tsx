import React, { useContext } from "react";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { QueryContext } from "../../../query";
import { cloneDeep } from "lodash";
import { basic, block } from "utils";

const QueryCopy = () => {
  const { query, onUpdateConfig, item } = useContext(QueryContext);
  const i18n = useI18n();
  const queries = item.reqParams.queries || [];
  // 复制数据项
  const handleCopy = () => {
    const newQuery: Block.Query = {
      ...cloneDeep(query),
      id: basic.uuid(),
      refId: block.getQueryOrderName(queries),
    };
    const newQueries = queries.concat(newQuery);
    onUpdateConfig({
      ...item,
      reqParams: { ...item.reqParams, queries: newQueries },
    });
  };
  return (
    <div>
      <Tip text={i18n.text("block.query.clone.hint")}>
        <Icon
          onClick={() => handleCopy()}
          size={16}
          button
          type={IconType.COPY}
        />
      </Tip>
    </div>
  );
};

export default QueryCopy;
