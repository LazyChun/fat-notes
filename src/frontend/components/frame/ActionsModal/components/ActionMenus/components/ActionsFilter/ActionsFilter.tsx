import React from "react";
import styles from "./ActionsFilter.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { Input, Button } from "antd";
import { useI18n } from "hooks";
import { onUpdateSearchValue } from "reducers/block/blockActionSlice";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { PlusOutlined } from "@ant-design/icons";

interface ActionsFilterProps {
  onAdd: () => void;
}

const ActionsFilter = (props: ActionsFilterProps) => {
  const { onAdd } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const searchValue = useAppSelector((state) => state.blockAction.searchValue);
  const handleUpdateValue = (value: string) => {
    dispatch(onUpdateSearchValue(value));
  };
  return (
    <div className={styles.container}>
      <Input
        placeholder={i18n.text("aciton.filter.placeholder")}
        value={searchValue}
        onChange={(e) => handleUpdateValue(e.target.value)}
      />
      <Tip text={i18n.text("action.add.hint")}>
        <Button
          onClick={() => onAdd()}
          icon={<PlusOutlined />}
          type={"primary"}
        >
          {i18n.text("common.btn.new")}
        </Button>
      </Tip>
    </div>
  );
};

export default ActionsFilter;
