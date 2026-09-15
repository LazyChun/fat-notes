import React, { useContext, useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./EditTableModal.less";
import { Input, Select } from "antd";
import { FatForm, FatModal } from "components";
import { useI18n, useValid } from "hooks";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  onCreateDsTable,
  onCreateFatSqlDsTable,
  onUpdateDsTable,
} from "reducers/block/dsSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { last } from "lodash";
import { StoreValue } from "antd/es/form/interface";
import { RuleObject } from "antd/es/form";
import { BlockContext } from "contexts";

interface EditTableModalProps {
  editItem?: Db.DbsTable;
  open?: boolean;
  // 关闭弹框
  onClose?: () => void;
  // 激活tab
  onActiveTab: (activeTab: string) => void;
}

const EditTableModal = (props: EditTableModalProps) => {
  const { editItem, open, onClose, onActiveTab } = props;
  const [form] = FatForm.useForm();
  const i18n = useI18n();
  const valid = useValid();
  const dispatch = useAppDispatch();
  const { item } = useContext(BlockContext);
  const dsInfo = item?.options?.dbSource?.dsInfo;
  // 数据选项
  const dbItems = useAppSelector((state) => state.db.items);
  // 数据源项
  const dsItems = useAppSelector((state) => state.ds.sources);

  const dbItem = dbItems.find((item) => item.id === dsInfo?.dbId);
  const dbTables = dbItem?.tables || [];
  const dsItem = dsItems.find((item) => item.id === dsInfo.id);
  const dsTables = dsItem?.tables || [];
  const isNew = editItem?.id === "new";

  // 关闭弹框
  const handleClose = () => {
    onClose?.();
    form.resetFields();
  };

  useEffect(() => {
    if (open && editItem) {
      if (isNew) {
        form.setFieldsValue({ name: editItem.name, dbTableId: "custom" });
      } else {
        form.setFieldsValue({
          name: editItem.name,
          dbTableId: editItem.dbTableId,
        });
      }
    }
  }, [$.toKey(editItem), isNew, open]);

  // 校验名称是否与其他表名重复
  const validateRepeatName = (rule: RuleObject, value: StoreValue) => {
    const nameExisted = dsTables.find(
      (item) => item.name === value && item.id !== editItem.id
    );
    if (nameExisted) {
      return Promise.reject(
        i18n.text("block.dbSource.addTable.name.error.repeat")
      );
    }
    return Promise.resolve();
  };

  const hanldeSave = async (values: { name: string; dbTableId: string }) => {
    const { name, dbTableId } = values;
    if (isNew) {
      if (dbTableId === "custom") {
        await dispatch(
          onCreateFatSqlDsTable({ dsId: dsInfo.id, dbId: dsInfo.dbId, name })
        );
      } else {
        await dispatch(
          onCreateDsTable({
            dsId: dsInfo.id,
            dbId: dsInfo.dbId,
            name,
            dbTableId,
          })
        );
      }
    } else {
      dispatch(
        onUpdateDsTable({ dsId: dsInfo.id, dsTableId: editItem.id, name })
      );
    }
    handleClose();
    // 更新后激活当前tab
    onActiveTab(isNew ? last(dsTables)?.id : editItem?.id);
  };

  const options = useMemo(() => {
    return [
      {
        label: i18n.text("block.dbSource.table.selector.custom"),
        value: "custom",
      },
    ].concat(
      dbTables.map((dbTable) => ({
        value: dbTable.id,
        label: dbTable.tableName,
      }))
    );
  }, [$.toKey(dbTables)]);
  return (
    <>
      <FatModal
        title={
          isNew
            ? i18n.text("block.dbSource.addTable.add")
            : i18n.text("block.dbSource.addTable.edit")
        }
        open={open}
        onCancel={() => handleClose()}
        okText={i18n.text("common.ok")}
        cancelText={i18n.text("common.cancel")}
        onOk={() => form.submit()}
      >
        <FatForm form={form} onFinish={(value) => hanldeSave(value)}>
          <FatForm.Item
            name={"dbTableId"}
            validateFirst
            label={i18n.text("block.dbSource.table.selector")}
          >
            <Select options={options} />
          </FatForm.Item>
          <FatForm.Item
            label={i18n.text("block.dbSource.addTable.name")}
            name={"name"}
            required
            validateFirst
            rules={[
              {
                required: true,
                message: i18n.text("block.dbSource.addTable.name.error.empty"),
              },
              {
                validator: validateRepeatName,
              },
              { validator: valid.name() },
            ]}
          >
            <Input
              placeholder={i18n.text(
                "block.dbSource.addTable.name.placeholder"
              )}
            ></Input>
          </FatForm.Item>
        </FatForm>
      </FatModal>
    </>
  );
};

export default EditTableModal;
