import React, { useContext } from "react";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { QueryContext } from "../../../query";

const QueryDelete = () => {
  const { query, onUpdateConfig, item } = useContext(QueryContext);
  const i18n = useI18n();
  const queries = item.reqParams.queries || [];
  // 删除数据项
  const handleDelete = () => {
    const newQueries = queries.filter((q) => q.id !== query.id);
    onUpdateConfig({
      ...item,
      reqParams: { ...item.reqParams, queries: newQueries },
    });
  };
  return (
    <div>
      <Tip text={i18n.text("block.query.delete.hint")}>
        <Icon
          onClick={() => handleDelete()}
          button
          size={16}
          type={IconType.TRASH}
        />
      </Tip>
    </div>
  );
};

export default QueryDelete;
