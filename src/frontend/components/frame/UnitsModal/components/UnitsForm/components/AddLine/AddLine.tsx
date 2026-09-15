import React from "react";
import styles from "./AddLine.less";
import { Button } from "antd";
import { useI18n, useValidForm } from "hooks";
import { PlusOutlined } from "@ant-design/icons";
import { useAppDispatch } from "reducers/store";
import { onAddUnitLine } from "reducers/frame/unitSlice";

const AddLine = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { onRemoveAllValids } = useValidForm();
  const handleAdd = async () => {
    await onRemoveAllValids();
    dispatch(onAddUnitLine({}));
  };
  return (
    <div className={styles.container}>
      <Button type={"primary"} onClick={() => handleAdd()}>
        <PlusOutlined />
        {i18n.text("common.units.manage.unitLineAdd")}
      </Button>
    </div>
  );
};

export default AddLine;
