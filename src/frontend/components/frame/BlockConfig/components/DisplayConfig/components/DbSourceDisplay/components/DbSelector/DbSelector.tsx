import React, { useEffect } from "react";
import styles from "./DbSelector.less";
import classNames from "classnames";
import { Form, Select } from "antd";
import { DisplayBox, DisplayHighLight } from "../../../Common";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onLoadDatabases } from "reducers/frame/dbSlice";
import { EllipsisText, DbIcon } from "components";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { basic } from "utils";
import { head } from "lodash";

const DbSelector = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  // 数据库
  const dbItems = useAppSelector((state) => state.db.items);
  const isNew = basic.isNewId(currentBlock.id);
  useEffect(() => {
    if (!dbItems.length) {
      dispatch(onLoadDatabases());
    }
  }, [dbItems.length]);
  const handleChange = (value: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.dbSource.dsInfo.dbId", value })
    );
  };
  const dbId = currentBlock.options?.dbSource?.dsInfo?.dbId;
  useEffect(() => {
    if (isNew && !dbId) {
      if (dbItems.length) {
        dispatch(
          onUpdateEditBlock({
            path: "options.dbSource.dsInfo",
            value: {
              id: basic.newId(),
              dbId: head(dbItems)?.id,
              tables: [],
            },
          })
        );
      }
    }
  }, [isNew, dbId, dbItems.length]);
  return (
    <DisplayBox className={classNames(styles.container)}>
      <Form.Item
        colon={false}
        label={
          <DisplayHighLight>
            {i18n.text("block.config.display.dbSource.dbSelector")}
          </DisplayHighLight>
        }
      >
        <Select
          onSelect={(v) => handleChange(v)}
          allowClear={false}
          disabled={!isNew}
          value={dbId}
        >
          {dbItems.map((dbItem) => {
            return (
              <Select.Option key={dbItem.id} value={dbItem.id}>
                <div className={styles.selectItem}>
                  <DbIcon size={16} dbType={dbItem.dbType} />
                  <EllipsisText>{dbItem.name}</EllipsisText>
                </div>
              </Select.Option>
            );
          })}
        </Select>
      </Form.Item>
    </DisplayBox>
  );
};

export default DbSelector;
