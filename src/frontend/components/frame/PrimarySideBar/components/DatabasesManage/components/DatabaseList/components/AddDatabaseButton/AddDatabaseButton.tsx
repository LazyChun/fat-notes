import React from "react";
import classNames from "classnames";
import styles from "./AddDatabaseButton.less";
import { Button } from "antd";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onNewDb } from "reducers/frame/dbSlice";

const AddDatabaseButton = () => {
  // 国际化
  const i18n = useI18n();
  const dispatch = useAppDispatch();

  const handleNew = () => {
    dispatch(onNewDb({}));
  };

  return (
    <div className={classNames(styles.container)}>
      <Button
        style={{ borderRadius: 6, width: "100%" }}
        size={"small"}
        type={"primary"}
        onClick={() => handleNew()}
      >
        {i18n.text("db.add")}
      </Button>
    </div>
  );
};

export default AddDatabaseButton;
