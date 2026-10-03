import React, { useEffect } from "react";
import classNames from "classnames";
import styles from "./DbTableEditModal.less";
import { FatForm } from "components";
import { Modal, Input, Select } from "antd";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { useI18n, useValid } from "hooks";
import { basic } from "utils";
import { useSafeState } from "ahooks";
import { onCloseDbTable, onSaveDbTable } from "reducers/frame/dbSlice";
import { When } from "react-if";
import { isEmpty } from "lodash";

// 数据表编辑弹框
const DbTableEditModal = () => {
  // 国际化
  const i18n = useI18n();
  // 校验
  const valid = useValid();
  // 编辑的树表
  const editTable = useAppSelector((state) => state.db.editTable);
  const [form] = FatForm.useForm();
  const isNew = basic.isNewId(editTable?.id);
  const dbItems = useAppSelector((state) => state.db.items);
  const dbItem = dbItems.find((item) => item.id === editTable?.dbId);
  const tables = dbItem?.tables || [];
  // 当前列
  const dbCols = editTable?.columns || [];
  const dispatch = useAppDispatch();
  // 保存loading
  const [saveLoading, setSaveLoading] = useSafeState(false);
  // 保存数据表
  const handleSave = async (value: DatabaseState.EditTable) => {
    setSaveLoading(true);
    await dispatch(
      onSaveDbTable({
        id: editTable.id,
        dbId: editTable.dbId,
        tableName: value.tableName,
        optionDisplayCols: value.optionDisplayCols,
      })
    );
    setSaveLoading(false);
    hanldeClose();
  };
  // 关闭弹框
  const hanldeClose = () => {
    dispatch(onCloseDbTable({}));
    form?.resetFields();
  };
  useEffect(() => {
    if (!editTable) return;
    form.setFieldsValue({ ...editTable });
  }, [editTable, form]);
  return (
    <Modal
      title={
        isNew
          ? i18n.text("db.table.modal.title.new")
          : i18n.text("db.table.modal.title.edit")
      }
      okButtonProps={{ loading: saveLoading }}
      onCancel={() => hanldeClose()}
      onOk={() => form.submit()}
      open={!!editTable}
    >
      <FatForm form={form} style={{ marginTop: 24 }} onFinish={handleSave}>
        <FatForm.Item
          colon={false}
          required
          label={i18n.text("db.table.name")}
          validateFirst
          name={"tableName"}
          rules={[
            {
              required: true,
              message: i18n.text("db.table.name.placeholder.empty"),
            },
            { validator: valid.name() },
            {
              validator: valid.repeat(
                tables
                  .filter((item) => item.id !== editTable?.id)
                  .map((item) => item.tableName),
                i18n.text("db.table.name.placeholder.repeat")
              ),
            },
          ]}
        >
          <Input
            disabled={dbItem?.dbType !== "fatsql"}
            placeholder={i18n.text("db.table.name.placeholder")}
          />
        </FatForm.Item>
        <When condition={!isEmpty(dbCols)}>
          <FatForm.Item
            colon={false}
            label={i18n.text("common.table.optionCols")}
            validateFirst
            name={"optionDisplayCols"}
          >
            <Select
              mode={"multiple"}
              placeholder={i18n.text("common.table.optionCols.placeholder")}
              options={dbCols.map((col) => ({
                value: col.id,
                label: col.name,
              }))}
            />
          </FatForm.Item>
        </When>
      </FatForm>
    </Modal>
  );
};

export default DbTableEditModal;
