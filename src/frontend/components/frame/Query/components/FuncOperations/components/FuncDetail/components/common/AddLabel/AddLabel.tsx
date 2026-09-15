import React, { useContext } from "react";
import styles from "./AddLabel.less";
import classNames from "classnames";
import { Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { QueryContext } from "@/components/frame/Query/components/query";
import { basic } from "utils";
interface AddLabelProps {
  funcItemId: string;
}

const AddLabel = (props: AddLabelProps) => {
  const { funcItemId } = props;
  const i18n = useI18n();
  const { query, updateQuery } = useContext(QueryContext);

  const handleAdd = () => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        funcs: query.dataConfig?.funcs?.map((f) => {
          if (f.id === funcItemId) {
            return {
              ...f,
              dimensions: (f.dimensions || []).concat({ id: basic.uuid() }),
            };
          }
          return f;
        }),
      },
    });
  };
  return (
    <div>
      <div onClick={() => handleAdd()} className={classNames(styles.container)}>
        <Icon size={14} type={IconType.ADD} />
        <div>{i18n.text("block.query.func.addLabel")}</div>
      </div>
    </div>
  );
};

export default AddLabel;
