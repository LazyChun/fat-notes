import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./QueryType.less";
import { useI18n } from "hooks";
import { Radio } from "antd";
import { QueryContext } from "../../../query";

const QueryType = () => {
  const i18n = useI18n();
  const { query, updateQuery } = useContext(QueryContext);
  const handleQueryType = (type: string) => {
    updateQuery({
      ...query,
      dataConfig: { ...query.dataConfig, queryType: type },
    });
  };
  return (
    <div className={classNames(styles.container)}>
      <div>{i18n.text("query.options.type")}</div>
      <Radio.Group
        value={query.dataConfig?.queryType}
        onChange={(e) => handleQueryType(e.target.value)}
      >
        <Radio.Button value={"range"}>
          {i18n.text("query.options.type.range")}
        </Radio.Button>
        <Radio.Button value={"instant"}>
          {i18n.text("query.options.type.instant")}
        </Radio.Button>
      </Radio.Group>
    </div>
  );
};

export default QueryType;
