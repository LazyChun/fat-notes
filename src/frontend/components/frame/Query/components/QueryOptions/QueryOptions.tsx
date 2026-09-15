import React from "react";
import classNames from "classnames";
import styles from "./QueryOptions.less";
import { OptionsHeader, QueryType, MinStep } from "./components";
import { useSafeState } from "ahooks";
import { When } from "react-if";

// 单查询选项配置
const QueryOptions = () => {
  const [open, setOpen] = useSafeState(false);
  return (
    <div className={classNames(styles.container)}>
      <OptionsHeader open={open} onOpen={setOpen} />
      <When condition={open}>
        <div className={classNames(styles.content)}>
          <MinStep />
          <QueryType />
        </div>
      </When>
    </div>
  );
};

export default QueryOptions;
